import crypto from 'node:crypto';
import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { sendResetEmail } from '$lib/server/mailer.js';

export async function POST({ request, url }) {
	const body = await request.json().catch(() => ({}));
	const email = String(body?.email ?? '').trim().toLowerCase();

	if (!email) {
		return json({ ok: false, message: 'Email is required.' }, { status: 400 });
	}

	try {
		const sql = getSql();
		const users = await sql`
			SELECT id, email, is_active
			FROM users
			WHERE LOWER(email) = ${email}
			LIMIT 1
		`;

		const user = users?.[0];
		if (user && user.is_active !== false) {
			const rawToken = crypto.randomBytes(32).toString('hex');
			const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
			const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

			await sql`
				INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
				VALUES (${user.id}, ${tokenHash}, ${expiresAt.toISOString()})
			`;

			const resetUrl = `${url.origin}/reset-password?token=${encodeURIComponent(rawToken)}`;
			await sendResetEmail({ to: user.email, resetUrl });
		}

		return json({
			ok: true,
			message: `If an account exists for ${email}, a reset link has been sent. It expires in 30 minutes.`
		});
	} catch (err) {
		console.error('[api/auth/forgot-password]', err);
		return json({ ok: false, message: 'Could not process request.' }, { status: 500 });
	}
}