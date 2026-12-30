import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

function isAdmin(locals) {
	return Boolean(locals?.isAdmin || locals?.adminUser);
}

export async function DELETE({ params, locals }) {
	if (!isAdmin(locals)) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const userId = String(params.id ?? '').trim();
	const sessionId = String(params.sessionId ?? '').trim();
	if (!userId || !sessionId) {
		return json({ ok: false, message: 'Missing user or session id.' }, { status: 400 });
	}

	try {
		const sql = getSql();
		const deleted = await sql`
			DELETE FROM sessions
			WHERE user_id::text = ${userId} AND id::text = ${sessionId}
			RETURNING id
		`;

		if (!deleted?.length) {
			return json({ ok: false, message: 'Session not found.' }, { status: 404 });
		}

		const remainingRows = await sql`
			SELECT COUNT(*)::int AS active_sessions
			FROM sessions
			WHERE user_id::text = ${userId} AND expires_at > NOW()
		`;

		return json({
			ok: true,
			revokedId: deleted[0].id,
			active_sessions: Number(remainingRows?.[0]?.active_sessions ?? 0)
		});
	} catch (err) {
		console.error('[api/admin/users/[id]/sessions/[sessionId] DELETE]', err);
		if (err?.code === '22P02') {
			return json({ ok: false, message: 'Invalid id format.' }, { status: 400 });
		}
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to revoke session.' },
			{ status: 500 }
		);
	}
}