import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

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

	const userId = String(params.id ?? '').trim();
	if (!userId) {
		return json({ ok: false, message: 'Missing user id.' }, { status: 400 });
	}

	try {
		const sql = getSql();
		const rows = await sql`
			SELECT
				id,
				user_id,
				created_at,
				expires_at,
				ip_address,
				user_agent
			FROM sessions
			WHERE user_id::text = ${userId}
			ORDER BY created_at DESC NULLS LAST, id DESC
		`.catch(async () => {
			return await sql`
				SELECT
					id,
					user_id,
					created_at,
					expires_at
				FROM sessions
				WHERE user_id::text = ${userId}
				ORDER BY created_at DESC NULLS LAST, id DESC
			`;
		});

		const now = Date.now();
		const sessions = (rows ?? []).map((s) => ({
			id: s.id,
			user_id: s.user_id,
			ip_address: s.ip_address ?? null,
			user_agent: s.user_agent ?? null,
			created_at: toIso(s.created_at),
			expires_at: toIso(s.expires_at),
			is_expired: s.expires_at ? new Date(s.expires_at).getTime() <= now : false
		}));

		return json({ ok: true, sessions });
	} catch (err) {
		console.error('[api/admin/users/[id]/sessions GET]', err);
		if (err?.code === '22P02') {
			return json({ ok: false, message: 'Invalid user id.' }, { status: 400 });
		}
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to load sessions.' },
			{ status: 500 }
		);
	}
}