import { fail, redirect } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

function generateOrderNumber() {
	const rand = Math.floor(100000 + Math.random() * 900000);
	return `TOM-${rand}`;
}

function normalizeCustomFields(raw) {
	if (!raw) return {};
	if (Array.isArray(raw)) {
		return raw
			.map((entry, idx) => ({
				key: String(entry?.key ?? entry?.id ?? entry?.name ?? `field_${idx + 1}`).trim(),
				label: String(entry?.label ?? entry?.name ?? entry?.key ?? `Field ${idx + 1}`).trim(),
				value:
					typeof entry?.value === 'object' && entry?.value !== null
						? JSON.stringify(entry.value)
						: String(entry?.value ?? '').trim()
			}))
			.filter((e) => e.value !== '');
	}
	if (typeof raw === 'object') {
		const out = {};
		for (const [k, v] of Object.entries(raw)) {
			if (v == null) continue;
			const val = typeof v === 'object' ? JSON.stringify(v) : String(v).trim();
			if (val !== '') out[k] = val;
		}
		return out;
	}
	return {};
}

export async function load({ locals, url }) {
	if (!locals.user) {
		const next = encodeURIComponent(url.pathname + url.search);
		throw redirect(302, `/login?next=${next}`);
	}

	let user = locals.user;

	try {
		const sql = getSql();
		const [freshUser] = await sql`
			SELECT
				id,
				email,
				full_name,
				phone,
				address,
				landmark,
				city,
				state,
				pincode,
				whatsapp_opt_in
			FROM users
			WHERE id = ${locals.user.id}
			LIMIT 1
		`;
		if (freshUser) {
			user = { ...locals.user, ...freshUser };
		}
	} catch (err) {
		console.error('[checkout load user]', err);
	}

	return {
		user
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
		const state = String(formData.get('state') ?? '').trim();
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
		let parsedItems = [];
		if (rawItems) {
			try {
				const parsed = JSON.parse(rawItems);
				if (Array.isArray(parsed)) {
					parsedItems = parsed.map((it) => ({
						id: it?.product_id ?? it?.id ?? null,
						variant_id: it?.variant_id ?? null,
						slug: String(it?.slug ?? '').trim(),
						sku: String(it?.sku ?? it?.variant_sku ?? '').trim(),
						title: String(it?.title ?? it?.name ?? 'Item').trim(),
						color: String(it?.color ?? it?.variant_title ?? '').trim(),
						size: String(it?.size ?? '').trim(),
						variant: String(it?.variant ?? '').trim(),
						quantity: Math.max(Number(it?.qty ?? it?.quantity ?? 1) || 1, 1),
						image_url: String(it?.image_url ?? it?.preview ?? it?.image ?? '').trim(),
						customFields: normalizeCustomFields(
							it?.customFields ?? it?.custom_fields ?? it?.buyer_fields ?? null
						),
						orderRef: String(it?.orderRef ?? it?.order_ref ?? '').trim(),
						mediaNote: String(it?.mediaNote ?? it?.media_note ?? '').trim()
					}));
				}
			} catch {
				parsedItems = [];
			}
		}

		const shippingAddress = [address, city, state, pinCode].filter(Boolean).join(', ');
		const notes = JSON.stringify({
			address: shippingAddress,
			whatsapp: '9008527266 video link pending',
			items: parsedItems
		});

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