import crypto from 'node:crypto';
import { redirect } from '@sveltejs/kit';
import { ADMIN_COOKIE, verifyAdminToken } from '$lib/server/admin-auth.js';
import { getSql } from '$lib/server/db.js';

const USER_SESSION_COOKIE = 'tol_session';

export async function handle({ event, resolve }) {
	const { pathname } = event.url;

	const rawAdminToken =
		event.cookies.get('cartiq_admin') ??
		(ADMIN_COOKIE ? event.cookies.get(ADMIN_COOKIE) : undefined);

	const adminPayload = rawAdminToken ? verifyAdminToken(rawAdminToken) : null;

	if (adminPayload) {
		event.locals.adminUser = adminPayload;
		event.locals.admin = adminPayload;
		event.locals.isAdmin = true;
	} else {
		event.locals.adminUser = null;
		event.locals.admin = null;
		event.locals.isAdmin = false;
	}

	event.locals.user = null;
	const rawUserToken = event.cookies.get(USER_SESSION_COOKIE);

	if (rawUserToken) {
		try {
			const sql = getSql();
			const tokenHash = crypto.createHash('sha256').update(rawUserToken).digest('hex');
			const rows = await sql`
				SELECT u.id, u.full_name, u.email, u.phone
				FROM sessions s
				JOIN users u ON u.id = s.user_id
				WHERE s.token_hash = ${tokenHash}
				  AND s.expires_at > NOW()
				LIMIT 1
			`;
			if (rows?.[0]) {
				event.locals.user = rows[0];
			}
		} catch {
			event.locals.user = null;
		}
	}

	const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
	const isLoginRoute = pathname === '/admin/login' || pathname.startsWith('/admin/login/');

	if (isAdminRoute && !isLoginRoute && !adminPayload) {
		throw redirect(302, '/admin/login');
	}

	return resolve(event);
}
