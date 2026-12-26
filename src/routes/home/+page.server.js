import { getSql } from '$lib/server/db';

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

function normalizeRef(val) {
	return String(val ?? '').trim().replace(/^\/+/, '').toLowerCase();
}

function resolveCategoryRootId(ref, categories) {
	if (!ref || ref === 'all') return null;
	const target = normalizeRef(ref);
	const match = categories.find(
		(c) =>
			String(c.id).toLowerCase() === target ||
			normalizeRef(c.slug) === target ||
			String(c.name ?? '').trim().toLowerCase() === target
	);
	return match ? String(match.id) : String(ref);
}

function collectDescendantIds(rootId, categories) {
	const ids = new Set([String(rootId)]);
	const queue = [String(rootId)];

	while (queue.length > 0) {
		const current = queue.shift();
		for (const cat of categories) {
			const parentId = cat.parent_id != null ? String(cat.parent_id) : null;
			const catId = String(cat.id);
			if (parentId === current && !ids.has(catId)) {
				ids.add(catId);
				queue.push(catId);
			}
		}
	}

	return ids;
}

export async function load({ url }) {
	const q = (url.searchParams.get('q') || '').trim().toLowerCase();
	const category = url.searchParams.get('category') || 'all';
	const region = (url.searchParams.get('region') || 'IN').toUpperCase();
	const feature = url.searchParams.get('feature') || 'all';

	let products = [];
	let categories = [];
	let dbError = null;

	try {
		const sql = getSql();

		categories = await sql`
			SELECT id, name, slug, parent_id, image_url, sort_order, is_active
			FROM "tho-category"
			WHERE COALESCE(is_active, true) = true
			ORDER BY sort_order ASC NULLS LAST, name ASC NULLS LAST
		`;

		const rows = await sql`
			SELECT
				p.*,
				c.name AS category_name,
				sc.name AS subcategory_name
			FROM "tho-category-products" p
			LEFT JOIN "tho-category" c ON c.id = p.category_id
			LEFT JOIN "tho-category" sc ON sc.id = p.subcategory_id
			WHERE COALESCE(p.status, 'active') = 'active'
			ORDER BY p.updated_at DESC NULLS LAST, p.created_at DESC NULLS LAST
		`;

		const ids = rows.map((r) => r.id);
		const variants = ids.length
			? await sql`
					SELECT *
					FROM "tho-category-product-variants"
					WHERE product_id = ANY(${ids})
						AND COALESCE(is_active, true) = true
					ORDER BY sort_order ASC NULLS LAST, created_at ASC NULLS LAST
				`
			: [];

		const variantMap = new Map();
		for (const v of variants) {
			const arr = variantMap.get(v.product_id) || [];
			arr.push({
				...v,
				options: parseJsonSafe(v.options, {}),
				prices: parseJsonSafe(v.prices, {}),
				gallery: parseJsonSafe(v.gallery, [])
			});
			variantMap.set(v.product_id, arr);
		}

		const normalized = rows.map((p) => {
			const gallery = parseJsonSafe(p.gallery, []);
			const prices = parseJsonSafe(p.prices, {});
			const regions = parseJsonSafe(p.regions, ['IN', 'US']);
			const benefits = parseJsonSafe(p.benefits, []);
			const prodVariants = variantMap.get(p.id) || [];
			const image =
				p.thumbnail_url ||
				(Array.isArray(gallery) && gallery[0]?.url) ||
				prodVariants[0]?.image_url ||
				'';

			return {
				...p,
				gallery: Array.isArray(gallery) ? gallery : [],
				prices: prices && typeof prices === 'object' ? prices : {},
				regions: Array.isArray(regions) ? regions : ['IN', 'US'],
				benefits: Array.isArray(benefits) ? benefits : [],
				variants: prodVariants,
				image
			};
		});

		const rootCategoryId = resolveCategoryRootId(category, categories);
		const allowedCategoryIds = rootCategoryId
			? collectDescendantIds(rootCategoryId, categories)
			: null;

		products = normalized.filter((p) => {
			if (allowedCategoryIds) {
				const catMatch = p.category_id != null && allowedCategoryIds.has(String(p.category_id));
				const subMatch =
					p.subcategory_id != null && allowedCategoryIds.has(String(p.subcategory_id));
				if (!catMatch && !subMatch) return false;
			}

			if (region && Array.isArray(p.regions) && p.regions.length && !p.regions.includes(region)) {
				return false;
			}
			if (feature === 'custom' && !p.is_customizable) return false;
			if (feature === 'video' && !p.linked_video_enabled) return false;
			if (feature === 'variants' && p.variants.length === 0) return false;

			if (!q) return true;
			const text = [
				p.title,
				p.summary,
				p.description,
				p.sku,
				p.category_name,
				p.subcategory_name
			]
				.filter(Boolean)
				.join(' ')
				.toLowerCase();
			return text.includes(q);
		});
	} catch (err) {
		dbError = err?.message || 'Database query failed';
	}

	return {
		products,
		categories,
		filters: { q: url.searchParams.get('q') || '', category, region, feature },
		dbError
	};
}