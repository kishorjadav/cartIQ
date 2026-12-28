import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import {
	clearUserSessionCookie,
	sha256,
	USER_SESSION_COOKIE
} from '$lib/server/auth.js';

export async function POST({ cookies }) {
	const rawToken = cookies.get(USER_SESSION_COOKIE);
	if (rawToken) {
		try {
			const sql = getSql();
			await sql`DELETE FROM sessions WHERE token_hash = ${sha256(rawToken)}`;
		} catch (err) {
			console.error('[logout POST]', err);
		}
	}
	clearUserSessionCookie(cookies);
	return json({ ok: true });
}