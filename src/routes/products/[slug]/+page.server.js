import { error } from '@sveltejs/kit';
import { getSql } from '$lib/server/db';
import {
	computeProductPricing,
	FALLBACK_PRODUCT_IMAGE,
	getProductHref
} from '$lib/catalog/productCard.js';

function parseJsonSafe(raw, fallback) {
	if (raw === null || raw === undefined) return fallback;
	if (typeof raw === 'object') return raw;
	const str = String(raw).trim();
	if (!str) return fallback;
	try {
		return JSON.parse(str);
	} catch {
		return fallback;
	}
}

function normalizeGallery(rawGallery, thumbnailUrl, variants) {
	const parsed = parseJsonSafe(rawGallery, []);
	const urls = [];

	if (Array.isArray(parsed)) {
		for (const item of parsed) {
			if (typeof item === 'string' && item.trim()) urls.push(item.trim());
			else if (item && typeof item === 'object' && item.url) urls.push(String(item.url).trim());
		}
	}

	if (thumbnailUrl) urls.unshift(String(thumbnailUrl).trim());

	for (const v of variants) {
		if (v.image_url) urls.push(String(v.image_url).trim());
		if (Array.isArray(v.gallery)) {
			for (const g of v.gallery) {
				const u = typeof g === 'string' ? g : g?.url;
				if (u) urls.push(String(u).trim());
			}
		}
	}

	const unique = [...new Set(urls.filter(Boolean))];
	return unique.length > 0 ? unique : [FALLBACK_PRODUCT_IMAGE];
}

export async function load({ params, url }) {
	const slugOrId = params.slug;
	const region = (url.searchParams.get('region') || 'IN').toUpperCase() === 'US' ? 'US' : 'IN';

	const sql = getSql();

	const rows = await sql`
		SELECT
			p.*,
			c.name AS category_name,
			c.slug AS category_slug,
			sc.name AS subcategory_name
		FROM "tho-category-products" p
		LEFT JOIN "tho-category" c ON c.id = p.category_id
		LEFT JOIN "tho-category" sc ON sc.id = p.subcategory_id
		WHERE COALESCE(p.status, 'active') = 'active'
			AND (p.slug = ${slugOrId} OR CAST(p.id AS TEXT) = ${slugOrId})
		LIMIT 1
	`;

	const row = rows[0];
	if (!row) {
		throw error(404, `Product not found: ${slugOrId}`);
	}

	const variantsRaw = await sql`
		SELECT *
		FROM "tho-category-product-variants"
		WHERE product_id = ${row.id}
			AND COALESCE(is_active, true) = true
		ORDER BY sort_order ASC NULLS LAST, created_at ASC NULLS LAST
	`;

	const variants = variantsRaw.map((v) => ({
		...v,
		options: parseJsonSafe(v.options, {}),
		prices: parseJsonSafe(v.prices, {}),
		gallery: parseJsonSafe(v.gallery, []),
		summary: String(v.summary ?? '').trim(),
		description: String(v.description ?? '').trim(),
		benefits: parseJsonSafe(v.benefits, [])
	}));

	const prices = parseJsonSafe(row.prices, {});
	const regions = parseJsonSafe(row.regions, ['IN', 'US']);
	const benefits = parseJsonSafe(row.benefits, []);
	const gallery = normalizeGallery(row.gallery, row.thumbnail_url, variants);

	const dispatchLabel = String(row.dispatch_label ?? '').trim() || '24–48h Dispatch';
	const deliveryLabel = String(row.delivery_label ?? '').trim() || '3–4 Working Days Delivery';

	const product = {
		...row,
		title: row.title ?? row.name ?? row.product_name ?? 'Untitled Product',
		dispatch_label: dispatchLabel,
		delivery_label: deliveryLabel,
		dispatchLabel,
		deliveryLabel,
		prices: prices && typeof prices === 'object' ? prices : {},
		regions: Array.isArray(regions) ? regions : ['IN', 'US'],
		benefits: Array.isArray(benefits) ? benefits : [],
		variants,
		gallery,
		href: getProductHref(row)
	};

	const pricing = computeProductPricing(product, region);

	const relatedRaw = row.category_id
		? await sql`
				SELECT
					p.id,
					p.slug,
					p.title,
					p.summary,
					p.dispatch_label,
					p.delivery_label,
					p.prices,
					p.thumbnail_url,
					p.gallery,
					p.category_id,
					c.name AS category_name
				FROM "tho-category-products" p
				LEFT JOIN "tho-category" c ON c.id = p.category_id
				WHERE COALESCE(p.status, 'active') = 'active'
					AND p.category_id = ${row.category_id}
					AND p.id <> ${row.id}
				ORDER BY p.updated_at DESC NULLS LAST
				LIMIT 4
			`
		: [];

	const relatedIds = relatedRaw.map((r) => r.id);
	const relatedVariantsRaw = relatedIds.length
		? await sql`
				SELECT *
				FROM "tho-category-product-variants"
				WHERE product_id = ANY(${relatedIds})
					AND COALESCE(is_active, true) = true
				ORDER BY sort_order ASC NULLS LAST, created_at ASC NULLS LAST
			`
		: [];

	const relatedVariantMap = new Map();
	for (const v of relatedVariantsRaw) {
		const arr = relatedVariantMap.get(v.product_id) || [];
		arr.push({
			...v,
			options: parseJsonSafe(v.options, {}),
			prices: parseJsonSafe(v.prices, {}),
			gallery: parseJsonSafe(v.gallery, []),
			summary: String(v.summary ?? '').trim(),
			description: String(v.description ?? '').trim(),
			benefits: parseJsonSafe(v.benefits, [])
		});
		relatedVariantMap.set(v.product_id, arr);
	}

	const related = relatedRaw.map((item) => {
		const itemVariants = relatedVariantMap.get(item.id) || [];
		const relGallery = normalizeGallery(item.gallery, item.thumbnail_url, itemVariants);
		const relPrices = parseJsonSafe(item.prices, {});
		const categoryName = item.category_name || row.category_name || 'Editorial';
		const normalized = {
			...item,
			title: item.title ?? item.name ?? item.product_name ?? 'Untitled Product',
			dispatch_label: String(item.dispatch_label ?? '').trim() || dispatchLabel,
			delivery_label: String(item.delivery_label ?? '').trim() || deliveryLabel,
			category_name: categoryName,
			subtitle: item.summary || categoryName,
			prices: relPrices,
			variants: itemVariants
		};
		return {
			...normalized,
			href: getProductHref(normalized),
			image: relGallery[0] || FALLBACK_PRODUCT_IMAGE,
			gallery: relGallery,
			pricing: computeProductPricing(normalized, region)
		};
	});

	return {
		region,
		product: {
			...product,
			pricing
		},
		related
	};
}