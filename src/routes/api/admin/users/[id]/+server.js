import { json } from '@sveltejs/kit';
import crypto from 'node:crypto';
import { getSql } from '$lib/server/db.js';

function hashPassword(password) {
	const salt = crypto.randomBytes(16).toString('hex');
	const derived = crypto.scryptSync(password, salt, 64).toString('hex');
	return `${salt}:${derived}`;
}

export async function GET({ params, locals }) {
	if (!locals?.isAdmin && !locals?.adminUser) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const id = String(params.id ?? '').trim();
	const sql = getSql();
	const rows = await sql`
		SELECT id, full_name, email, phone, created_at, updated_at
		FROM users
		WHERE id = ${id}
	`;

	if (!rows?.length) {
		return json({ ok: false, message: 'User not found.' }, { status: 404 });
	}

	return json({ ok: true, user: rows[0] });
}

export async function PATCH({ params, request, locals }) {
	if (!locals?.isAdmin && !locals?.adminUser) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const id = String(params.id ?? '').trim();
	if (!id) {
		return json({ ok: false, message: 'Missing user id.' }, { status: 400 });
	}

	const body = await request.json().catch(() => null);
	if (!body) {
		return json({ ok: false, message: 'Invalid JSON payload.' }, { status: 400 });
	}

	const fullName = String(body.fullName ?? '').trim();
	const email = String(body.email ?? '').trim().toLowerCase();
	const phone = String(body.phone ?? '').trim() || null;
	const password = String(body.password ?? '');
	const revokeSessions = Boolean(body.revokeSessions);

	if (!fullName || !email) {
		return json({ ok: false, message: 'Full name and email are required.' }, { status: 400 });
	}

	try {
		const sql = getSql();

		const rows = password
			? await sql`
					UPDATE users
					SET
						full_name = ${fullName},
						email = ${email},
						phone = ${phone},
						password_hash = ${hashPassword(password)},
						updated_at = NOW()
					WHERE id = ${id}
					RETURNING id, full_name, email, phone, created_at, updated_at
				`
			: await sql`
					UPDATE users
					SET
						full_name = ${fullName},
						email = ${email},
						phone = ${phone},
						updated_at = NOW()
					WHERE id = ${id}
					RETURNING id, full_name, email, phone, created_at, updated_at
				`;

		if (!rows?.length) {
			return json({ ok: false, message: 'User not found.' }, { status: 404 });
		}

		if (revokeSessions) {
			await sql`DELETE FROM sessions WHERE user_id = ${id}`;
		}

		const sessionRows = await sql`
			SELECT COUNT(*)::int AS active_sessions
			FROM sessions
			WHERE user_id = ${id} AND expires_at > NOW()
		`;

		const updated = rows[0];
		return json({
			ok: true,
			user: {
				...updated,
				active_sessions: sessionRows?.[0]?.active_sessions ?? 0,
				created_at: updated.created_at ? new Date(updated.created_at).toISOString() : null,
				updated_at: updated.updated_at ? new Date(updated.updated_at).toISOString() : null
			}
		});
	} catch (err) {
		console.error('[api/admin/users/[id] PATCH]', err);
		if (err?.code === '23505') {
			return json({ ok: false, message: 'That email is already in use.' }, { status: 409 });
		}
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to update user.' },
			{ status: 500 }
		);
	}
}

export async function DELETE({ params, locals }) {
	if (!locals?.isAdmin && !locals?.adminUser) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const id = String(params.id ?? '').trim();
	if (!id) {
		return json({ ok: false, message: 'Missing user id.' }, { status: 400 });
	}

	try {
		const sql = getSql();
		await sql`DELETE FROM password_reset_tokens WHERE user_id = ${id}`;
		await sql`DELETE FROM sessions WHERE user_id = ${id}`;
		const deleted = await sql`DELETE FROM users WHERE id = ${id} RETURNING id`;

		if (!deleted?.length) {
			return json({ ok: false, message: 'User not found.' }, { status: 404 });
		}

		return json({ ok: true, id });
	} catch (err) {
		console.error('[api/admin/users/[id] DELETE]', err);
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to delete user.' },
			{ status: 500 }
		);
	}
}