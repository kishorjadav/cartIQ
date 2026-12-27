import { error } from '@sveltejs/kit';
import { getSql } from '$lib/server/db';

function normalizeJsonArray(raw) {
	if (Array.isArray(raw)) return raw.map((v) => String(v).trim()).filter(Boolean);
	if (typeof raw === 'string' && raw.trim()) {
		try {
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
		} catch {
			// fallback below
		}
		return raw
			.replace(/^\{|\}$/g, '')
			.split(',')
			.map((v) => v.trim())
			.filter(Boolean);
	}
	return [];
}

function cleanSlug(raw, fallbackId) {
	const cleaned = String(raw ?? '')
		.trim()
		.replace(/^\/+/, '')
		.toLowerCase();
	return cleaned || String(fallbackId);
}

function parseJsonObject(raw) {
	if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
	if (typeof raw === 'string' && raw.trim()) {
		try {
			const parsed = JSON.parse(raw);
			if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
		} catch {
			return {};
		}
	}
	return {};
}

function extractPriceFromJson(
	pricesObj,
	preferredKeys = ['INR', 'inr', 'IN', 'in', 'USD', 'usd', 'US', 'us']
) {
	if (!pricesObj || typeof pricesObj !== 'object') return null;
	for (const k of preferredKeys) {
		const val = Number(pricesObj[k]);
		if (Number.isFinite(val) && val > 0) return val;
	}
	for (const val of Object.values(pricesObj)) {
		const num = Number(val);
		if (Number.isFinite(num) && num > 0) return num;
	}
	return null;
}

function extractColorsFromValue(val, out) {
	if (!val) return;
	if (Array.isArray(val)) {
		for (const item of val) extractColorsFromValue(item, out);
		return;
	}
	if (typeof val === 'object') {
		const candidate = val.name ?? val.label ?? val.value ?? val.color ?? val.shade;
		if (candidate) out.add(String(candidate).trim().toLowerCase());
		return;
	}
	for (const part of String(val).split(/[,/|]/)) {
		const clean = part.trim().toLowerCase();
		if (clean) out.add(clean);
	}
}

function extractColors(optionsRaw) {
	const colors = new Set();
	const obj = parseJsonObject(optionsRaw);
	const colorKeyPattern = /colou?r|finish|shade|tone|hue|tint|swatch|frame|border|wood|metal/;

	for (const [k, v] of Object.entries(obj)) {
		if (colorKeyPattern.test(String(k).toLowerCase())) {
			extractColorsFromValue(v, colors);
		}
	}
	return [...colors];
}

