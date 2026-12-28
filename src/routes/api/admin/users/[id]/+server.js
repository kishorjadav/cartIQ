import { json } from '@sveltejs/kit';
import crypto from 'node:crypto';
import { getSql } from '$lib/server/db.js';

function hashPassword(password) {
	const salt = crypto.randomBytes(16).toString('hex');
	const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
	return `${salt}:${derived}`;
}

function isAdmin(locals) {
	return Boolean(locals?.isAdmin || locals?.adminUser);
}

function toIso(value) {
	if (!value) return null;
	const d = new Date(value);
	return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function GET({ params, locals }) {
	if (!isAdmin(locals)) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const id = String(params.id ?? '').trim();
	if (!id) {
		return json({ ok: false, message: 'Missing user id.' }, { status: 400 });
	}

	try {
		const sql = getSql();
		const rows = await sql`
			SELECT
				u.id,
				u.full_name,
				u.email,
				u.phone,
				u.created_at,
				u.updated_at,
				COUNT(s.id) FILTER (WHERE s.expires_at > NOW())::int AS active_sessions
			FROM users u
			LEFT JOIN sessions s ON s.user_id = u.id
			WHERE u.id = ${id}
			GROUP BY u.id, u.full_name, u.email, u.phone, u.created_at, u.updated_at
		`;

		if (!rows?.length) {
			return json({ ok: false, message: 'User not found.' }, { status: 404 });
		}

		const user = rows[0];
		return json({
			ok: true,
			user: {
				...user,
				created_at: toIso(user.created_at),
				updated_at: toIso(user.updated_at)
			}
		});
	} catch (err) {
		console.error('[api/admin/users/[id] GET]', err);
		if (err?.code === '22P02') {
			return json({ ok: false, message: 'Invalid user id.' }, { status: 400 });
		}
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to load user.' },
			{ status: 500 }
		);
	}
}

export async function PATCH({ params, request, locals }) {
	if (!isAdmin(locals)) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const id = String(params.id ?? '').trim();
	if (!id) {
		return json({ ok: false, message: 'Missing user id.' }, { status: 400 });
	}

	const body = await request.json().catch(() => null);
	if (!body || typeof body !== 'object') {
		return json({ ok: false, message: 'Invalid JSON payload.' }, { status: 400 });
	}

	const hasFullName = Object.prototype.hasOwnProperty.call(body, 'fullName');
	const hasEmail = Object.prototype.hasOwnProperty.call(body, 'email');
	const hasPhone = Object.prototype.hasOwnProperty.call(body, 'phone');
	const password = typeof body.password === 'string' ? body.password : '';
	const revokeSessions = Boolean(body.revokeSessions);

	if (password && password.length < 8) {
		return json(
			{ ok: false, message: 'Password must be at least 8 characters.' },
			{ status: 400 }
		);
	}

	try {
		const sql = getSql();

		const existingRows = await sql`
			SELECT id, full_name, email, phone
			FROM users
			WHERE id = ${id}
		`;
		if (!existingRows?.length) {
			return json({ ok: false, message: 'User not found.' }, { status: 404 });
		}

		const existing = existingRows[0];
		const fullName = hasFullName ? String(body.fullName ?? '').trim() : existing.full_name;
		const email = hasEmail
			? String(body.email ?? '').trim().toLowerCase()
			: String(existing.email ?? '').trim().toLowerCase();
		const phone = hasPhone ? String(body.phone ?? '').trim() || null : existing.phone;

		if (!fullName || !email) {
			return json({ ok: false, message: 'Full name and email are required.' }, { status: 400 });
		}

		const nextPasswordHash = password ? hashPassword(password) : null;

		const rows = nextPasswordHash
			? await sql`
					UPDATE users
					SET
						full_name = ${fullName},
						email = ${email},
						phone = ${phone},
						password_hash = ${nextPasswordHash},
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

		if (revokeSessions || nextPasswordHash) {
			if (revokeSessions) {
				await sql`DELETE FROM sessions WHERE user_id = ${id}`;
			}
			if (nextPasswordHash) {
				await sql`DELETE FROM password_reset_tokens WHERE user_id = ${id}`.catch(() => {});
			}
		}

		const sessionRows = await sql`
			SELECT COUNT(*)::int AS active_sessions
			FROM sessions
			WHERE user_id = ${id} AND expires_at > NOW()
		`;

		const updated = rows[0];
		return json({
			ok: true,
			passwordReset: Boolean(nextPasswordHash),
			user: {
				...updated,
				active_sessions: sessionRows?.[0]?.active_sessions ?? 0,
				created_at: toIso(updated.created_at),
				updated_at: toIso(updated.updated_at)
			}
		});
	} catch (err) {
		console.error('[api/admin/users/[id] PATCH]', err);
		if (err?.code === '22P02') {
			return json({ ok: false, message: 'Invalid user id.' }, { status: 400 });
		}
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
	if (!isAdmin(locals)) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const id = String(params.id ?? '').trim();
	if (!id) {
		return json({ ok: false, message: 'Missing user id.' }, { status: 400 });
	}

	try {
		const sql = getSql();
		await sql`DELETE FROM password_reset_tokens WHERE user_id = ${id}`.catch(() => {});
		await sql`DELETE FROM sessions WHERE user_id = ${id}`;
		const deleted = await sql`DELETE FROM users WHERE id = ${id} RETURNING id`;

		if (!deleted?.length) {
			return json({ ok: false, message: 'User not found.' }, { status: 404 });
		}

		return json({ ok: true, id });
	} catch (err) {
		console.error('[api/admin/users/[id] DELETE]', err);
		if (err?.code === '22P02') {
			return json({ ok: false, message: 'Invalid user id.' }, { status: 400 });
		}
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to delete user.' },
			{ status: 500 }
		);
	}
}