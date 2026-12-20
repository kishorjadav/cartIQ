import { redirect } from '@sveltejs/kit';

const COOKIE_NAME = 'cartiq_admin';

export async function POST({ cookies }) {
	cookies.delete(COOKIE_NAME, { path: '/admin' });
	cookies.delete(COOKIE_NAME, { path: '/' });
	throw redirect(303, '/admin/login');
}