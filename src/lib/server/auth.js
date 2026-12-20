import crypto from 'node:crypto';
import { env } from '$env/dynamic/private';

const COOKIE_NAME = 'admin_session';

function readEnv(key) {
	const fromSvelteEnv = env[key];
	if (typeof fromSvelteEnv === 'string' && fromSvelteEnv.trim()) {
		return fromSvelteEnv.trim();
	}

	const direct = process.env[key];
	if (typeof direct === 'string' && direct.trim()) {
		return direct.trim();
	}

	return '';
}

export function getAdminPassword() {
	return readEnv('ADMIN_PASSWORD');
}

export function makeSessionToken(password) {
	return crypto
		.createHmac('sha256', password)
		.update('cartiq-admin-session')
		.digest('hex');
}

export function isAdminAuthed(cookies) {
	const expectedPassword = getAdminPassword();
	if (!expectedPassword) return false;

	const cookieValue = cookies.get(COOKIE_NAME);
	if (!cookieValue) return false;

	const expectedToken = makeSessionToken(expectedPassword);
	const a = Buffer.from(cookieValue, 'utf8');
	const b = Buffer.from(expectedToken, 'utf8');
	if (a.length !== b.length) return false;

	return crypto.timingSafeEqual(a, b);
}

export function setAdminSessionCookie(cookies, url) {
	const expectedPassword = getAdminPassword();
	const token = makeSessionToken(expectedPassword);

	cookies.set(COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		maxAge: 60 * 60 * 24 * 7
	});
}

export function clearAdminSessionCookie(cookies) {
	cookies.delete(COOKIE_NAME, { path: '/' });
}