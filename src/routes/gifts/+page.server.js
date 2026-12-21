import { getSql } from '$lib/server/db.js';

/**
 * @param {number | string} priceInr
 */
function normalizeMemoryOffers(priceInr) {
	const price = Number(priceInr) || 0;
	return {
		IN: {
			country_code: 'IN',
			currency: 'INR',
			price,
			amazon_url: null,
			asin: null
		},
		US: null
	};
}

/**
 * @param {Record<string, any>} row
 */
function toProductDTO(row) {
	const price = Number(row.price_inr) || 0;
	return {
		id: row.id,
		slug: row.slug,
		title: row.name,
		name: row.name,
		brand: 'The Order Loft',
		kicker: row.kicker,
		badge: row.badge,
		category: row.category,
		summary: row.spec,
		spec: row.spec,
		image_url: row.image_url,
		src: row.image_url,
		alt: row.image_alt,
		priceINR: `₹${price.toLocaleString('en-IN')}`,
		offers: normalizeMemoryOffers(price)
	};
}

/** @type {import('./$types').PageServerLoad} */
export async function load() {
	const sql = getSql();
	if (!sql) {
		return { products: [], whatsappNumber: '919008527266' };
	}

	const rows = await sql`
		SELECT
			id,
			slug,
			name,
			category,
			kicker,
			badge,
			price_inr,
			spec,
			image_url,
			image_alt
		FROM memory_products
		WHERE is_active = TRUE
		ORDER BY sort_order ASC, id ASC
	`;

	return {
		products: rows.map(toProductDTO),
		whatsappNumber: '919008527266'
	};
}