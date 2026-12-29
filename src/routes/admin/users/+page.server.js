import { getSql } from '$lib/server/db.js';

const DEFAULT_PAGE_SIZE = 10;

export async function load({ locals, url }) {
	const page = Math.max(Number.parseInt(url.searchParams.get('page') || '1', 10) || 1, 1);
	const pageSize = Math.min(
		Math.max(
			Number.parseInt(url.searchParams.get('pageSize') || String(DEFAULT_PAGE_SIZE), 10) ||
				DEFAULT_PAGE_SIZE,
			5
		),
		100
	);
	const q = String(url.searchParams.get('q') ?? '').trim().toLowerCase();
	const offset = (page - 1) * pageSize;

	try {
		const sql = getSql();
		const pattern = `%${q}%`;

		const countRows = q
			? await sql`
					SELECT COUNT(*)::int AS total
					FROM users u
					WHERE LOWER(COALESCE(u.full_name, '')) LIKE ${pattern}
					   OR LOWER(COALESCE(u.email, '')) LIKE ${pattern}
					   OR COALESCE(u.phone, '') LIKE ${pattern}
				`
			: await sql`
					SELECT COUNT(*)::int AS total
					FROM users u
				`;

		const total = countRows?.[0]?.total ?? 0;

		const users = q
			? await sql`
					SELECT
						u.id,
						u.full_name,
						u.email,
						u.phone,
						COALESCE(u.is_active, TRUE) AS is_active,
						u.created_at,
						u.updated_at,
						COUNT(s.id) FILTER (WHERE s.expires_at > NOW())::int AS active_sessions
					FROM users u
					LEFT JOIN sessions s ON s.user_id = u.id
					WHERE LOWER(COALESCE(u.full_name, '')) LIKE ${pattern}
					   OR LOWER(COALESCE(u.email, '')) LIKE ${pattern}
					   OR COALESCE(u.phone, '') LIKE ${pattern}
					GROUP BY u.id, u.full_name, u.email, u.phone, u.is_active, u.created_at, u.updated_at
					ORDER BY u.created_at DESC NULLS LAST, u.email ASC
					LIMIT ${pageSize} OFFSET ${offset}
				`
			: await sql`
					SELECT
						u.id,
						u.full_name,
						u.email,
						u.phone,
						COALESCE(u.is_active, TRUE) AS is_active,
						u.created_at,
						u.updated_at,
						COUNT(s.id) FILTER (WHERE s.expires_at > NOW())::int AS active_sessions
					FROM users u
					LEFT JOIN sessions s ON s.user_id = u.id
					GROUP BY u.id, u.full_name, u.email, u.phone, u.is_active, u.created_at, u.updated_at
					ORDER BY u.created_at DESC NULLS LAST, u.email ASC
					LIMIT ${pageSize} OFFSET ${offset}
				`;

		return {
			users: (users ?? []).map((u) => ({
				...u,
				is_active: Boolean(u.is_active ?? true),
				created_at: u.created_at ? new Date(u.created_at).toISOString() : null,
				updated_at: u.updated_at ? new Date(u.updated_at).toISOString() : null
			})),
			pagination: {
				page,
				pageSize,
				total,
				totalPages: Math.max(Math.ceil(total / pageSize), 1)
			},
			q,
			loadError: '',
			adminUser: locals.adminUser ?? null
		};
	} catch (err) {
		console.error('[admin/users load]', err);
		return {
			users: [],
			pagination: { page: 1, pageSize, total: 0, totalPages: 1 },
			q,
			loadError: err instanceof Error ? err.message : 'Failed to query users table.',
			adminUser: locals.adminUser ?? null
		};
	}
}