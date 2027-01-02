import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';
import { verifyWebhookSignature } from '$lib/server/razorpay.js';
import { notifyAdminDiscord } from '$lib/server/notifyAdmin.js';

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
	const signature = request.headers.get('x-razorpay-signature') || '';
	const eventId = request.headers.get('x-razorpay-event-id') || '';

	if (!verifyWebhookSignature(rawBody, signature)) {
		return json({ ok: false, message: 'Invalid webhook signature.' }, { status: 401 });
	}

	let payload;
	try {
		payload = JSON.parse(rawBody);
	} catch {
		return json({ ok: false, message: 'Invalid JSON payload.' }, { status: 400 });
	}

	const sql = getSql();

	if (eventId) {
		const inserted = await sql`
			INSERT INTO webhook_events (event_id, provider, event_type)
			VALUES (${eventId}, 'razorpay', ${String(payload?.event || 'unknown')})
			ON CONFLICT (event_id) DO NOTHING
			RETURNING event_id
		`;
		if (!inserted?.length) {
			return json({ ok: true, duplicate: true });
		}
	}

	const event = payload?.event || '';
	const paymentEntity = payload?.payload?.payment?.entity ?? null;
	const orderEntity = payload?.payload?.order?.entity ?? null;

	const gatewayOrderId = paymentEntity?.order_id || orderEntity?.id || null;
	const gatewayPaymentId = paymentEntity?.id || null;

	if (event === 'payment.captured' || event === 'order.paid') {
		if (gatewayOrderId) {
			const updated = await sql`
				UPDATE orders
				SET
					payment_provider = 'razorpay',
					gateway_order_id = COALESCE(gateway_order_id, ${gatewayOrderId}),
					gateway_payment_id = COALESCE(${gatewayPaymentId}, gateway_payment_id),
					payment_status = 'paid',
					status = CASE WHEN LOWER(COALESCE(status, '')) = 'pending' THEN 'confirmed' ELSE status END,
					paid_at = COALESCE(paid_at, NOW()),
					updated_at = NOW()
				WHERE gateway_order_id = ${gatewayOrderId}
				RETURNING *
			`;

			const order = updated?.[0];
			if (order) {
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
					} catch (err) {
						console.error('[discord-webhook-notify]', err);
						await sql`UPDATE orders SET admin_notified_at = NULL WHERE id = ${order.id}`;
						return json({ ok: false, message: 'Notification failed' }, { status: 500 });
					}
				}
			}
		}
	} else if (event === 'payment.failed') {
		if (gatewayOrderId) {
			await sql`
				UPDATE orders
				SET
					payment_status = CASE WHEN LOWER(COALESCE(payment_status, '')) = 'paid' THEN 'paid' ELSE 'failed' END,
					gateway_payment_id = COALESCE(${gatewayPaymentId}, gateway_payment_id),
					updated_at = NOW()
				WHERE gateway_order_id = ${gatewayOrderId}
			`;
		}
	} else if (event === 'refund.processed') {
		const refundPaymentId = payload?.payload?.refund?.entity?.payment_id || gatewayPaymentId;
		if (refundPaymentId || gatewayOrderId) {
			await sql`
				UPDATE orders
				SET
					payment_status = 'refunded',
					status = CASE WHEN LOWER(COALESCE(status, '')) IN ('pending', 'confirmed') THEN 'refunded' ELSE status END,
					updated_at = NOW()
				WHERE (${refundPaymentId}::text IS NOT NULL AND gateway_payment_id = ${refundPaymentId})
				   OR (${gatewayOrderId}::text IS NOT NULL AND gateway_order_id = ${gatewayOrderId})
			`;
		}
	}

	return json({ ok: true });
}