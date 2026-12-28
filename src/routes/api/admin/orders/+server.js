import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

export async function GET({ locals, url }) {
	if (!locals?.isAdmin && !locals?.adminUser) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const page = Math.max(Number.parseInt(url.searchParams.get('page') || '1', 10) || 1, 1);
	const pageSize = Math.min(
		Math.max(Number.parseInt(url.searchParams.get('pageSize') || '10', 10) || 10, 5),
		100
	);
	const q = String(url.searchParams.get('q') ?? '').trim().toLowerCase();
	const status = String(url.searchParams.get('status') ?? '').trim().toLowerCase();
	const offset = (page - 1) * pageSize;
	const pattern = `%${q}%`;

	try {
		const sql = getSql();

		const countRows = await sql`
			SELECT COUNT(*)::int AS total
			FROM orders o
			WHERE (${q === ''} OR (
				LOWER(COALESCE(o.order_number, o.id::text, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.customer_name, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.customer_email, '')) LIKE ${pattern}
				OR COALESCE(o.customer_phone, '') LIKE ${pattern}
			))
			  AND (${status === '' || status === 'all'} OR LOWER(COALESCE(o.status, '')) = ${status})
		`;
		const total = countRows?.[0]?.total ?? 0;

		const rows = await sql`
			SELECT
				o.id,
				o.order_number,
				o.customer_name,
				o.customer_email,
				o.customer_phone,
				o.status,
				o.payment_status,
				o.total_amount,
				o.currency,
				o.items_count,
				o.tracking_number,
				o.notes,
				o.created_at,
				o.updated_at
			FROM orders o
			WHERE (${q === ''} OR (
				LOWER(COALESCE(o.order_number, o.id::text, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.customer_name, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.customer_email, '')) LIKE ${pattern}
				OR COALESCE(o.customer_phone, '') LIKE ${pattern}
			))
			  AND (${status === '' || status === 'all'} OR LOWER(COALESCE(o.status, '')) = ${status})
			ORDER BY o.created_at DESC NULLS LAST, o.id DESC
			LIMIT ${pageSize} OFFSET ${offset}
		`;

		const statsRows = await sql`
			SELECT
				COUNT(*)::int AS total_orders,
				COUNT(*) FILTER (WHERE LOWER(COALESCE(status, '')) IN ('pending', 'processing', 'confirmed'))::int AS open_orders,
				COUNT(*) FILTER (WHERE LOWER(COALESCE(status, '')) IN ('shipped', 'out_for_delivery'))::int AS in_transit,
				COALESCE(SUM(total_amount) FILTER (WHERE LOWER(COALESCE(payment_status, '')) = 'paid'), 0)::numeric AS paid_revenue
			FROM orders
		`;

		return json({
			ok: true,
			orders: (rows ?? []).map((o) => ({
				...o,
				total_amount: Number(o.total_amount ?? 0),
				created_at: o.created_at ? new Date(o.created_at).toISOString() : null,
				updated_at: o.updated_at ? new Date(o.updated_at).toISOString() : null
			})),
			stats: {
				totalOrders: Number(statsRows?.[0]?.total_orders ?? 0),
				openOrders: Number(statsRows?.[0]?.open_orders ?? 0),
				inTransit: Number(statsRows?.[0]?.in_transit ?? 0),
				paidRevenue: Number(statsRows?.[0]?.paid_revenue ?? 0)
			},
			pagination: {
				page,
				pageSize,
				total,
				totalPages: Math.max(Math.ceil(total / pageSize), 1)
			}
		});
	} catch (err) {
		console.error('[api/admin/orders GET]', err);
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to load orders.' },
			{ status: 500 }
		);
	}
}