export async function load({ url }) {
	const sql = getSql();
	const activeCategory = cleanSlug(url.searchParams.get('category') ?? 'all', 'all');

	try {
		// 1. Recursive hierarchy from "tho-category" (text[] path_sort avoids integer/uuid mismatch)
		const rawCategories = await sql`
			WITH RECURSIVE cat_tree AS (
				SELECT
					c.id,
					c.parent_id,
					c.name,
					c.slug,
					c.description,
					c.default_hsn_code,
					c.default_tax_rate,
					c.sort_order,
					c.is_active,
					c.image_url,
					0 AS depth,
					c.id AS root_id,
					ARRAY[
						LPAD(COALESCE(c.sort_order, 999999)::text, 10, '0'),
						c.id::text
					]::text[] AS path_sort
				FROM "tho-category" c
				WHERE c.parent_id IS NULL
				  AND COALESCE(c.is_active, true) = true

				UNION ALL

				SELECT
					c.id,
					c.parent_id,
					c.name,
					c.slug,
					c.description,
					c.default_hsn_code,
					c.default_tax_rate,
					c.sort_order,
					c.is_active,
					c.image_url,
					ct.depth + 1 AS depth,
					ct.root_id,
					(
						ct.path_sort || ARRAY[
							LPAD(COALESCE(c.sort_order, 999999)::text, 10, '0'),
							c.id::text
						]::text[]
					)::text[] AS path_sort
				FROM "tho-category" c
				INNER JOIN cat_tree ct ON c.parent_id = ct.id
				WHERE COALESCE(c.is_active, true) = true
			)
			SELECT
				id,
				parent_id,
				name,
				slug,
				description,
				default_hsn_code,
				default_tax_rate,
				sort_order,
				is_active,
				image_url,
				depth,
				root_id
			FROM cat_tree
			ORDER BY depth ASC, path_sort ASC, name ASC
		`;

		// 2. Active products from "tho-category-products"
		const productRows = await sql`
			SELECT
				p.id,
				p.title,
				p.slug,
				p.brand,
				p.category_id,
				p.subcategory_id,
				p.status,
				p.summary,
				p.description,
				p.prices,
				p.compare_at_prices,
				p.thumbnail_url,
				p.thumbnail_alt,
				p.gallery,
				p.stock_qty,
				p.is_customizable,
				p.linked_video_enabled,
				p.created_at
			FROM "tho-category-products" p
			WHERE LOWER(COALESCE(p.status, 'active')) IN ('active', 'published', 'live')
			ORDER BY p.created_at DESC NULLS LAST, p.id DESC
		`;

		// 3. Active variants from "tho-category-product-variants"
		const variantRows = await sql`
			SELECT
				v.id,
				v.product_id,
				v.title,
				v.prices,
				v.compare_at_prices,
				v.options,
				v.stock_qty,
				v.image_url,
				v.is_active
			FROM "tho-category-product-variants" v
			WHERE COALESCE(v.is_active, true) = true
		`;

		const variantsByProductId = new Map();
		for (const v of variantRows ?? []) {
			const pid = String(v.product_id ?? '');
			if (!pid) continue;
			if (!variantsByProductId.has(pid)) variantsByProductId.set(pid, []);
			variantsByProductId.get(pid).push(v);
		}

		const categoryById = new Map(
			(rawCategories ?? []).map((c) => [
				String(c.id),
				{
					...c,
					id: String(c.id),
					parent_id: c.parent_id ? String(c.parent_id) : null,
					root_id: c.root_id ? String(c.root_id) : String(c.id),
					slug: cleanSlug(c.slug, c.id)
				}
			])
		);

		const directCountByCatId = new Map();
		const firstImageByCatId = new Map();

		const products = (productRows ?? []).map((row) => {
			const pid = String(row.id);
			const catId = row.category_id ? String(row.category_id) : null;
			const subCatId = row.subcategory_id ? String(row.subcategory_id) : null;
			const categoryIds = [...new Set([catId, subCatId].filter(Boolean))];

			const primaryCat =
				(subCatId && categoryById.get(subCatId)) ||
				(catId && categoryById.get(catId)) ||
				null;

			const galleryList = normalizeJsonArray(row.gallery);
			const imageUrl = row.thumbnail_url || galleryList[0] || null;

			for (const cid of categoryIds) {
				directCountByCatId.set(cid, (directCountByCatId.get(cid) ?? 0) + 1);
				if (imageUrl && !firstImageByCatId.has(cid)) {
					firstImageByCatId.set(cid, imageUrl);
				}
			}

			const prodVariants = variantsByProductId.get(pid) ?? [];
			const priceCandidates = [];

			const basePrices = parseJsonObject(row.prices);
			const basePrice = extractPriceFromJson(basePrices);
			if (basePrice != null) priceCandidates.push(basePrice);

			const colorSet = new Set();
			let variantStockSum = 0;

			for (const v of prodVariants) {
				const vPrices = parseJsonObject(v.prices);
				const vp = extractPriceFromJson(vPrices);
				if (vp != null) priceCandidates.push(vp);
				variantStockSum += Number(v.stock_qty ?? 0);
				for (const c of extractColors(v.options)) colorSet.add(c);
			}

			const minPrice = priceCandidates.length > 0 ? Math.min(...priceCandidates) : 0;
			const totalStock = Number(row.stock_qty ?? 0) + variantStockSum;
			const inStock = totalStock > 0 || prodVariants.length === 0;

			return {
				...row,
				id: pid,
				category_id: catId,
				subcategory_id: subCatId,
				category_ids: categoryIds,
				category_name: primaryCat?.name ?? null,
				category_slug: primaryCat?.slug ?? null,
				image_url: imageUrl,
				gallery_urls: galleryList,
				price: minPrice,
				prices: basePrices,
				stock_qty: totalStock,
				in_stock: inStock,
				colors: [...colorSet],
				href: row.slug ? `/products/${row.slug}` : `/products/${pid}`
			};
		});

		const categories = [...categoryById.values()].map((cat) => ({
			...cat,
			direct_count: directCountByCatId.get(cat.id) ?? 0,
			image_url: cat.image_url || firstImageByCatId.get(cat.id) || null
		}));

		// Roll up descendant counts & fallback thumbnails to parent/root categories
		const catMap = new Map(categories.map((c) => [c.id, c]));
		const childrenMap = new Map();
		for (const cat of categories) {
			const pid = cat.parent_id ?? null;
			if (!childrenMap.has(pid)) childrenMap.set(pid, []);
			childrenMap.get(pid).push(cat);
		}

		function rollup(catId) {
			const node = catMap.get(catId);
			if (!node) return { count: 0, image: null };
			let total = node.direct_count;
			let img = node.image_url;
			for (const child of childrenMap.get(catId) ?? []) {
				const sub = rollup(child.id);
				total += sub.count;
				if (!img && sub.image) img = sub.image;
			}
			node.total_count = total;
			if (!node.image_url && img) node.image_url = img;
			return { count: total, image: node.image_url };
		}

		for (const root of childrenMap.get(null) ?? []) {
			rollup(root.id);
		}

		return {
			categories: [...catMap.values()],
			products,
			activeCategory: activeCategory || 'all'
		};
	} catch (err) {
		console.error('Failed to load categories catalog:', err);
		throw error(500, 'Unable to load categories catalog');
	}
}