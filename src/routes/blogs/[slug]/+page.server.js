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
	if (val == null) return [];

	let items = [];

	if (Array.isArray(val)) {
		items = val;
	} else {
		let raw = String(val).trim();
		if (!raw) return [];

		for (let i = 0; i < 2; i++) {
			if (
				(raw.startsWith('"') && raw.endsWith('"')) ||
				(raw.startsWith("'") && raw.endsWith("'"))
			) {
				try {
					const unquoted = JSON.parse(raw);
					if (typeof unquoted === 'string') {
						raw = unquoted.trim();
						continue;
					}
				} catch {
					break;
				}
			}
			break;
		}

		if (raw.startsWith('[') && raw.endsWith(']')) {
			try {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) {
					items = parsed;
				}
			} catch {
				const inner = raw.slice(1, -1).trim();
				const quoted = [...inner.matchAll(/"((?:\\.|[^"])*)"/g)].map((m) => m[1]);
				items = quoted.length > 0 ? quoted : inner.split(/\r?\n+/);
			}
		} else if (raw.startsWith('{') && raw.endsWith('}')) {
			const inner = raw.slice(1, -1);
			const matches = [...inner.matchAll(/"((?:\\.|[^"])*)"|([^,]+)/g)];
			items = matches.map((m) =>
				m[1] != null ? m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : m[2]
			);
		} else {
			items = raw.split(/\r?\n+/);
		}
	}

	const cleaned = items
		.map((item) =>
			String(item ?? '')
				.replace(/\\"/g, '"')
				.replace(/\\\\/g, '\\')
				.replace(/^[\s[\]"'•\-*✓]+|[\s[\]"']+,?$/g, '')
				.trim()
		)
		.filter(Boolean);

	const merged = [];
	for (const entry of cleaned) {
		const isContinuation =
			merged.length > 0 &&
			!entry.includes(':') &&
			/^(and |or |but |for |to |with |in |on |of |control |reduce |prevent |help |support )/i.test(
				entry
			);

		if (isContinuation) {
			merged[merged.length - 1] = `${merged[merged.length - 1]} ${entry}`.replace(/\s+/g, ' ');
		} else {
			merged.push(entry);
		}
	}

	return merged;
}

function normalizeOffers(offersMap) {
	const map = offersMap && typeof offersMap === 'object' ? offersMap : {};
	return {
		IN: map.IN ?? null,
		US: map.US ?? null
	};
}

function hasValidOffer(offer) {
	if (!offer || typeof offer !== 'object') return false;
	const hasPrice = offer.price != null && offer.price !== '' && Number.isFinite(Number(offer.price));
	const hasUrl = Boolean(String(offer.amazon_url ?? '').trim());
	return hasPrice || hasUrl;
}

function isAvailableForRegion(row, offers, activeRegion) {
	const oppRegion = activeRegion === 'IN' ? 'US' : 'IN';
	const avail = String(row?.availability ?? '').trim().toUpperCase();

	if (avail === `${oppRegion}_ONLY` || avail === oppRegion) {
		return false;
	}
	if (avail === `${activeRegion}_ONLY` || avail === activeRegion) {
		return true;
	}

	const hasActiveOffer = hasValidOffer(offers?.[activeRegion]);
	const hasOppOffer = hasValidOffer(offers?.[oppRegion]);

	if (!hasActiveOffer && hasOppOffer) {
		return false;
	}

	return true;
}

export async function load({ params, cookies, url }) {
	const origin = url.origin;
	const paramRegion = (url.searchParams.get('region') || '').trim().toUpperCase();
	const cookieRegion = (cookies.get('cartiq_region') || '').trim().toUpperCase();
	const activeRegion =
		paramRegion === 'US' || paramRegion === 'IN'
			? paramRegion
			: cookieRegion === 'US'
				? 'US'
				: 'IN';

	const sql = getSql();
	if (!sql) {
		return { connected: false, product: null, related: [], origin, region: activeRegion };
	}

	const slugOrId = String(params.slug || '').trim();
	if (!slugOrId) {
		throw error(404, 'Product not found');
	}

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

	const productOffers = normalizeOffers(productRow.offers_map);
	const availableInRegion = isAvailableForRegion(productRow, productOffers, activeRegion);

	const relatedRows = await sql`
		SELECT
			p.id,
			p.slug,
			p.title,
			p.brand,
			p.summary,
			p.availability,
			p.image_url,
			p.gallery_urls,
			p.actives,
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
		LIMIT 24
	`;

	const galleryArr = parseList(productRow.gallery_urls);
	const images = Array.from(new Set([productRow.image_url, ...galleryArr].filter(Boolean)));

	const product = {
		...productRow,
		summary: productRow.summary ?? '',
		description: productRow.description ?? '',
		benefits: parseBenefits(productRow.benefits),
		availability: productRow.availability ?? 'BOTH',
		availableInRegion,
		gallery_urls: galleryArr,
		images,
		skin_types: parseList(productRow.skin_types),
		concerns: parseList(productRow.concerns),
		actives: parseList(productRow.actives),
		offers: productOffers
	};

	const related = relatedRows
		.map((row) => {
			const relGallery = parseList(row.gallery_urls);
			const relImages = Array.from(new Set([row.image_url, ...relGallery].filter(Boolean)));
			const offers = normalizeOffers(row.offers_map);
			return {
				...row,
				actives: parseList(row.actives),
				gallery_urls: relGallery,
				images: relImages,
				offers
			};
		})
		.filter((item) => isAvailableForRegion(item, item.offers, activeRegion))
		.slice(0, 8);

	return { connected: true, product, related, origin, region: activeRegion };
}