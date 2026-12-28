import crypto from 'node:crypto';
import { dev } from '$app/environment';
import { getSql } from '$lib/server/db.js';
import { ADMIN_COOKIE, verifyAdminToken } from '$lib/server/admin-auth.js';

export const USER_SESSION_COOKIE = 'tol_session';
const SESSION_TTL_DAYS = 30;
const RESET_TTL_MINUTES = 30;

export function isAdminAuthed(cookiesOrEvent) {
	const cookies = cookiesOrEvent?.cookies ?? cookiesOrEvent;
	if (!cookies?.get) return false;
	const rawToken = cookies.get(ADMIN_COOKIE) ?? cookies.get('cartiq_admin');
	return Boolean(rawToken && verifyAdminToken(rawToken));
}

export function sha256(value) {
	return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function randomToken(bytes = 32) {
	return crypto.randomBytes(bytes).toString('hex');
}

export function hashPassword(password) {
	const salt = crypto.randomBytes(16).toString('hex');
	const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
	return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
	if (!storedHash || typeof storedHash !== 'string') return false;
	const parts = storedHash.split(':');
	if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

	const [, salt, keyHex] = parts;
	const derived = crypto.scryptSync(String(password), salt, 64);
	const expected = Buffer.from(keyHex, 'hex');
	if (derived.length !== expected.length) return false;

	return crypto.timingSafeEqual(derived, expected);
}

export function normalizeEmail(email) {
	return String(email ?? '').trim().toLowerCase();
}

export function normalizePhone(phone) {
	const digits = String(phone ?? '').replace(/\D/g, '');
	return digits || null;
}

export async function createUserSession(userId, cookies) {
	const sql = getSql();
	const rawToken = randomToken(32);
	const tokenHash = sha256(rawToken);
	const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

	await sql`
		INSERT INTO sessions (user_id, token_hash, expires_at)
		VALUES (${userId}, ${tokenHash}, ${expiresAt.toISOString()})
	`;

	cookies.set(USER_SESSION_COOKIE, rawToken, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		expires: expiresAt
	});
}

export function clearUserSessionCookie(cookies) {
	cookies.delete(USER_SESSION_COOKIE, { path: '/' });
}

export async function createPasswordResetToken(userId) {
	const sql = getSql();
	const rawToken = randomToken(32);
	const tokenHash = sha256(rawToken);
	const expiresAt = new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000);

	await sql`
		INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
		VALUES (${userId}, ${tokenHash}, ${expiresAt.toISOString()})
	`;

	return { rawToken, expiresAt };
}
