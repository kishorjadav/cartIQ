import { fail } from '@sveltejs/kit';
import { getSql } from '$lib/server/db';

function slugify(input) {
	return String(input || '')
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

function parseJsonSafe(raw, fallback) {
	if (raw === null || raw === undefined) return fallback;
	const str = String(raw).trim();
	if (!str) return fallback;
	try {
		return JSON.parse(str);
	} catch {
		return fallback;
	}
}

function parseLines(raw) {
	return String(raw || '')
		.split('\n')
		.map((s) => s.trim())
		.filter(Boolean);
}

function toNumberOrNull(raw) {
	if (raw === null || raw === undefined) return null;
	const str = String(raw).trim();
	if (!str) return null;
	const num = Number(str);
	return Number.isFinite(num) ? num : null;
}

function parseBool(raw, fallback = false) {
	if (raw === null || raw === undefined) return fallback;
	const val = String(raw).toLowerCase().trim();
	if (['true', '1', 'on', 'yes'].includes(val)) return true;
	if (['false', '0', 'off', 'no'].includes(val)) return false;
	return fallback;
}

async function loadCatalog(sql) {
	const categories = await sql`
		SELECT id, name, slug, parent_id
		FROM "tho-category"
		ORDER BY name ASC
	`;

	const products = await sql`
		SELECT
			p.*,
			c.name AS category_name,
			sc.name AS subcategory_name
		FROM "tho-category-products" p
		LEFT JOIN "tho-category" c ON c.id = p.category_id
		LEFT JOIN "tho-category" sc ON sc.id = p.subcategory_id
		ORDER BY p.updated_at DESC NULLS LAST, p.created_at DESC NULLS LAST
	`;

	const variants = await sql`
		SELECT *
		FROM "tho-category-product-variants"
		ORDER BY sort_order ASC NULLS LAST, created_at ASC NULLS LAST
	`;

	const variantsByProduct = new Map();
	for (const v of variants) {
		const list = variantsByProduct.get(v.product_id) || [];
		list.push({
			...v,
			summary: v.summary || '',
			description: v.description || '',
			benefits: typeof v.benefits === 'string' ? parseJsonSafe(v.benefits, []) : (v.benefits || []),
			options: typeof v.options === 'string' ? parseJsonSafe(v.options, {}) : (v.options || {}),
			prices: typeof v.prices === 'string' ? parseJsonSafe(v.prices, {}) : (v.prices || {}),
			gallery: typeof v.gallery === 'string' ? parseJsonSafe(v.gallery, []) : (v.gallery || [])
		});
		variantsByProduct.set(v.product_id, list);
	}

	const hydratedProducts = products.map((p) => ({
		...p,
		regions: typeof p.regions === 'string' ? parseJsonSafe(p.regions, ['IN']) : (p.regions || ['IN']),
		prices: typeof p.prices === 'string' ? parseJsonSafe(p.prices, {}) : (p.prices || {}),
		benefits: typeof p.benefits === 'string' ? parseJsonSafe(p.benefits, []) : (p.benefits || []),
		gallery: typeof p.gallery === 'string' ? parseJsonSafe(p.gallery, []) : (p.gallery || []),
		custom_fields:
			typeof p.custom_fields === 'string' ? parseJsonSafe(p.custom_fields, []) : (p.custom_fields || []),
		linked_video_config:
			typeof p.linked_video_config === 'string'
				? parseJsonSafe(p.linked_video_config, {})
				: (p.linked_video_config || {}),
		variants: variantsByProduct.get(p.id) || []
	}));

	return { categories, products: hydratedProducts };
}

export async function load({ locals }) {
	try {
		const sql = getSql();
		const { categories, products } = await loadCatalog(sql);
		return {
			admin: locals.admin || null,
			categories,
			products,
			dbError: null
		};
	} catch (err) {
		return {
			admin: locals.admin || null,
			categories: [],
			products: [],
			dbError: err?.message || 'Failed to load products from Neon.'
		};
	}
}

export const actions = {
	saveProduct: async ({ request }) => {
		try {
			const sql = getSql();
			const fd = await request.formData();

			const id = String(fd.get('id') || '').trim();
			const existingRows = id
				? await sql`SELECT * FROM "tho-category-products" WHERE id = ${id} LIMIT 1`
				: [];
			const existing = existingRows[0] || null;

			const has = (key) => fd.has(key);
			const textOr = (key, fallback) => (has(key) ? String(fd.get(key) ?? '').trim() : fallback);

			const title = textOr('title', existing?.title || '');
			if (!title) {
				return fail(400, { error: 'Product title is required.' });
			}

			const slugInput = textOr('slug', existing?.slug || '');
			const slug = slugInput ? slugify(slugInput) : slugify(title) || `product-${Date.now()}`;
			const brand = textOr('brand', existing?.brand || 'Treasure Of Memories') || 'Treasure Of Memories';
			const status = textOr('status', existing?.status || 'draft') || 'draft';

			const categoryId = has('category_id')
				? String(fd.get('category_id') || '').trim() || null
				: existing?.category_id ?? null;

			const subcategoryId = has('subcategory_id')
				? String(fd.get('subcategory_id') || '').trim() || null
				: existing?.subcategory_id ?? null;

			const sku = textOr('sku', existing?.sku || '');
			const stockQty = has('stock_qty')
				? (toNumberOrNull(fd.get('stock_qty')) ?? 0)
				: (existing?.stock_qty ?? 0);

			const hsnCode = textOr('hsn_code', existing?.hsn_code || '');
			const taxRate = has('tax_rate')
				? (toNumberOrNull(fd.get('tax_rate')) ?? 0)
				: (existing?.tax_rate ?? 0);
			const taxInclusive = has('tax_inclusive')
				? parseBool(fd.get('tax_inclusive'), true)
				: (existing?.tax_inclusive ?? true);

			const weightGrams = has('weight_grams')
				? toNumberOrNull(fd.get('weight_grams'))
				: (existing?.weight_grams ?? null);
			const lengthCm = has('length_cm')
				? toNumberOrNull(fd.get('length_cm'))
				: (existing?.length_cm ?? null);
			const widthCm = has('width_cm')
				? toNumberOrNull(fd.get('width_cm'))
				: (existing?.width_cm ?? null);
			const heightCm = has('height_cm')
				? toNumberOrNull(fd.get('height_cm'))
				: (existing?.height_cm ?? null);

			const dispatchLabel = textOr('dispatch_label', existing?.dispatch_label || '');
			const deliveryLabel = textOr('delivery_label', existing?.delivery_label || '');

			const existingRegions = existing
				? (typeof existing.regions === 'string' ? parseJsonSafe(existing.regions, ['IN']) : existing.regions)
				: ['IN'];
			const existingPrices = existing
				? (typeof existing.prices === 'string' ? parseJsonSafe(existing.prices, {}) : existing.prices)
				: {};
			const existingGallery = existing
				? (typeof existing.gallery === 'string' ? parseJsonSafe(existing.gallery, []) : existing.gallery)
				: [];
			const existingBenefits = existing
				? (typeof existing.benefits === 'string' ? parseJsonSafe(existing.benefits, []) : existing.benefits)
				: [];
			const existingCustomFields = existing
				? (typeof existing.custom_fields === 'string'
						? parseJsonSafe(existing.custom_fields, [])
						: existing.custom_fields)
				: [];
			const existingVideoConfig = existing
				? (typeof existing.linked_video_config === 'string'
						? parseJsonSafe(existing.linked_video_config, {})
						: existing.linked_video_config)
				: {};

			const regions = has('regions_json')
				? parseJsonSafe(fd.get('regions_json'), existingRegions)
				: existingRegions;
			const prices = has('prices_json')
				? parseJsonSafe(fd.get('prices_json'), existingPrices)
				: existingPrices;

			const gallery = has('gallery_json')
				? parseJsonSafe(fd.get('gallery_json'), existingGallery)
				: existingGallery;

			const rawThumb = textOr('thumbnail_url', existing?.thumbnail_url || '');
			const thumbnailUrl = rawThumb || gallery?.[0]?.url || '';
			const thumbnailAlt = textOr('thumbnail_alt', existing?.thumbnail_alt || title) || title;

			const summary = textOr('summary', existing?.summary || '');
			const description = textOr('description', existing?.description || '');

			const benefits = has('benefits_text')
				? parseLines(fd.get('benefits_text'))
				: existingBenefits;

			const isCustomizable = has('is_customizable')
				? parseBool(fd.get('is_customizable'), false)
				: (existing?.is_customizable ?? false);
			const linkedVideoEnabled = has('linked_video_enabled')
				? parseBool(fd.get('linked_video_enabled'), false)
				: (existing?.linked_video_enabled ?? false);

			const customFields = has('custom_fields_json')
				? parseJsonSafe(fd.get('custom_fields_json'), existingCustomFields)
				: existingCustomFields;
			const linkedVideoConfig = has('linked_video_config_json')
				? parseJsonSafe(fd.get('linked_video_config_json'), existingVideoConfig)
				: existingVideoConfig;

			let savedId = id;

			if (existing) {
				await sql`
					UPDATE "tho-category-products"
					SET
						title = ${title},
						slug = ${slug},
						brand = ${brand},
						status = ${status},
						category_id = ${categoryId},
						subcategory_id = ${subcategoryId},
						sku = ${sku},
						stock_qty = ${stockQty},
						hsn_code = ${hsnCode},
						tax_rate = ${taxRate},
						tax_inclusive = ${taxInclusive},
						weight_grams = ${weightGrams},
						length_cm = ${lengthCm},
						width_cm = ${widthCm},
						height_cm = ${heightCm},
						dispatch_label = ${dispatchLabel},
						delivery_label = ${deliveryLabel},
						regions = ${JSON.stringify(regions)}::jsonb,
						prices = ${JSON.stringify(prices)}::jsonb,
						thumbnail_url = ${thumbnailUrl},
						thumbnail_alt = ${thumbnailAlt},
						gallery = ${JSON.stringify(gallery)}::jsonb,
						summary = ${summary},
						description = ${description},
						benefits = ${JSON.stringify(benefits)}::jsonb,
						is_customizable = ${isCustomizable},
						linked_video_enabled = ${linkedVideoEnabled},
						custom_fields = ${JSON.stringify(customFields)}::jsonb,
						linked_video_config = ${JSON.stringify(linkedVideoConfig)}::jsonb,
						updated_at = NOW()
					WHERE id = ${id}
				`;
			} else {
				const inserted = await sql`
					INSERT INTO "tho-category-products" (
						title, slug, brand, status, category_id, subcategory_id,
						sku, stock_qty, hsn_code, tax_rate, tax_inclusive,
						weight_grams, length_cm, width_cm, height_cm,
						dispatch_label, delivery_label,
						regions, prices, thumbnail_url, thumbnail_alt, gallery,
						summary, description, benefits,
						is_customizable, linked_video_enabled, custom_fields, linked_video_config
					) VALUES (
						${title}, ${slug}, ${brand}, ${status}, ${categoryId}, ${subcategoryId},
						${sku}, ${stockQty}, ${hsnCode}, ${taxRate}, ${taxInclusive},
						${weightGrams}, ${lengthCm}, ${widthCm}, ${heightCm},
						${dispatchLabel}, ${deliveryLabel},
						${JSON.stringify(regions)}::jsonb,
						${JSON.stringify(prices)}::jsonb,
						${thumbnailUrl}, ${thumbnailAlt},
						${JSON.stringify(gallery)}::jsonb,
						${summary}, ${description},
						${JSON.stringify(benefits)}::jsonb,
						${isCustomizable}, ${linkedVideoEnabled},
						${JSON.stringify(customFields)}::jsonb,
						${JSON.stringify(linkedVideoConfig)}::jsonb
					)
					RETURNING id
				`;
				savedId = inserted[0]?.id;
			}

			const { products } = await loadCatalog(sql);
			const savedProduct = products.find((p) => p.id === savedId) || null;

			return {
				success: true,
				savedProductId: savedId,
				product: savedProduct
			};
		} catch (err) {
			return fail(500, { error: err?.message || 'Failed to save product.' });
		}
	},

	saveVariant: async ({ request }) => {
		try {
			const sql = getSql();
			const fd = await request.formData();

			const id = String(fd.get('id') || '').trim();
			const productId = String(fd.get('product_id') || '').trim();
			const title = String(fd.get('title') || '').trim();
			const sku = String(fd.get('sku') || '').trim();

			if (!productId) return fail(400, { error: 'Save the product first before saving a variant.' });
			if (!title) return fail(400, { error: 'Variant label is required.' });
			if (!sku) return fail(400, { error: 'Variant SKU is required.' });

			const existingRows = id
				? await sql`SELECT * FROM "tho-category-product-variants" WHERE id = ${id} LIMIT 1`
				: [];
			const existing = existingRows[0] || null;

			const has = (key) => fd.has(key);
			const textOr = (key, fallback) => (has(key) ? String(fd.get(key) ?? '').trim() : fallback);

			const stockQty = toNumberOrNull(fd.get('stock_qty')) ?? existing?.stock_qty ?? 0;
			const sortOrder = toNumberOrNull(fd.get('sort_order')) ?? existing?.sort_order ?? 0;
			const isActive = parseBool(fd.get('is_active'), existing?.is_active ?? true);

			const summary = textOr('summary', existing?.summary || '');
			const description = textOr('description', existing?.description || '');
			const existingBenefits = existing
				? (typeof existing.benefits === 'string'
						? parseJsonSafe(existing.benefits, [])
						: (existing.benefits || []))
				: [];
			const benefits = has('benefits_text')
				? parseLines(fd.get('benefits_text'))
				: existingBenefits;

			const options = parseJsonSafe(fd.get('options_json'), existing?.options || {});
			const prices = parseJsonSafe(fd.get('prices_json'), existing?.prices || {});

			const secondaryUrls = parseLines(fd.get('secondary_images_text'));
			const gallery = secondaryUrls.map((url, sort) => ({ url, alt: title, sort }));

			const rawImage = String(fd.get('image_url') || '').trim();
			const imageUrl = rawImage || gallery[0]?.url || existing?.image_url || '';

			let savedVariantId = id;

			if (existing) {
				await sql`
					UPDATE "tho-category-product-variants"
					SET
						title = ${title},
						sku = ${sku},
						stock_qty = ${stockQty},
						sort_order = ${sortOrder},
						is_active = ${isActive},
						summary = ${summary},
						description = ${description},
						benefits = ${JSON.stringify(benefits)}::jsonb,
						options = ${JSON.stringify(options)}::jsonb,
						prices = ${JSON.stringify(prices)}::jsonb,
						image_url = ${imageUrl},
						image_alt = ${title},
						gallery = ${JSON.stringify(gallery)}::jsonb,
						updated_at = NOW()
					WHERE id = ${id}
				`;
			} else {
				const inserted = await sql`
					INSERT INTO "tho-category-product-variants" (
						product_id, title, sku, stock_qty, sort_order, is_active,
						summary, description, benefits,
						options, prices, image_url, image_alt, gallery
					) VALUES (
						${productId}, ${title}, ${sku}, ${stockQty}, ${sortOrder}, ${isActive},
						${summary}, ${description}, ${JSON.stringify(benefits)}::jsonb,
						${JSON.stringify(options)}::jsonb,
						${JSON.stringify(prices)}::jsonb,
						${imageUrl}, ${title},
						${JSON.stringify(gallery)}::jsonb
					)
					RETURNING id
				`;
				savedVariantId = inserted[0]?.id;
			}

			return { success: true, savedVariantId };
		} catch (err) {
			return fail(500, { error: err?.message || 'Failed to save variant.' });
		}
	},

	deleteVariant: async ({ request }) => {
		try {
			const sql = getSql();
			const fd = await request.formData();
			const id = String(fd.get('id') || '').trim();
			if (!id) return fail(400, { error: 'Missing variant id.' });

			await sql`DELETE FROM "tho-category-product-variants" WHERE id = ${id}`;
			return { success: true };
		} catch (err) {
			return fail(500, { error: err?.message || 'Failed to delete variant.' });
		}
	},

	archiveProduct: async ({ request }) => {
		try {
			const sql = getSql();
			const fd = await request.formData();
			const id = String(fd.get('id') || '').trim();
			if (!id) return fail(400, { error: 'Missing product id.' });

			await sql`
				UPDATE "tho-category-products"
				SET status = 'archived', updated_at = NOW()
				WHERE id = ${id}
			`;
			return { success: true };
		} catch (err) {
			return fail(500, { error: err?.message || 'Failed to archive product.' });
		}
	},

	deleteProduct: async ({ request }) => {
		try {
			const sql = getSql();
			const fd = await request.formData();
			const id = String(fd.get('id') || '').trim();
			if (!id) return fail(400, { error: 'Missing product id.' });

			await sql`DELETE FROM "tho-category-product-variants" WHERE product_id = ${id}`;
			await sql`DELETE FROM "tho-category-products" WHERE id = ${id}`;
			return { success: true };
		} catch (err) {
			return fail(500, { error: err?.message || 'Failed to delete product.' });
		}
	}
};