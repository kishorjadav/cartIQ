import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { fetchRazorpayOrderPayments } from '$lib/server/razorpay.js';

export async function POST({ params, locals }) {
	if (!locals?.isAdmin && !locals?.adminUser) {
		return json({ ok: false, message: 'Unauthorized' }, { status: 401 });
	}

	const id = String(params.id ?? '').trim();
	if (!id) {
		return json({ ok: false, message: 'Missing order id.' }, { status: 400 });
	}

	const sql = getSql();
	const existingRows = await sql`
		SELECT id, order_number, gateway_order_id, gateway_payment_id, payment_status, status, paid_at
		FROM orders
		WHERE id::text = ${id} OR order_number = ${id}
		LIMIT 1
	`;
	const order = existingRows?.[0];
	if (!order) {
		return json({ ok: false, message: 'Order not found.' }, { status: 404 });
	}
	if (!order.gateway_order_id) {
		return json({ ok: false, message: 'No Razorpay order ID linked to this order.' }, { status: 400 });
	}

	try {
		const payments = await fetchRazorpayOrderPayments(order.gateway_order_id);
		const captured = payments.find((p) => p?.status === 'captured' || p?.captured === true);
		const refunded = payments.find((p) => p?.status === 'refunded');

		let nextPaymentStatus = order.payment_status;
		let nextPaymentId = order.gateway_payment_id;
		let nextStatus = order.status;
		let markPaid = false;

		if (captured) {
			nextPaymentId = captured.id || nextPaymentId;
			nextPaymentStatus = refunded ? 'refunded' : 'paid';
			markPaid = true;
			if (String(nextStatus || '').toLowerCase() === 'pending') {
				nextStatus = 'confirmed';
			}
		}

		const updatedRows = await sql`
			UPDATE orders
			SET
				payment_provider = 'razorpay',
				gateway_payment_id = ${nextPaymentId},
				payment_status = ${nextPaymentStatus},
				status = ${nextStatus},
				paid_at = CASE WHEN ${markPaid} THEN COALESCE(paid_at, NOW()) ELSE paid_at END,
				updated_at = NOW()
			WHERE id = ${order.id}
			RETURNING id, order_number, status, payment_status, payment_provider, gateway_order_id, gateway_payment_id, paid_at, updated_at
		`;

		return json({ ok: true, order: updatedRows[0] });
	} catch (err) {
		console.error('[admin/orders/sync-payment]', err);
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to sync payment.' },
			{ status: 500 }
		);
	}
}