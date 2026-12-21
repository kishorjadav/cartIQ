import { fail } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

const VALID_AVAILABILITY = new Set(['BOTH', 'IN_ONLY', 'US_ONLY']);

function normalizeAvailability(raw, offers = null) {
	const val = String(raw || '').trim().toUpperCase();
	if (VALID_AVAILABILITY.has(val)) return val;

	const hasIN = offers?.IN?.price != null || Boolean(offers?.IN?.amazon_url);
	const hasUS = offers?.US?.price != null || Boolean(offers?.US?.amazon_url);
	if (hasIN && hasUS) return 'BOTH';
	if (hasUS) return 'US_ONLY';
	return 'IN_ONLY';
}

function slugify(text) {
	return String(text || '')
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

function parseList(raw) {
	if (Array.isArray(raw)) {
		return raw.map((s) => String(s || '').trim()).filter(Boolean);
	}
	return String(raw || '')
		.split(/[\n,]+/)
		.map((s) => s.trim())
		.filter(Boolean);
}

function parseUrls(raw) {
	if (Array.isArray(raw)) {
		return raw.map((s) => String(s || '').trim()).filter(Boolean);
	}
	return String(raw || '')
		.split(/[\n,]+/)
		.map((s) => s.trim())
		.filter(Boolean);
}

function parsePrice(raw) {
	if (raw == null || String(raw).trim() === '') return null;
	const n = Number(raw);
	return Number.isFinite(n) && n >= 0 ? n : null;
}

function normalizeOffers(offersMap) {
	const map = offersMap && typeof offersMap === 'object' ? offersMap : {};
	return {
		IN: map.IN ?? null,
		US: map.US ?? null
	};
}

async function queryProductsWithFallback(sql) {
	try {
		return await sql`
			SELECT
				p.id,
				p.slug,
				p.title,
				p.brand,
				p.summary,
				p.description,
				p.image_url,
				p.gallery_urls,
				p.skin_types,
				p.concerns,
				p.actives,
				p.benefits,
				p.availability,
				p.category_id,
				c.name AS category_name,
				parent.name AS parent_category_name,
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
			GROUP BY p.id, c.name, parent.name
			ORDER BY p.id DESC
		`;
	} catch (err) {
		if (err?.code !== '42703') throw err;

		const [dbInfo] = await sql`
			SELECT
				current_database() AS db,
				current_schema() AS schema,
				inet_server_addr()::text AS host_ip
		`;
		console.warn('[cartIQ] falling back to legacy products columns (42703)', {
			dbInfo,
			message: err?.message
		});

		return await sql`
			SELECT
				p.id,
				p.slug,
				p.title,
				p.brand,
				p.summary,
				p.image_url,
				p.gallery_urls,
				p.skin_types,
				p.concerns,
				p.actives,
				p.category_id,
				c.name AS category_name,
				parent.name AS parent_category_name,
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
			GROUP BY p.id, c.name, parent.name
			ORDER BY p.id DESC
		`;
	}
}

export async function load() {
	const sql = getSql();
	if (!sql) {
		return { categories: [], products: [] };
	}

	const categories = await sql`
		SELECT
			c.id,
			c.name,
			c.slug,
			c.parent_id,
			p.name AS parent_name
		FROM categories c
		LEFT JOIN categories p ON p.id = c.parent_id
		ORDER BY COALESCE(p.name, c.name), c.name
	`;

	const productRows = await queryProductsWithFallback(sql);

	const products = productRows.map((row) => {
		const galleryArr = parseUrls(row.gallery_urls);
		const skinArr = Array.isArray(row.skin_types) ? row.skin_types : parseList(row.skin_types);
		const concernArr = Array.isArray(row.concerns) ? row.concerns : parseList(row.concerns);
		const activeArr = Array.isArray(row.actives) ? row.actives : parseList(row.actives);
		const benefitsArr = Array.isArray(row.benefits) ? row.benefits : parseList(row.benefits);
		const offers = normalizeOffers(row.offers_map);
		const availability = normalizeAvailability(row.availability, offers);

		return {
			...row,
			description: row.description ?? null,
			benefits: benefitsArr,
			availability,
			gallery_urls: galleryArr,
			gallery_urls_text: galleryArr.join(', '),
			skin_types_text: skinArr.join(', '),
			concerns_text: concernArr.join(', '),
			actives_text: activeArr.join(', '),
			benefits_text: benefitsArr.join('\n'),
			offers
		};
	});

	return { categories, products };
}

async function syncOffers(sql, productId, availability, rawOffers) {
	const allowIN = availability === 'BOTH' || availability === 'IN_ONLY';
	const allowUS = availability === 'BOTH' || availability === 'US_ONLY';

	if (!allowIN) {
		await sql`DELETE FROM product_offers WHERE product_id = ${productId} AND country_code = 'IN'`;
	}
	if (!allowUS) {
		await sql`DELETE FROM product_offers WHERE product_id = ${productId} AND country_code = 'US'`;
	}

	const offers = [
		allowIN ? rawOffers.IN : null,
		allowUS ? rawOffers.US : null
	].filter(Boolean);

	for (const o of offers) {
		if (o.price !== null || o.amazon_url || o.asin) {
			await sql`
				INSERT INTO product_offers (product_id, country_code, currency, price, amazon_url, asin)
				VALUES (${productId}, ${o.country_code}, ${o.currency}, ${o.price}, ${o.amazon_url}, ${o.asin})
				ON CONFLICT (product_id, country_code)
				DO UPDATE SET
					currency = EXCLUDED.currency,
					price = EXCLUDED.price,
					amazon_url = EXCLUDED.amazon_url,
					asin = EXCLUDED.asin
			`;
		}
	}
}

export const actions = {
	create: async ({ request }) => {
		const sql = getSql();
		if (!sql) return fail(500, { error: 'Database connection is not configured.' });

		const fd = await request.formData();
		const title = String(fd.get('title') || '').trim();
		const brand = String(fd.get('brand') || '').trim() || null;
		const slug = slugify(String(fd.get('slug') || '').trim() || title) || `product-${Date.now()}`;
		const categoryIdRaw = String(fd.get('category_id') || '').trim();
		const category_id = categoryIdRaw ? Number(categoryIdRaw) : null;
		const image_url = String(fd.get('image_url') || '').trim() || null;
		const gallery_urls = parseUrls(fd.get('gallery_urls'));
		const resolvedImage = image_url || gallery_urls[0] || null;
		const summary = String(fd.get('summary') || '').trim() || null;
		const description = String(fd.get('description') || '').trim() || null;
		const skin_types = parseList(fd.get('skin_types'));
		const concerns = parseList(fd.get('concerns'));
		const actives = parseList(fd.get('actives'));
		const benefits = parseList(fd.get('benefits'));
		const availability = normalizeAvailability(fd.get('availability'));

		const in_price = parsePrice(fd.get('in_price'));
		const in_url = String(fd.get('in_url') || '').trim() || null;
		const in_asin = String(fd.get('in_asin') || '').trim() || null;

		const us_price = parsePrice(fd.get('us_price'));
		const us_url = String(fd.get('us_url') || '').trim() || null;
		const us_asin = String(fd.get('us_asin') || '').trim() || null;

		if (!title) return fail(400, { error: 'Product title is required.' });

		try {
			const [created] = await sql`
				INSERT INTO products (
					slug, title, brand, category_id, image_url, gallery_urls, summary, description,
					skin_types, concerns, actives, benefits, availability
				)
				VALUES (
					${slug}, ${title}, ${brand}, ${category_id}, ${resolvedImage}, ${gallery_urls},
					${summary}, ${description}, ${skin_types}, ${concerns}, ${actives}, ${benefits}, ${availability}
				)
				RETURNING id
			`;

			await syncOffers(sql, created.id, availability, {
				IN: { country_code: 'IN', currency: 'INR', price: in_price, amazon_url: in_url, asin: in_asin },
				US: { country_code: 'US', currency: 'USD', price: us_price, amazon_url: us_url, asin: us_asin }
			});

			return { success: true, createdId: created.id };
		} catch (err) {
			if (err?.code === '42703') {
				try {
					const [created] = await sql`
						INSERT INTO products (
							slug, title, brand, category_id, image_url, gallery_urls, summary,
							skin_types, concerns, actives, availability
						)
						VALUES (
							${slug}, ${title}, ${brand}, ${category_id}, ${resolvedImage}, ${gallery_urls},
							${summary}, ${skin_types}, ${concerns}, ${actives}, ${availability}
						)
						RETURNING id
					`;

					await syncOffers(sql, created.id, availability, {
						IN: { country_code: 'IN', currency: 'INR', price: in_price, amazon_url: in_url, asin: in_asin },
						US: { country_code: 'US', currency: 'USD', price: us_price, amazon_url: us_url, asin: us_asin }
					});

					return { success: true, createdId: created.id };
				} catch (fallbackErr) {
					const msg =
						fallbackErr?.code === '23505'
							? 'A product with that slug already exists.'
							: 'Could not create product in Neon Postgres.';
					return fail(400, { error: msg });
				}
			}

			const msg =
				err?.code === '23505'
					? 'A product with that slug already exists.'
					: 'Could not create product in Neon Postgres.';
			return fail(400, { error: msg });
		}
	},

	update: async ({ request }) => {
		const sql = getSql();
		if (!sql) return fail(500, { error: 'Database connection is not configured.' });

		const fd = await request.formData();
		const id = Number(fd.get('id'));
		if (!Number.isFinite(id) || id <= 0) return fail(400, { error: 'Invalid product ID.' });

		const title = String(fd.get('title') || '').trim();
		const brand = String(fd.get('brand') || '').trim() || null;
		const slug = slugify(String(fd.get('slug') || '').trim() || title) || `product-${id}`;
		const categoryIdRaw = String(fd.get('category_id') || '').trim();
		const category_id = categoryIdRaw ? Number(categoryIdRaw) : null;
		const image_url = String(fd.get('image_url') || '').trim() || null;
		const gallery_urls = parseUrls(fd.get('gallery_urls'));
		const resolvedImage = image_url || gallery_urls[0] || null;
		const summary = String(fd.get('summary') || '').trim() || null;
		const description = String(fd.get('description') || '').trim() || null;
		const skin_types = parseList(fd.get('skin_types'));
		const concerns = parseList(fd.get('concerns'));
		const actives = parseList(fd.get('actives'));
		const benefits = parseList(fd.get('benefits'));
		const availability = normalizeAvailability(fd.get('availability'));

		const in_price = parsePrice(fd.get('in_price'));
		const in_url = String(fd.get('in_url') || '').trim() || null;
		const in_asin = String(fd.get('in_asin') || '').trim() || null;

		const us_price = parsePrice(fd.get('us_price'));
		const us_url = String(fd.get('us_url') || '').trim() || null;
		const us_asin = String(fd.get('us_asin') || '').trim() || null;

		if (!title) return fail(400, { error: 'Product title is required.' });

		try {
			await sql`
				UPDATE products
				SET
					slug = ${slug},
					title = ${title},
					brand = ${brand},
					category_id = ${category_id},
					image_url = ${resolvedImage},
					gallery_urls = ${gallery_urls},
					summary = ${summary},
					description = ${description},
					skin_types = ${skin_types},
					concerns = ${concerns},
					actives = ${actives},
					benefits = ${benefits},
					availability = ${availability}
				WHERE id = ${id}
			`;

			await syncOffers(sql, id, availability, {
				IN: { country_code: 'IN', currency: 'INR', price: in_price, amazon_url: in_url, asin: in_asin },
				US: { country_code: 'US', currency: 'USD', price: us_price, amazon_url: us_url, asin: us_asin }
			});

			return { success: true };
		} catch (err) {
			if (err?.code === '42703') {
				try {
					await sql`
						UPDATE products
						SET
							slug = ${slug},
							title = ${title},
							brand = ${brand},
							category_id = ${category_id},
							image_url = ${resolvedImage},
							gallery_urls = ${gallery_urls},
							summary = ${summary},
							skin_types = ${skin_types},
							concerns = ${concerns},
							actives = ${actives},
							availability = ${availability}
						WHERE id = ${id}
					`;

					await syncOffers(sql, id, availability, {
						IN: { country_code: 'IN', currency: 'INR', price: in_price, amazon_url: in_url, asin: in_asin },
						US: { country_code: 'US', currency: 'USD', price: us_price, amazon_url: us_url, asin: us_asin }
					});

					return { success: true };
				} catch {
					return fail(400, { error: 'Could not update product.' });
				}
			}

			return fail(400, { error: 'Could not update product.' });
		}
	},

	delete: async ({ request }) => {
		const sql = getSql();
		if (!sql) return fail(500, { error: 'Database connection is not configured.' });

		const fd = await request.formData();
		const id = Number(fd.get('id'));
		if (!Number.isFinite(id) || id <= 0) return fail(400, { error: 'Invalid product ID.' });

		await sql`DELETE FROM product_offers WHERE product_id = ${id}`;
		await sql`DELETE FROM products WHERE id = ${id}`;

		return { success: true };
	}
};