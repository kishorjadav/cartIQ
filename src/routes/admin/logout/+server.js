import { dev } from '$app/environment';
import { redirect } from '@sveltejs/kit';

const COOKIE_NAME = 'cartiq_admin';

function clearAdminCookie(cookies, url) {
	const isHttps = url.protocol === 'https:' || !dev;
	const baseOptions = {
		httpOnly: true,
		sameSite: 'lax',
		secure: isHttps
	};

	cookies.delete(COOKIE_NAME, { ...baseOptions, path: '/admin' });
	cookies.delete(COOKIE_NAME, { ...baseOptions, path: '/' });
}

export async function POST({ cookies, url }) {
	clearAdminCookie(cookies, url);
	throw redirect(303, '/admin/login');
}

export async function GET({ cookies, url }) {
	clearAdminCookie(cookies, url);
	throw redirect(303, '/admin/login');
}