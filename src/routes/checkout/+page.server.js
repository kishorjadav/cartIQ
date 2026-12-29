import { fail, redirect } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

function generateOrderNumber() {
	const rand = Math.floor(100000 + Math.random() * 900000);
	return `TOM-${rand}`;
}

export function load({ locals, url }) {
	if (!locals.user) {
		const next = encodeURIComponent(url.pathname + url.search);
		throw redirect(302, `/login?next=${next}`);
	}

	return {
		user: locals.user
	};
}

export const actions = {
	default: async ({ request, locals }) => {
		if (!locals.user) {
			throw redirect(302, '/login?next=%2Fcheckout');
		}

		const formData = await request.formData();

		const customerName = String(
			formData.get('customer_name') ?? locals.user?.full_name ?? locals.user?.name ?? ''
		).trim();
		const customerEmail = String(
			formData.get('customer_email') ?? locals.user?.email ?? ''
		).trim();
		const customerPhone = String(formData.get('customer_phone') ?? '').trim() || null;
		const address = String(formData.get('address') ?? '').trim();
		const city = String(formData.get('city') ?? '').trim();
		const pinCode = String(formData.get('pin_code') ?? '').trim();

		const totalAmount = Math.max(Number(formData.get('total_amount') ?? 0) || 0, 0);
		const itemsCount = Math.max(
			Number.parseInt(String(formData.get('items_count') ?? '1'), 10) || 1,
			1
		);
		const currency = String(formData.get('currency') ?? 'INR').trim() || 'INR';
		const orderNumber =
			String(formData.get('order_number') ?? '').trim() || generateOrderNumber();

		const rawItems = String(formData.get('items_json') ?? '').trim();
		let itemsSummary = '';
		if (rawItems) {
			try {
				const parsed = JSON.parse(rawItems);
				if (Array.isArray(parsed)) {
					itemsSummary = parsed
						.map(
							(it) =>
								`${it.title || it.name || 'Item'} (${it.size || it.variant || 'default'}) x${it.qty || it.quantity || 1}`
						)
						.join(', ');
				}
			} catch {
				itemsSummary = rawItems.slice(0, 240);
			}
		}

		const shippingAddress = [address, city, pinCode].filter(Boolean).join(', ');
		const notes = [
			shippingAddress ? `Address: ${shippingAddress}` : '',
			itemsSummary ? `Items: ${itemsSummary}` : '',
			'WhatsApp 9008527266 video link pending'
		]
			.filter(Boolean)
			.join(' | ');

		if (!customerName) {
			return fail(400, { message: 'Full name is required.' });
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
					${locals.user.id ?? null},
					${customerName},
					${customerEmail || null},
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

			return {
				success: true,
				order: rows[0]
			};
		} catch (err) {
			console.error('[checkout action]', err);
			return fail(500, {
				message: err instanceof Error ? err.message : 'Failed to save order.'
			});
		}
	}
};