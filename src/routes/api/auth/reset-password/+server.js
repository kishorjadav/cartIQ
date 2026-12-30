import crypto from 'node:crypto';
import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { hashPassword } from '$lib/server/password.js';

function hashToken(rawToken) {
	return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function POST({ request }) {
	const body = await request.json().catch(() => ({}));
	const token = String(body?.token ?? '').trim();
	const password = String(body?.password ?? '');

	if (!token) {
		return json({ ok: false, message: 'Reset token is missing.' }, { status: 400 });
	}
	if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
		return json(
			{ ok: false, message: 'Password must be 8+ characters with at least one letter and number.' },
			{ status: 400 }
		);
	}

	try {
		const sql = getSql();
		const tokenHash = hashToken(token);

		const rows = await sql`
			SELECT id, user_id
			FROM password_reset_tokens
			WHERE token_hash = ${tokenHash}
				AND used_at IS NULL
				AND expires_at > NOW()
			LIMIT 1
		`;

		const resetRow = rows?.[0];
		if (!resetRow) {
			return json(
				{ ok: false, message: 'This reset link is invalid or has expired.' },
				{ status: 400 }
			);
		}

		const passwordHash = await hashPassword(password);

		await sql`
			UPDATE users
			SET password_hash = ${passwordHash}
			WHERE id = ${resetRow.user_id}
		`;

		await sql`
			UPDATE password_reset_tokens
			SET used_at = NOW()
			WHERE id = ${resetRow.id}
		`;

		await sql`
			DELETE FROM sessions
			WHERE user_id = ${resetRow.user_id}
		`;

		return json({ ok: true, message: 'Password updated. You can now sign in.' });
	} catch (err) {
		console.error('[api/auth/reset-password]', err);
		return json({ ok: false, message: 'Could not reset password.' }, { status: 500 });
	}
}