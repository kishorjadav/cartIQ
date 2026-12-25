import { redirect } from '@sveltejs/kit';
import { ADMIN_COOKIE, verifyAdminToken } from '$lib/server/admin-auth.js';

export async function handle({ event, resolve }) {
	const { pathname } = event.url;

	const rawToken =
		event.cookies.get('cartiq_admin') ??
		(ADMIN_COOKIE ? event.cookies.get(ADMIN_COOKIE) : undefined);

	const payload = rawToken ? verifyAdminToken(rawToken) : null;

	if (payload) {
		event.locals.adminUser = payload;
		event.locals.admin = payload;
		event.locals.isAdmin = true;
	} else {
		event.locals.adminUser = null;
		event.locals.admin = null;
		event.locals.isAdmin = false;
	}

	const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
	const isLoginRoute = pathname === '/admin/login' || pathname.startsWith('/admin/login/');

	if (isAdminRoute && !isLoginRoute && !payload) {
		throw redirect(302, '/admin/login');
	}

	return resolve(event);
}