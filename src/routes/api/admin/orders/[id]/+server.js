import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

export async function PATCH({ params, request, locals }) {
	if (!locals?.isAdmin && !locals?.adminUser) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const id = String(params.id ?? '').trim();
	if (!id) {
		return json({ ok: false, message: 'Missing order id.' }, { status: 400 });
	}

	const body = await request.json().catch(() => null);
	if (!body) {
		return json({ ok: false, message: 'Invalid JSON payload.' }, { status: 400 });
	}

	const status = String(body.status ?? 'pending').trim().toLowerCase();
	const paymentStatus = String(body.paymentStatus ?? 'pending').trim().toLowerCase();
	const trackingNumber = String(body.trackingNumber ?? '').trim() || null;
	const notes = String(body.notes ?? '').trim() || null;

	try {
		const sql = getSql();
		const rows = await sql`
			UPDATE orders
			SET
				status = ${status},
				payment_status = ${paymentStatus},
				tracking_number = ${trackingNumber},
				notes = ${notes},
				updated_at = NOW()
			WHERE id::text = ${id} OR order_number = ${id}
			RETURNING
				id,
				order_number,
				customer_name,
				customer_email,
				customer_phone,
				status,
				payment_status,
				total_amount,
				currency,
				items_count,
				tracking_number,
				notes,
				created_at,
				updated_at
		`;

		if (!rows?.length) {
			return json({ ok: false, message: 'Order not found.' }, { status: 404 });
		}

		const o = rows[0];
		return json({
			ok: true,
			order: {
				...o,
				total_amount: Number(o.total_amount ?? 0),
				created_at: o.created_at ? new Date(o.created_at).toISOString() : null,
				updated_at: o.updated_at ? new Date(o.updated_at).toISOString() : null
			}
		});
	} catch (err) {
		console.error('[api/admin/orders/[id] PATCH]', err);
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to update order.' },
			{ status: 500 }
		);
	}
}