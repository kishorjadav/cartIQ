import { dev } from '$app/environment';
import { fail, redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { signAdminToken } from '../../../hooks.server.js';

const COOKIE_NAME = 'cartiq_admin';

function getExpectedPassword() {
	const fromEnv = String(env.ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD ?? '').trim();
	if (fromEnv) {
		return fromEnv.replace(/^["']|["']$/g, '').trim();
	}
	return dev ? 'Admin123' : '';
}

export async function load({ locals }) {
	if (locals?.isAdmin) {
		throw redirect(303, '/admin/products');
	}
	return {};
}

export const actions = {
	default: async ({ request, cookies }) => {
		const data = await request.formData();
		const password = String(data.get('password') ?? '').trim();
		const expected = getExpectedPassword();

		if (!expected || password !== expected) {
			return fail(401, { error: 'Invalid admin password.' });
		}

		const token = signAdminToken();
		cookies.set(COOKIE_NAME, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: false,
			maxAge: 60 * 60 * 24 * 7
		});

		throw redirect(303, '/admin/products');
	}
};