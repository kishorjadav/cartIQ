import { error } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

const MEMORY_WHATSAPP = '919008527266';

/**
 * @param {Record<string, any>} row
 * @param {string[]} [images]
 */
function toMemoryProduct(row, images) {
	const price = Number(row.price_inr) || 0;
	const gallery = Array.from(
		new Set([row.image_url, ...(images || [])].filter(Boolean))
	);

	return {
		id: row.id,
		slug: row.slug,
		name: row.name,
		title: row.name,
		category: row.category,
		kicker: row.kicker,
		badge: row.badge,
		price_inr: price,
		priceINR: `₹${price.toLocaleString('en-IN')}`,
		spec: row.spec,
		summary: row.spec,
		image_url: row.image_url,
		alt: row.image_alt,
		images: gallery
	};
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, url }) {
	const sql = getSql();
	if (!sql) {
		throw error(500, 'Database connection unavailable');
	}

	const slug = String(params.slug || '').trim();
	const orderRef = String(url.searchParams.get('orderRef') || '').trim();

	if (!slug) {
		throw error(400, 'Missing product slug');
	}

	const [row] = await sql`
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
		WHERE slug = ${slug} AND is_active = TRUE
		LIMIT 1
	`;

	if (!row) {
		throw error(404, 'Memory product not found');
	}

	/** @type {string[]} */
	let secondaryImages = [];
	try {
		const mediaRows = await sql`
			SELECT url, media_type
			FROM memory_media
			WHERE product_id = ${row.id}
			ORDER BY sort_order ASC, created_at ASC
		`;
		secondaryImages = mediaRows
			.filter((m) => m && m.url && m.media_type !== 'video')
			.map((m) => String(m.url));
	} catch {
		secondaryImages = [];
	}

	const relatedRows = await sql`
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
		WHERE is_active = TRUE AND id <> ${row.id}
		ORDER BY
			CASE WHEN category = ${row.category} THEN 0 ELSE 1 END,
			sort_order ASC,
			id ASC
		LIMIT 8
	`;

	return {
		region: 'IN',
		currency: 'INR',
		whatsappNumber: MEMORY_WHATSAPP,
		orderRef,
		product: toMemoryProduct(row, secondaryImages),
		related: relatedRows.map((item) => toMemoryProduct(item))
	};
}