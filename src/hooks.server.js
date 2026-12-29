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

	event.locals.adminUser = adminPayload ?? null;
	event.locals.admin = adminPayload ?? null;
	event.locals.isAdmin = Boolean(adminPayload);

	event.locals.user = null;
	const rawUserToken = event.cookies.get(USER_SESSION_COOKIE);

	if (rawUserToken) {
		try {
			const sql = getSql();
			const tokenHash = crypto.createHash('sha256').update(rawUserToken).digest('hex');
			const rows = await sql`
				SELECT
					u.id,
					u.full_name,
					u.email,
					u.phone,
					COALESCE(u.is_active, TRUE) AS is_active
				FROM sessions s
				JOIN users u ON u.id = s.user_id
				WHERE s.token_hash = ${tokenHash}
				  AND s.expires_at > NOW()
				LIMIT 1
			`;

			const sessionUser = rows?.[0];
			if (sessionUser && sessionUser.is_active !== false) {
				event.locals.user = sessionUser;
			} else {
				event.cookies.delete(USER_SESSION_COOKIE, { path: '/' });
			}
		} catch (err) {
			console.error('[hooks session lookup]', err);
			event.locals.user = null;
		}
	}

	if (pathname === '/checkout' || pathname.startsWith('/checkout/')) {
		console.log('[hooks checkout]', {
			hasCookie: Boolean(rawUserToken),
			userFound: Boolean(event.locals.user),
			userId: event.locals.user?.id ?? null
		});
	}

	const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
	const isLoginRoute = pathname === '/admin/login' || pathname.startsWith('/admin/login/');

	if (isAdminRoute && !isLoginRoute && !adminPayload) {
		throw redirect(302, '/admin/login');
	}

	return resolve(event);
}