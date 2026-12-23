import crypto from 'node:crypto';
import { redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';

const ADMIN_COOKIE = 'cartiq_admin';
const REGION_COOKIE = 'cartiq_region';
const VALID_REGIONS = new Set(['IN', 'US']);

function getSecret() {
	const raw = (env.ADMIN_SESSION_SECRET || env.ADMIN_PASSWORD || '').trim();
	if (raw) return raw.replace(/^["']|["']$/g, '').trim();
	return dev ? 'cartiq-dev-secret-change-me' : '';
}

export function signAdminToken(secret = getSecret()) {
	if (!secret) return '';
	const payloadB64 = Buffer.from(JSON.stringify({ role: 'admin', iat: Date.now() })).toString('base64url');
	const sig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
	return `${payloadB64}.${sig}`;
}

export function verifyAdminToken(token) {
	const secret = getSecret();
	if (!token || !secret) return false;

	const [payloadB64, sig] = token.split('.');
	if (!payloadB64 || !sig) return false;

	const expected = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
	const a = Buffer.from(sig);
	const b = Buffer.from(expected);
	if (a.length !== b.length) return false;
	return crypto.timingSafeEqual(a, b);
}

function detectRegionFromRequest(event) {
	const cookieRegion = event.cookies.get(REGION_COOKIE)?.toUpperCase();
	if (cookieRegion && VALID_REGIONS.has(cookieRegion)) {
		return { region: cookieRegion, source: 'cookie' };
	}

	const headerCountry = (
		event.request.headers.get('x-vercel-ip-country') ||
		event.request.headers.get('cf-ipcountry') ||
		event.request.headers.get('x-country-code') ||
		''
	).toUpperCase();

	if (VALID_REGIONS.has(headerCountry)) {
		return { region: headerCountry, source: 'header' };
	}

	return { region: 'IN', source: 'default' };
}

export async function handle({ event, resolve }) {
	if (event.url.pathname === '/') {
		throw redirect(307, '/home');
	}

	const token = event.cookies.get(ADMIN_COOKIE);
	event.locals.isAdmin = verifyAdminToken(token);

	const detected = detectRegionFromRequest(event);
	event.locals.region = detected.region;
	event.locals.regionSource = detected.source;

	if (detected.source === 'header' && !event.cookies.get(REGION_COOKIE)) {
		event.cookies.set(REGION_COOKIE, detected.region, {
			path: '/',
			maxAge: 60 * 60 * 24 * 30,
			sameSite: 'lax',
			httpOnly: false
		});
	}

	return resolve(event);
}