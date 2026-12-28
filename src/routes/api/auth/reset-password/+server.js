import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { hashPassword, sha256 } from '$lib/server/auth.js';

export async function POST({ request }) {
	const body = await request.json().catch(() => null);
	const token = String(body?.token ?? '').trim();
	const password = String(body?.password ?? '');

	if (!token) {
		return json({ message: 'Missing reset token.' }, { status: 400 });
	}
	if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
		return json(
			{ message: 'Password must be 8+ characters with letters and a number.' },
			{ status: 400 }
		);
	}

	const sql = getSql();
	const tokenHash = sha256(token);

	const tokenRows = await sql`
		SELECT id, user_id
		FROM password_reset_tokens
		WHERE token_hash = ${tokenHash}
		  AND used_at IS NULL
		  AND expires_at > NOW()
		LIMIT 1
	`;

	const resetRow = tokenRows?.[0];
	if (!resetRow) {
		return json({ message: 'Reset link is invalid or expired.' }, { status: 400 });
	}

	const passwordHash = hashPassword(password);

	await sql`
		UPDATE users
		SET password_hash = ${passwordHash}, updated_at = NOW()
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

	return json({ ok: true });
}
