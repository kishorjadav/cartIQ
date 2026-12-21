import { error } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

function parseList(val) {
	if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
	if (!val) return [];
	return String(val)
		.split(/[\n,]+/)
		.map((v) => v.trim())
		.filter(Boolean);
}

function parseBenefits(val) {
	if (Array.isArray(val)) {
		return val.map((v) => String(v ?? '').replace(/^[-•*]\s*/, '').trim()).filter(Boolean);
	}
	if (!val) return [];

	const raw = String(val).trim();
	if (raw.startsWith('[') && raw.endsWith(']')) {
		try {
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed)) {
				return parsed.map((v) => String(v ?? '').replace(/^[-•*]\s*/, '').trim()).filter(Boolean);
			}
		} catch {
			// fall through
		}
	}

	if (raw.startsWith('{') && raw.endsWith('}')) {
		const inner = raw.slice(1, -1);
		const matches = [...inner.matchAll(/"((?:\\.|[^"])*)"|([^,]+)/g)];
		return matches
			.map((m) =>
				(m[1] != null ? m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : m[2] ?? '')
					.replace(/^[-•*]\s*/, '')
					.trim()
			)
			.filter(Boolean);
	}

	return raw
		.split(/\r?\n+/)
		.map((v) => v.replace(/^[-•*]\s*/, '').trim())
		.filter(Boolean);
}

function normalizeOffers(offersMap) {
	const map = offersMap && typeof offersMap === 'object' ? offersMap : {};
	return {
		IN: map.IN ?? null,
		US: map.US ?? null
	};
}

export async function load({ params }) {
	const sql = getSql();
	if (!sql) {
		return { product: null, related: [] };
	}

	const slugOrId = String(params.slug || '').trim();
	const numericId = /^\d+$/.test(slugOrId) ? Number(slugOrId) : null;

	const [productRow] =
		numericId !== null
			? await sql`
					SELECT
						p.id,
						p.slug,
						p.title,
						p.brand,
						p.summary,
						p.description,
						p.benefits,
						p.availability,
						p.image_url,
						p.gallery_urls,
						p.skin_types,
						p.concerns,
						p.actives,
						p.category_id,
						c.name AS category_name,
						c.slug AS category_slug,
						c.parent_id AS parent_category_id,
						parent.name AS parent_category_name,
						parent.slug AS parent_category_slug,
						COALESCE(
							json_object_agg(
								po.country_code,
								json_build_object(
									'country_code', po.country_code,
									'currency', po.currency,
									'price', po.price,
									'amazon_url', po.amazon_url,
									'asin', po.asin
								)
							) FILTER (WHERE po.country_code IS NOT NULL),
							'{}'::json
						) AS offers_map
					FROM products p
					LEFT JOIN categories c ON c.id = p.category_id
					LEFT JOIN categories parent ON parent.id = c.parent_id
					LEFT JOIN product_offers po ON po.product_id = p.id
					WHERE p.id = ${numericId}
					GROUP BY p.id, c.name, c.slug, c.parent_id, parent.name, parent.slug
					LIMIT 1
				`
			: await sql`
					SELECT
						p.id,
						p.slug,
						p.title,
						p.brand,
						p.summary,
						p.description,
						p.benefits,
						p.availability,
						p.image_url,
						p.gallery_urls,
						p.skin_types,
						p.concerns,
						p.actives,
						p.category_id,
						c.name AS category_name,
						c.slug AS category_slug,
						c.parent_id AS parent_category_id,
						parent.name AS parent_category_name,
						parent.slug AS parent_category_slug,
						COALESCE(
							json_object_agg(
								po.country_code,
								json_build_object(
									'country_code', po.country_code,
									'currency', po.currency,
									'price', po.price,
									'amazon_url', po.amazon_url,
									'asin', po.asin
								)
							) FILTER (WHERE po.country_code IS NOT NULL),
							'{}'::json
						) AS offers_map
					FROM products p
					LEFT JOIN categories c ON c.id = p.category_id
					LEFT JOIN categories parent ON parent.id = c.parent_id
					LEFT JOIN product_offers po ON po.product_id = p.id
					WHERE p.slug = ${slugOrId}
					GROUP BY p.id, c.name, c.slug, c.parent_id, parent.name, parent.slug
					LIMIT 1
				`;

	if (!productRow) {
		throw error(404, 'Product not found');
	}

	const relatedRows = await sql`
		SELECT
			p.id,
			p.slug,
			p.title,
			p.brand,
			p.summary,
			p.availability,
			p.image_url,
			p.category_id,
			c.name AS category_name,
			c.slug AS category_slug,
			COALESCE(
				json_object_agg(
					po.country_code,
					json_build_object(
						'country_code', po.country_code,
						'currency', po.currency,
						'price', po.price,
						'amazon_url', po.amazon_url,
						'asin', po.asin
					)
				) FILTER (WHERE po.country_code IS NOT NULL),
				'{}'::json
			) AS offers_map
		FROM products p
		LEFT JOIN categories c ON c.id = p.category_id
		LEFT JOIN product_offers po ON po.product_id = p.id
		WHERE p.id <> ${productRow.id}
		GROUP BY p.id, c.name, c.slug
		ORDER BY
			CASE WHEN p.category_id = ${productRow.category_id} THEN 0 ELSE 1 END,
			p.id DESC
		LIMIT 8
	`;

	const galleryArr = parseList(productRow.gallery_urls);
	const images = Array.from(new Set([productRow.image_url, ...galleryArr].filter(Boolean)));

	const product = {
		...productRow,
		summary: productRow.summary ?? '',
		description: productRow.description ?? '',
		benefits: parseBenefits(productRow.benefits),
		availability: productRow.availability ?? 'BOTH',
		gallery_urls: galleryArr,
		images,
		skin_types: parseList(productRow.skin_types),
		concerns: parseList(productRow.concerns),
		actives: parseList(productRow.actives),
		offers: normalizeOffers(productRow.offers_map)
	};

	const related = relatedRows.map((row) => ({
		...row,
		offers: normalizeOffers(row.offers_map)
	}));

	return { product, related };
}