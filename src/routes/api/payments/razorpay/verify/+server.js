import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { verifyCheckoutSignature } from '$lib/server/razorpay.js';

export async function POST({ request }) {
	const body = await request.json().catch(() => null);
	const orderNumber = String(body?.orderNumber ?? '').trim();
	const razorpayOrderId = String(body?.razorpay_order_id ?? '').trim();
	const razorpayPaymentId = String(body?.razorpay_payment_id ?? '').trim();
	const razorpaySignature = String(body?.razorpay_signature ?? '').trim();

	if (!orderNumber || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
		return json({ ok: false, message: 'Missing payment verification fields.' }, { status: 400 });
	}

	const valid = verifyCheckoutSignature({
		orderId: razorpayOrderId,
		paymentId: razorpayPaymentId,
		signature: razorpaySignature
	});

	if (!valid) {
		return json({ ok: false, message: 'Invalid payment signature.' }, { status: 400 });
	}

	const sql = getSql();
	const rows = await sql`
		UPDATE orders
		SET
			payment_provider = 'razorpay',
			gateway_order_id = ${razorpayOrderId},
			gateway_payment_id = ${razorpayPaymentId},
			payment_status = 'paid',
			status = CASE WHEN LOWER(COALESCE(status, '')) = 'pending' THEN 'confirmed' ELSE status END,
			paid_at = COALESCE(paid_at, NOW()),
			updated_at = NOW()
		WHERE order_number = ${orderNumber}
		  AND (gateway_order_id IS NULL OR gateway_order_id = ${razorpayOrderId})
		RETURNING id, order_number, status, payment_status, paid_at
	`;

	if (!rows?.length) {
		return json({ ok: false, message: 'Order mismatch or not found.' }, { status: 404 });
	}

	return json({ ok: true, order: rows[0] });
}