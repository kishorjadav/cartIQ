import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { refundRazorpayPayment } from '$lib/server/razorpay.js';

export async function POST({ params, request, locals }) {
	if (!locals?.isAdmin && !locals?.adminUser) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const id = String(params.id ?? '').trim();
	if (!id) {
		return json({ ok: false, message: 'Missing order id.' }, { status: 400 });
	}

	const body = await request.json().catch(() => ({}));
	const rawAmountPaise = body?.amountPaise;
	const amountPaise =
		rawAmountPaise !== undefined && rawAmountPaise !== null
			? Math.round(Number(rawAmountPaise))
			: null;

	const sql = getSql();
	const rows = await sql`
		SELECT id, order_number, gateway_payment_id, payment_status
		FROM orders
		WHERE id::text = ${id} OR order_number = ${id}
		LIMIT 1
	`;
	const order = rows?.[0];
	if (!order) {
		return json({ ok: false, message: 'Order not found.' }, { status: 404 });
	}
	if (!order.gateway_payment_id) {
		return json({ ok: false, message: 'No Razorpay payment ID found to refund.' }, { status: 400 });
	}

	try {
		const refund = await refundRazorpayPayment({
			paymentId: order.gateway_payment_id,
			amountPaise: amountPaise && amountPaise > 0 ? amountPaise : null,
			notes: { order_number: order.order_number, source: 'admin_order_management' }
		});

		const isFullRefund = !amountPaise || amountPaise <= 0;
		const updatedRows = await sql`
			UPDATE orders
			SET
				payment_status = CASE WHEN ${isFullRefund} THEN 'refunded' ELSE payment_status END,
				status = CASE
					WHEN ${isFullRefund} AND LOWER(COALESCE(status, '')) IN ('pending', 'confirmed')
					THEN 'refunded'
					ELSE status
				END,
				updated_at = NOW()
			WHERE id = ${order.id}
			RETURNING id, order_number, status, payment_status, gateway_payment_id, updated_at
		`;

		return json({ ok: true, refund, order: updatedRows[0] });
	} catch (err) {
		console.error('[admin/orders/refund]', err);
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Refund failed.' },
			{ status: 500 }
		);
	}
}