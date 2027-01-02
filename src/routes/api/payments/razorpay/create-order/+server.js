import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { createRazorpayOrder, getRazorpayKeyId } from '$lib/server/razorpay.js';

export async function POST({ request, locals }) {
	const body = await request.json().catch(() => null);
	const orderRef = String(body?.orderNumber ?? body?.order_number ?? body?.orderId ?? '').trim();
	if (!orderRef) {
		return json({ ok: false, message: 'Order reference is required.' }, { status: 400 });
	}

	const sql = getSql();
	const rows = await sql`
		SELECT id, order_number, user_id, customer_name, customer_email, customer_phone,
		       total_amount, currency, payment_status, gateway_order_id
		FROM orders
		WHERE order_number = ${orderRef} OR id::text = ${orderRef}
		LIMIT 1
	`;

	const order = rows?.[0];
	if (!order) {
		return json({ ok: false, message: 'Order not found.' }, { status: 404 });
	}

	if (locals.user?.id && order.user_id && order.user_id !== locals.user.id && !locals.isAdmin) {
		return json({ ok: false, message: 'Forbidden.' }, { status: 403 });
	}

	if ((order.payment_status || '').toLowerCase() === 'paid') {
		return json({ ok: false, message: 'Order is already paid.' }, { status: 409 });
	}

	const currency = order.currency || 'INR';
	const amountPaise = Math.round(Number(order.total_amount || 0) * 100);
	if (amountPaise <= 0) {
		return json({ ok: false, message: 'Invalid order total.' }, { status: 400 });
	}

	try {
		const keyId = getRazorpayKeyId();
		let razorpayOrderId = order.gateway_order_id;

		if (!razorpayOrderId) {
			const rpOrder = await createRazorpayOrder({
				amountPaise,
				currency,
				receipt: order.order_number,
				notes: { order_number: order.order_number }
			});
			razorpayOrderId = rpOrder.id;

			await sql`
				UPDATE orders
				SET
					payment_provider = 'razorpay',
					gateway_order_id = ${razorpayOrderId},
					updated_at = NOW()
				WHERE id = ${order.id}
			`;
		}

		return json({
			ok: true,
			keyId,
			razorpayOrderId,
			amountPaise,
			currency,
			orderNumber: order.order_number,
			customer: {
				name: order.customer_name || '',
				email: order.customer_email || '',
				contact: order.customer_phone || ''
			}
		});
	} catch (err) {
		console.error('[razorpay/create-order]', err);
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to initiate payment.' },
			{ status: 500 }
		);
	}
}