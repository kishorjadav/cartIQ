import crypto from 'node:crypto';
import { dev } from '$app/environment';
import { fail, redirect } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { ADMIN_COOKIE, signAdminToken } from '$lib/server/admin-auth.js';

const COOKIE_NAME = 'cartiq_admin';

function timingSafeHexEqual(hexA, hexB) {
	if (!hexA || !hexB || hexA.length !== hexB.length || hexA.length % 2 !== 0) return false;
	if (!/^[0-9a-f]+$/i.test(hexA) || !/^[0-9a-f]+$/i.test(hexB)) return false;
	const a = Buffer.from(hexA, 'hex');
	const b = Buffer.from(hexB, 'hex');
	if (a.length === 0 || a.length !== b.length) return false;
	return crypto.timingSafeEqual(a, b);
}

function verifyPassword(password, storedHash) {
	if (!password || typeof storedHash !== 'string') return false;
	const normalized = storedHash.trim();
	if (!normalized) return false;

	if (normalized.startsWith('pbkdf2:')) {
		const [, saltHex, expectedRaw] = normalized.split(':');
		const expectedHex = (expectedRaw ?? '').trim();
		if (!saltHex || !expectedHex || expectedHex.length % 2 !== 0) return false;
		if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(expectedHex)) return false;

		const salt = Buffer.from(saltHex, 'hex');
		const derivedHex = crypto
			.pbkdf2Sync(password, salt, 100000, expectedHex.length / 2, 'sha256')
			.toString('hex');
		return timingSafeHexEqual(derivedHex, expectedHex);
	}

	const parts = normalized.split(':');
	if (parts.length !== 2) return false;
	const [salt, keyRaw] = parts;
	const keyHex = (keyRaw ?? '').trim();
	if (!salt || !keyHex || keyHex.length % 2 !== 0) return false;

	const derivedHex = crypto.scryptSync(password, salt, keyHex.length / 2).toString('hex');
	return timingSafeHexEqual(derivedHex, keyHex);
}

export async function load({ locals }) {
	if (locals?.isAdmin) {
		throw redirect(303, '/admin/products');
	}
	return {};
}

export const actions = {
	default: async ({ request, cookies, url }) => {
		const data = await request.formData();
		const email = String(data.get('email') ?? '').trim().toLowerCase();
		const password = String(data.get('password') ?? '');

		if (!email || !password) {
			return fail(400, { error: 'Email and password are required.', email });
		}

		let user;
		try {
			const sql = getSql();
			const rows = await sql`
				SELECT id, email, password_hash, role, is_active
				FROM admin_users
				WHERE LOWER(email) = ${email}
				LIMIT 1
			`;
			user = rows?.[0];
		} catch (err) {
			console.error('Admin login query failed:', err);
			return fail(500, { error: 'Database error while signing in.', email });
		}

		if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
			return fail(401, { error: 'Invalid admin credentials.', email });
		}

		try {
			const sql = getSql();
			await sql`
				UPDATE admin_users
				SET last_login_at = NOW()
				WHERE id = ${user.id}
			`;
		} catch (err) {
			// Ignore if last_login_at column isn't present in this schema
			console.error('Failed to update last_login_at:', err);
		}

		const token = signAdminToken({ sub: user.id, email: user.email, role: user.role });

		if (!token) {
			console.error('signAdminToken returned empty token (check ADMIN_SESSION_SECRET)');
			return fail(500, { error: 'Admin session secret is not configured.', email });
		}

		const isHttps =
			url.protocol === 'https:' ||
			(!dev && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1');

		cookies.set(COOKIE_NAME, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: isHttps,
			maxAge: 60 * 60 * 24 * 7
		});

		throw redirect(303, '/admin/products');
	}
};