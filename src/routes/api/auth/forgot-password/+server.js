import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { createPasswordResetToken, normalizeEmail } from '$lib/server/auth.js';

export async function POST({ request, url }) {
	const body = await request.json().catch(() => null);
	const email = normalizeEmail(body?.email);

	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return json({ message: 'Please enter a valid email address.' }, { status: 400 });
	}

	const sql = getSql();
	const rows = await sql`
		SELECT id, email FROM users WHERE LOWER(email) = ${email} LIMIT 1
	`;

	const user = rows?.[0];
	if (user) {
		const { rawToken } = await createPasswordResetToken(user.id);
		const resetUrl = `${url.origin}/reset-password?token=${encodeURIComponent(rawToken)}`;

		if (process.env.NODE_ENV !== 'production') {
			console.info('[auth] Password reset link:', resetUrl);
		}
	}

	return json({
		ok: true,
		message: 'If an account matches that email, a reset link has been sent.'
	});
}
