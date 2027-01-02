import crypto from 'node:crypto';
import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { getSql } from '$lib/server/db.js';
import { notifyAdminDiscord } from '$lib/server/notifyAdmin.js';

function verifyRazorpaySignature(rawBody, signature, secret) {
	const cleanSecret = String(secret ?? '').trim();
	const cleanSig = String(signature ?? '').trim();
	if (!cleanSig || !cleanSecret) return false;
	const expected = crypto.createHmac('sha256', cleanSecret).update(rawBody).digest('hex');
	const a = Buffer.from(expected, 'utf8');
	const b = Buffer.from(cleanSig, 'utf8');
	return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function parseOrderNotes(rawNotes) {
	if (!rawNotes) return {};
	if (typeof rawNotes === 'object') return rawNotes;
	try {
		return JSON.parse(rawNotes);
	} catch {
		return {};
	}
}

export async function POST({ request }) {
	const rawBody = await request.text();
	const signature = request.headers.get('x-razorpay-signature');

	if (!verifyRazorpaySignature(rawBody, signature, env.RAZORPAY_WEBHOOK_SECRET)) {
		console.warn('[webhook/payment] Invalid Razorpay signature');
		return json({ error: 'Invalid signature' }, { status: 400 });
	}

	let event;
	try {
		event = JSON.parse(rawBody);
	} catch {
		return json({ error: 'Invalid JSON' }, { status: 400 });
	}

	if (event?.event !== 'payment.captured' && event?.event !== 'order.paid') {
		return json({ ok: true, ignored: event?.event || 'unknown' });
	}

	const paymentEntity = event?.payload?.payment?.entity;
	const orderEntity = event?.payload?.order?.entity;
	const gatewayOrderId = paymentEntity?.order_id || orderEntity?.id;
	const paymentId = paymentEntity?.id || null;

	if (!gatewayOrderId) {
		console.warn('[webhook/payment] Missing gateway_order_id', { event: event.event });
		return json({ ok: true, skipped: 'missing_order_id' });
	}

	const sql = getSql();

	const updated = await sql`
		UPDATE orders
		SET
			status = 'paid',
			payment_status = 'paid',
			payment_id = COALESCE(${paymentId}, payment_id),
			paid_at = COALESCE(paid_at, NOW()),
			updated_at = NOW()
		WHERE gateway_order_id = ${gatewayOrderId}
		RETURNING *
	`;

	const order = updated[0];
	if (!order) {
		console.warn('[webhook/payment] Order not found for gateway_order_id', { gatewayOrderId });
		return json({ ok: true, skipped: 'order_not_found' });
	}

	const claimed = await sql`
		UPDATE orders
		SET admin_notified_at = NOW()
		WHERE id = ${order.id} AND admin_notified_at IS NULL
		RETURNING id
	`;

	if (claimed.length > 0) {
		const notesObj = parseOrderNotes(order.notes);
		const region = order.currency === 'USD' ? 'US' : 'IN';
		const pricing = notesObj?.pricing || {};
		const shippingCharge = Number(pricing.shipping_fee ?? notesObj?.shipping?.fee ?? 0) || 0;
		const rawItems = Array.isArray(notesObj?.items) ? notesObj.items : [];

		try {
			await notifyAdminDiscord({
				id: order.id,
				orderNumber: order.order_number,
				region,
				total: order.total_amount,
				shippingCharge,
				freeShipping: shippingCharge === 0,
				customerName: order.customer_name,
				customerPhone: order.customer_phone,
				customerEmail: order.customer_email,
				mediaNote: notesObj?.address || notesObj?.whatsapp || '',
				items: rawItems.map((i) => ({
					title: i.title || 'Item',
					color: i.color || i.variant || '',
					size: i.size || '',
					qty: i.quantity || i.qty || 1,
					unitPrice: i.price ?? i.unitPrice ?? 0
				}))
			});
			console.log('[webhook/payment] Discord notified', { orderNumber: order.order_number });
		} catch (err) {
			console.error('[discord-webhook-notify]', err);
			await sql`UPDATE orders SET admin_notified_at = NULL WHERE id = ${order.id}`;
			return json({ error: 'Notification failed' }, { status: 500 });
		}
	}

	return json({ ok: true });
}