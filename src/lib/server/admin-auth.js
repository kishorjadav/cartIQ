import crypto from 'node:crypto';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';

export const ADMIN_COOKIE = 'cartiq_admin';
const TOKEN_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7;

function getSecret() {
	const raw = (env.ADMIN_SESSION_SECRET || '').trim();
	if (raw) return raw.replace(/^["']|["']$/g, '').trim();
	return dev ? 'cartiq-dev-secret-change-me' : '';
}

export function signAdminToken(claims = {}, secret = getSecret()) {
	if (!secret) return '';
	const payload = {
		role: claims?.role ?? 'admin',
		sub: claims?.sub ?? null,
		email: claims?.email ?? null,
		iat: Date.now()
	};
	const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
	const sig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
	return `${payloadB64}.${sig}`;
}

export function verifyAdminToken(token) {
	const secret = getSecret();
	if (!token || !secret) return null;

	const [payloadB64, sig] = token.split('.');
	if (!payloadB64 || !sig) return null;

	const expected = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
	const a = Buffer.from(sig);
	const b = Buffer.from(expected);
	if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

	try {
		const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
		if (payload?.role !== 'admin') return null;
		if (typeof payload?.iat === 'number' && Date.now() - payload.iat > TOKEN_MAX_AGE_MS) {
			return null;
		}
		return payload;
	} catch {
		return null;
	}
}

export function isAdminAuthed(cookiesOrEvent) {
	const cookies = cookiesOrEvent?.cookies ?? cookiesOrEvent;
	if (!cookies?.get) return false;

	const rawToken =
		cookies.get(ADMIN_COOKIE) ?? cookies.get('cartiq_admin');

	return Boolean(rawToken && verifyAdminToken(rawToken));
}