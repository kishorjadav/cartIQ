import { error } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

const WHATSAPP_NUMBER = '919008527266';

/** @param {number} amount */
function formatINR(amount) {
	return new Intl.NumberFormat('en-IN', {
		style: 'currency',
		currency: 'INR',
		maximumFractionDigits: 0
	}).format(Number(amount || 0));
}

/** @param {unknown} raw */
function normalizeGalleryUrls(raw) {
	if (Array.isArray(raw)) {
		return Array.from(
			new Set(raw.map((u) => String(u || '').trim()).filter(Boolean))
		);
	}
	if (typeof raw === 'string') {
		const trimmed = raw.trim();
		if (!trimmed) return [];
		if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
			return Array.from(
				new Set(
					trimmed
						.slice(1, -1)
						.split(',')
						.map((s) => s.replace(/^"+|"+$/g, '').trim())
						.filter(Boolean)
				)
			);
		}
		return Array.from(
			new Set(
				trimmed
					.split(/[\n,]+/)
					.map((s) => s.trim())
					.filter(Boolean)
			)
		);
	}
	return [];
}

/** @param {Record<string, any>} row */
function mapMemoryRow(row) {
	const priceNum = Number(row.price_inr || 0);
	const galleryUrls = normalizeGalleryUrls(row.gallery_urls);
	const imageUrl = String(row.image_url || '').trim();
	const imageAlt = String(row.image_alt || row.name || '').trim();

	return {
		id: String(row.id),
		slug: String(row.slug || ''),
		name: String(row.name || ''),
		category: String(row.category || 'frames'),
		kicker: String(row.kicker || 'Treasure Of Memories').trim(),
		badge: String(row.badge || 'India (₹)').trim(),
		price_inr: priceNum,
		priceINR: formatINR(priceNum),
		spec: String(row.spec || '').trim(),
		image_url: imageUrl,
		image_alt: imageAlt,
		alt: imageAlt,
		gallery_urls: galleryUrls,
		is_active: Boolean(row.is_active),
		sort_order: Number(row.sort_order ?? 0)
	};
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, url }) {
	const slug = String(params.slug || '').trim().toLowerCase();
	if (!slug) {
		throw error(404, 'Memory item not found.');
	}

	const sql = getSql();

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
			image_alt,
			gallery_urls,
			is_active,
			sort_order
		FROM memory_products
		WHERE slug = ${slug} AND is_active = true
		LIMIT 1
	`;

	if (!rows?.length) {
		throw error(404, 'Memory item not found.');
	}

	const product = mapMemoryRow(rows[0]);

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
			image_alt,
			gallery_urls,
			is_active,
			sort_order
		FROM memory_products
		WHERE is_active = true
			AND slug <> ${slug}
			AND category = ${product.category}
		ORDER BY sort_order ASC NULLS LAST, id DESC
		LIMIT 4
	`;

	let related = relatedRows.map(mapMemoryRow);

	if (related.length < 4) {
		const existingSlugs = new Set([slug, ...related.map((r) => r.slug)]);
		const extraRows = await sql`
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
				image_alt,
				gallery_urls,
				is_active,
				sort_order
			FROM memory_products
			WHERE is_active = true
				AND slug <> ${slug}
			ORDER BY sort_order ASC NULLS LAST, id DESC
			LIMIT 8
		`;

		for (const row of extraRows) {
			const mapped = mapMemoryRow(row);
			if (!existingSlugs.has(mapped.slug)) {
				related.push(mapped);
				existingSlugs.add(mapped.slug);
			}
			if (related.length >= 4) break;
		}
	}

	const orderRef = String(url.searchParams.get('orderRef') || '').trim();

	return {
		product,
		related,
		orderRef,
		whatsappNumber: WHATSAPP_NUMBER
	};
}