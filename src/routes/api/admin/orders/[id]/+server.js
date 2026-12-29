import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

const UUID_RE =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function cleanText(val) {
	if (val === undefined || val === null) return null;
	const s = String(val).trim();
	return s.length > 0 ? s : null;
}

function cleanUuid(val) {
	const s = cleanText(val);
	if (!s) return null;
	return UUID_RE.test(s) ? s : null;
}

function cleanDate(val) {
	const s = cleanText(val);
	if (!s) return null;
	const d = new Date(s);
	return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function PATCH({ params, request, locals }) {
	if (!locals?.isAdmin && !locals?.adminUser) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const id = String(params.id ?? '').trim();
	if (!id) {
		return json({ ok: false, message: 'Missing order id.' }, { status: 400 });
	}

	const body = await request.json().catch(() => null);
	if (!body || typeof body !== 'object') {
		return json({ ok: false, message: 'Invalid JSON payload.' }, { status: 400 });
	}

	const status = (cleanText(body.status) ?? 'pending').toLowerCase();
	const paymentStatus = (
		cleanText(body.paymentStatus ?? body.payment_status) ?? 'pending'
	).toLowerCase();
	const trackingNumber = cleanText(body.trackingNumber ?? body.tracking_number);
	const shippingAgent =
		cleanText(body.shippingAgent ?? body.shipping_agent)?.toLowerCase() ?? null;
	const externalOrderId = cleanText(body.externalOrderId ?? body.external_order_id);
	const sourceUrl = cleanText(body.sourceUrl ?? body.source_url);
	const orderDate = cleanDate(body.orderDate ?? body.order_date);

	const hasNotesField = Object.prototype.hasOwnProperty.call(body, 'notes') && body.notes !== undefined;
	const nextNotes = hasNotesField ? String(body.notes ?? '').trim() || null : null;

	const rawVendorId = body.vendorId ?? body.vendor_id;
	const vendorId = cleanUuid(rawVendorId);
	if (rawVendorId && !vendorId) {
		return json({ ok: false, message: 'Invalid vendor selection.' }, { status: 400 });
	}

	try {
		const sql = getSql();
		const rows = await sql`
			UPDATE orders
			SET
				status = ${status},
				payment_status = ${paymentStatus},
				order_date = ${orderDate}::timestamptz,
				vendor_id = ${vendorId}::uuid,
				external_order_id = ${externalOrderId},
				source_url = ${sourceUrl},
				shipping_agent = ${shippingAgent},
				tracking_number = ${trackingNumber},
				notes = CASE WHEN ${hasNotesField} THEN ${nextNotes} ELSE notes END,
				updated_at = NOW()
			WHERE id::text = ${id} OR order_number = ${id}
			RETURNING
				id,
				order_number,
				external_order_id,
				order_date,
				vendor_id,
				source_url,
				customer_name,
				customer_email,
				customer_phone,
				status,
				payment_status,
				total_amount,
				currency,
				items_count,
				shipping_agent,
				tracking_number,
				notes,
				created_at,
				updated_at
		`;

		if (!rows?.length) {
			return json({ ok: false, message: 'Order not found.' }, { status: 404 });
		}

		const o = rows[0];
		let vendorName = null;
		if (o.vendor_id) {
			const vRows = await sql`
				SELECT name FROM vendors WHERE id = ${o.vendor_id}::uuid LIMIT 1
			`;
			vendorName = vRows?.[0]?.name ?? null;
		}

		return json({
			ok: true,
			order: {
				...o,
				vendor_name: vendorName,
				total_amount: Number(o.total_amount ?? 0),
				order_date: o.order_date ? new Date(o.order_date).toISOString() : null,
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