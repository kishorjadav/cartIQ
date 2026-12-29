import crypto from 'node:crypto';
import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { verifyPassword } from '$lib/server/password.js';

const SESSION_COOKIE_NAME = 'tol_session';
const SESSION_TTL_DAYS = 14;

function safeVerify(password, storedHash) {
	if (!storedHash || typeof storedHash !== 'string') return false;
	try {
		return Boolean(verifyPassword(password, storedHash));
	} catch {
		return false;
	}
}

function hashSessionToken(token) {
	return crypto.createHash('sha256').update(token).digest('hex');
}

export async function POST({ request, cookies }) {
	const body = await request.json().catch(() => null);
	if (!body || typeof body !== 'object') {
		return json({ ok: false, message: 'Invalid JSON payload.' }, { status: 400 });
	}

	const rawIdentifier = String(body.email ?? body.identifier ?? '').trim();
	const password = typeof body.password === 'string' ? body.password : '';

	if (!rawIdentifier || !password) {
		return json({ ok: false, message: 'Email and password are required.' }, { status: 400 });
	}

	const isEmail = rawIdentifier.includes('@');
	const email = isEmail ? rawIdentifier.toLowerCase() : '';
	const phoneDigits = !isEmail ? rawIdentifier.replace(/\D/g, '') : '';

	if (!email && phoneDigits.length < 10) {
		return json({ ok: false, message: 'Enter a valid email or phone number.' }, { status: 400 });
	}

	try {
		const sql = getSql();
		const rows = isEmail
			? await sql`
					SELECT id, email, full_name, phone, password_hash, COALESCE(is_active, TRUE) AS is_active
					FROM users
					WHERE LOWER(TRIM(email)) = ${email}
					LIMIT 1
				`
			: await sql`
					SELECT id, email, full_name, phone, password_hash, COALESCE(is_active, TRUE) AS is_active
					FROM users
					WHERE RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g'), 10) = ${phoneDigits.slice(-10)}
					LIMIT 1
				`;

		const user = rows?.[0];
		if (!user || !safeVerify(password, user.password_hash)) {
			return json({ ok: false, message: 'Invalid credentials.' }, { status: 401 });
		}

		if (user.is_active === false) {
			return json(
				{ ok: false, message: 'Your account has been deactivated. Contact support.' },
				{ status: 403 }
			);
		}

		const sessionId = crypto.randomUUID();
		const rawToken = crypto.randomBytes(32).toString('hex');
		const tokenHash = hashSessionToken(rawToken);
		const now = new Date();
		const expiresAt = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

		await sql`
			INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
			VALUES (
				${sessionId}::uuid,
				${user.id}::uuid,
				${tokenHash},
				${expiresAt.toISOString()},
				${now.toISOString()}
			)
		`;

		cookies.set(SESSION_COOKIE_NAME, rawToken, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
			expires: expiresAt
		});

		return json({
			ok: true,
			user: {
				id: user.id,
				email: user.email,
				full_name: user.full_name,
				phone: user.phone,
				is_active: true
			}
		});
	} catch (err) {
		console.error('[login POST]', err);
		return json({ ok: false, message: 'Unable to sign in right now.' }, { status: 500 });
	}
}