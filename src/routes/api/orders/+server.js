import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

function generateOrderNumber() {
	const rand = Math.floor(100000 + Math.random() * 900000);
	return `TOM-${rand}`;
}

export async function POST({ request, locals }) {
	const body = await request.json().catch(() => null);
	if (!body) {
		return json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 });
	}

	const customerName = String(body.customer_name ?? locals.user?.name ?? '').trim();
	const customerEmail = String(body.customer_email ?? locals.user?.email ?? '').trim() || null;
	const customerPhone = String(body.customer_phone ?? '').trim() || null;
	const totalAmount = Math.max(Number(body.total_amount ?? body.total ?? 0) || 0, 0);
	const itemsCount = Math.max(
		Number.parseInt(String(body.items_count ?? body.itemsCount ?? '1'), 10) || 1,
		1
	);
	const currency = String(body.currency ?? 'INR').trim() || 'INR';
	const orderNumber = String(body.order_number ?? '').trim() || generateOrderNumber();

	const rawNotes = String(body.notes ?? '').trim();
	const fallbackAddress = String(body.shipping_address ?? '').trim();
	const notes =
		rawNotes ||
		(fallbackAddress || Array.isArray(body.items)
			? JSON.stringify({
					address: fallbackAddress,
					shipping: body.shipping ?? null,
					whatsapp: '9008527266 video link pending',
					items: Array.isArray(body.items) ? body.items : []
				})
			: null);

	if (!customerName) {
		return json({ ok: false, message: 'Customer name is required.' }, { status: 400 });
	}

	try {
		const sql = getSql();
		const rows = await sql`
			INSERT INTO orders (
				order_number,
				user_id,
				customer_name,
				customer_email,
				customer_phone,
				status,
				payment_status,
				total_amount,
				currency,
				items_count,
				notes
			)
			VALUES (
				${orderNumber},
				${locals.user?.id ?? null},
				${customerName},
				${customerEmail},
				${customerPhone},
				'pending',
				'pending',
				${totalAmount},
				${currency},
				${itemsCount},
				${notes}
			)
			RETURNING id, order_number, status, payment_status, total_amount, created_at
		`;

		return json({ ok: true, order: rows[0] }, { status: 201 });
	} catch (err) {
		console.error('[api/orders POST]', err);
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Failed to create order.' },
			{ status: 500 }
		);
	}
}