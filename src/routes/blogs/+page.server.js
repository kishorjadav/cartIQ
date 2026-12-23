import { getSql } from '$lib/server/db.js';

/**
 * @param {unknown} val
 * @returns {string[]}
 */
function parseList(val) {
	if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
	if (!val) return [];
	return String(val)
		.split(/[\n,]+/)
		.map((v) => v.trim())
		.filter(Boolean);
}

/**
 * @param {unknown} offersMap
 */
function normalizeOffers(offersMap) {
	const map = offersMap && typeof offersMap === 'object' ? offersMap : {};
	return {
		IN: /** @type {any} */ (map).IN ?? null,
		US: /** @type {any} */ (map).US ?? null
	};
}

/**
 * @param {any} offer
 */
function hasValidOffer(offer) {
	if (!offer || typeof offer !== 'object') return false;
	const hasPrice = offer.price != null && offer.price !== '' && Number.isFinite(Number(offer.price));
	const hasUrl = Boolean(String(offer.amazon_url ?? '').trim());
	return hasPrice || hasUrl;
}

/**
 * @param {Array<{ id: number | string, parent_id: number | string | null }>} categories
 * @param {number | string} rootId
 * @returns {number[]}
 */
function getDescendantCategoryIds(categories, rootId) {
	const rootNum = Number(rootId);
	if (!Number.isFinite(rootNum)) return [];

	const childrenByParent = new Map();
	for (const cat of categories) {
		const key = cat.parent_id == null ? null : Number(cat.parent_id);
		if (!childrenByParent.has(key)) childrenByParent.set(key, []);
		childrenByParent.get(key).push(Number(cat.id));
	}

	const ids = new Set([rootNum]);
	const queue = [rootNum];
	while (queue.length > 0) {
		const current = queue.shift();
		for (const childId of childrenByParent.get(current) ?? []) {
			if (!ids.has(childId)) {
				ids.add(childId);
				queue.push(childId);
			}
		}
	}
	return [...ids];
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ url, locals, cookies }) {
	const origin = url.origin;
	const cookieRegion = (cookies.get('cartiq_region') || '').trim().toUpperCase();
	const activeRegion = cookieRegion === 'US' ? 'US' : 'IN';
	const oppRegion = activeRegion === 'IN' ? 'US' : 'IN';

	const sql = getSql();
	if (!sql) {
		return {
			connected: false,
			origin,
			region: activeRegion,
			categories: [],
			products: [],
			isAdmin: Boolean(locals?.isAdmin),
			filters: { main: '', sub: '', q: '', sort: 'featured' }
		};
	}

	const mainParam = (url.searchParams.get('main') || '').trim();
	const subParam = (url.searchParams.get('sub') || '').trim();
	const qParam = (url.searchParams.get('q') || '').trim().toLowerCase();
	const sortParam = (url.searchParams.get('sort') || 'featured').trim();

	const [categoryRows, productRows] = await Promise.all([
		sql`
			SELECT
				c.id,
				c.name,
				c.slug,
				c.parent_id,
				parent.name AS parent_name,
				parent.slug AS parent_slug
			FROM categories c
			LEFT JOIN categories parent ON parent.id = c.parent_id
			ORDER BY parent.name NULLS FIRST, c.name ASC
		`,
		sql`
			SELECT
				p.id,
				p.slug,
				p.title,
				p.brand,
				p.summary,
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
			GROUP BY
				p.id,
				p.slug,
				p.title,
				p.brand,
				p.summary,
				p.availability,
				p.image_url,
				p.gallery_urls,
				p.skin_types,
				p.concerns,
				p.actives,
				p.category_id,
				c.name,
				c.slug,
				c.parent_id,
				parent.name,
				parent.slug
			ORDER BY p.id DESC
		`
	]);

	const catById = new Map(categoryRows.map((c) => [Number(c.id), c]));
	const catBySlug = new Map(
		categoryRows.map((c) => [String(c.slug || '').toLowerCase(), c])
	);

	const findCategory = (param) => {
		if (!param) return null;
		const lower = param.toLowerCase();
		return catBySlug.get(lower) || catById.get(Number(param)) || null;
	};

	const activeMain = findCategory(mainParam);
	const activeSub = findCategory(subParam);

	const allowedCategoryIds = activeSub
		? new Set(getDescendantCategoryIds(categoryRows, activeSub.id))
		: activeMain
			? new Set(getDescendantCategoryIds(categoryRows, activeMain.id))
			: null;

	const products = productRows
		.filter((row) => {
			const avail = String(row.availability ?? '').trim().toUpperCase();
			if (avail === `${oppRegion}_ONLY` || avail === oppRegion) {
				return false;
			}

			const offers = normalizeOffers(row.offers_map);
			const hasActiveOffer = hasValidOffer(offers[activeRegion]);
			const hasOppOffer = hasValidOffer(offers[oppRegion]);

			if (avail === `${activeRegion}_ONLY` || avail === activeRegion) {
				// explicitly allowed for active region
			} else if (!hasActiveOffer && hasOppOffer) {
				return false;
			}

			if (allowedCategoryIds && !allowedCategoryIds.has(Number(row.category_id))) {
				return false;
			}
			if (qParam) {
				const haystack = [
					row.title,
					row.brand,
					row.summary,
					row.category_name,
					row.parent_category_name,
					...parseList(row.concerns),
					...parseList(row.actives)
				]
					.filter(Boolean)
					.join(' ')
					.toLowerCase();
				if (!haystack.includes(qParam)) return false;
			}
			return true;
		})
		.map((row) => {
			const gallery_urls = parseList(row.gallery_urls);
			const images = Array.from(new Set([row.image_url, ...gallery_urls].filter(Boolean)));
			const image_url = row.image_url || images[0] || null;
			const skin_types = parseList(row.skin_types);
			const offers = normalizeOffers(row.offers_map);

			return {
				...row,
				image_url,
				gallery_urls,
				images,
				skin_types,
				skinTypes: skin_types,
				concerns: parseList(row.concerns),
				actives: parseList(row.actives),
				offers,
				price_in: offers.IN?.price ?? null,
				price_us: offers.US?.price ?? null,
				amazon_url_in: offers.IN?.amazon_url ?? null,
				amazon_url_us: offers.US?.amazon_url ?? null
			};
		});

	const activePriceKey = activeRegion === 'US' ? 'price_us' : 'price_in';
	if (sortParam === 'alpha-asc') {
		products.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
	} else if (sortParam === 'alpha-desc') {
		products.sort((a, b) => String(b.title || '').localeCompare(String(a.title || '')));
	} else if (sortParam === 'price-asc') {
		products.sort(
			(a, b) =>
				(Number.isFinite(Number(a[activePriceKey])) ? Number(a[activePriceKey]) : Number.POSITIVE_INFINITY) -
				(Number.isFinite(Number(b[activePriceKey])) ? Number(b[activePriceKey]) : Number.POSITIVE_INFINITY)
		);
	} else if (sortParam === 'price-desc') {
		products.sort(
			(a, b) =>
				(Number.isFinite(Number(b[activePriceKey])) ? Number(b[activePriceKey]) : Number.NEGATIVE_INFINITY) -
				(Number.isFinite(Number(a[activePriceKey])) ? Number(a[activePriceKey]) : Number.NEGATIVE_INFINITY)
		);
	}

	return {
		connected: true,
		origin,
		region: activeRegion,
		categories: categoryRows,
		products,
		isAdmin: Boolean(locals?.isAdmin),
		filters: {
			main: activeMain?.slug || mainParam,
			sub: activeSub?.slug || subParam,
			q: url.searchParams.get('q') || '',
			sort: sortParam
		}
	};
}