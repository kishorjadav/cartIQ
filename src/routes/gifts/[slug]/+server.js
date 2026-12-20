import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

const WHATSAPP_NUMBER = '919008527266';

function generateOrderRef() {
	const rand = Math.floor(1000 + Math.random() * 9000);
	const ts = Date.now().toString(36).slice(-4).toUpperCase();
	return `TOM-${ts}${rand}`;
}

export async function POST({ request }) {
	const sql = getSql();
	if (!sql) {
		return json({ error: 'Database unavailable' }, { status: 500 });
	}

	const body = await request.json();
	const slug = String(body.slug || '').trim();
	const customerName = String(body.customerName || '').trim();
	const customerPhone = String(body.customerPhone || '').trim();
	const address = String(body.address || '').trim();
	const marketplaceOrderRef = String(body.orderRef || '').trim();

	if (!slug || !customerName || !customerPhone) {
		return json(
			{ error: 'Please enter your name and phone number.' },
			{ status: 400 }
		);
	}

	const [product] = await sql`
		SELECT id, name, price_inr
		FROM memory_products
		WHERE slug = ${slug} AND is_active = TRUE
		LIMIT 1
	`;

	if (!product) {
		return json({ error: 'Product not found' }, { status: 404 });
	}

	const orderRef = marketplaceOrderRef || generateOrderRef();
	const price = Number(product.price_inr) || 0;

	await sql`
		INSERT INTO memory_orders (
			order_ref,
			product_id,
			region,
			currency,
			price_inr,
			whatsapp_number,
			status
		)
		VALUES (
			${orderRef},
			${product.id},
			'IN',
			'INR',
			${price},
			${WHATSAPP_NUMBER},
			'pending_media'
		)
	`;

	const waMessage = [
		`Treasure of Memories Order: ${orderRef}`,
		`Item: ${product.name} (₹${price.toLocaleString('en-IN')})`,
		`Name: ${customerName}`,
		`Phone: ${customerPhone}`,
		address ? `Address: ${address}` : null,
		`Sending my photo & video for /v/<token> QR setup.`
	]
		.filter(Boolean)
		.join('\n');

	return json({
		ok: true,
		orderRef,
		whatsappUrl: `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waMessage)}`
	});
}