import { fail } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

const ALLOWED_CATEGORIES = new Set(['frames', 'albums', 'brochures']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** @param {string} value */
function slugify(value) {
	return String(value || '')
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/** @param {unknown} raw */
function normalizeRecordId(raw) {
	const value = String(raw ?? '').trim();
	if (!value) return '';
	if (UUID_RE.test(value)) return value.toLowerCase();
	if (/^\d+$/.test(value) && Number(value) > 0) return value;
	return '';
}

/** @param {unknown} raw */
function parseUrlList(raw) {
	if (Array.isArray(raw)) {
		return Array.from(new Set(raw.map((s) => String(s || '').trim()).filter(Boolean)));
	}
	return Array.from(
		new Set(
			String(raw || '')
				.split(/[\n,]+/)
				.map((s) => s.trim())
				.filter(Boolean)
		)
	);
}

/** @param {string[]} urls */
function toPgTextArray(urls) {
	const escaped = urls.map((u) => `"${String(u).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
	return `{${escaped.join(',')}}`;
}

/** @type {import('./$types').PageServerLoad} */
export async function load() {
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
			sort_order,
			created_at,
			updated_at
		FROM memory_products
		ORDER BY sort_order ASC NULLS LAST, id DESC
	`;

	const memories = rows.map((row) => {
		const galleryUrls = Array.isArray(row.gallery_urls) ? row.gallery_urls : [];
		return {
			id: String(row.id),
			slug: row.slug,
			name: row.name,
			category: row.category,
			kicker: row.kicker || 'TREASURE OF MEMORIES',
			badge: row.badge || 'India (₹)',
			price_inr: Number(row.price_inr || 0),
			spec: row.spec || '',
			image_url: row.image_url || '',
			image_alt: row.image_alt || row.name || '',
			alt: row.image_alt || row.name || '',
			gallery_urls: galleryUrls,
			gallery_urls_text: galleryUrls.join(', '),
			is_active: Boolean(row.is_active),
			sort_order: Number(row.sort_order ?? 0)
		};
	});

	return {
		memories,
		whatsappNumber: '919008527266'
	};
}

/** @type {import('./$types').Actions} */
export const actions = {
	create: async ({ request }) => {
		const fd = await request.formData();
		const name = String(fd.get('name') || '').trim();
		const categoryRaw = String(fd.get('category') || 'frames').trim().toLowerCase();
		const category = ALLOWED_CATEGORIES.has(categoryRaw) ? categoryRaw : 'frames';
		const slug = slugify(String(fd.get('slug') || name));
		const kicker = String(fd.get('kicker') || 'TREASURE OF MEMORIES').trim();
		const badge = String(fd.get('badge') || 'India (₹)').trim();
		const priceInr = Number.parseInt(String(fd.get('price_inr') || '0'), 10);
		const spec = String(fd.get('spec') || '').trim();
		const imageUrl = String(fd.get('image_url') || '').trim();
		const imageAlt = String(fd.get('image_alt') || fd.get('alt') || name).trim() || name;
		const galleryUrls = parseUrlList(fd.get('gallery_urls'));
		const pgGallery = toPgTextArray(galleryUrls);
		const sortOrder = Number.parseInt(String(fd.get('sort_order') || '0'), 10) || 0;
		const isActive = fd.get('is_active') === 'on' || fd.get('is_active') === 'true';

		if (!name || !slug) {
			return fail(400, { error: 'Product name is required.' });
		}
		if (!Number.isFinite(priceInr) || priceInr <= 0) {
			return fail(400, { error: 'Enter a valid India price (₹).' });
		}

		const sql = getSql();
		try {
			await sql`
				INSERT INTO memory_products (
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
				)
				VALUES (
					${slug},
					${name},
					${category},
					${kicker},
					${badge},
					${priceInr},
					${spec},
					${imageUrl},
					${imageAlt},
					${pgGallery}::text[],
					${isActive},
					${sortOrder}
				)
			`;
			return { success: true };
		} catch (err) {
			console.error('memory_products create failed:', err);
			if (err?.code === '23505' || err?.message?.includes('unique')) {
				return fail(400, { error: 'A memory item with that slug already exists.' });
			}
			return fail(400, {
				error: `Could not create memory product: ${err?.message || 'unknown DB error'}`
			});
		}
	},

	update: async ({ request }) => {
		const fd = await request.formData();
		const id = normalizeRecordId(fd.get('id'));
		const name = String(fd.get('name') || '').trim();
		const categoryRaw = String(fd.get('category') || 'frames').trim().toLowerCase();
		const category = ALLOWED_CATEGORIES.has(categoryRaw) ? categoryRaw : 'frames';
		const slug = slugify(String(fd.get('slug') || name));
		const kicker = String(fd.get('kicker') || 'TREASURE OF MEMORIES').trim();
		const badge = String(fd.get('badge') || 'India (₹)').trim();
		const priceInr = Number.parseInt(String(fd.get('price_inr') || '0'), 10);
		const spec = String(fd.get('spec') || '').trim();
		const imageUrl = String(fd.get('image_url') || '').trim();
		const imageAlt = String(fd.get('image_alt') || fd.get('alt') || name).trim() || name;
		const galleryUrls = parseUrlList(fd.get('gallery_urls'));
		const pgGallery = toPgTextArray(galleryUrls);
		const sortOrder = Number.parseInt(String(fd.get('sort_order') || '0'), 10) || 0;
		const isActive = fd.get('is_active') === 'on' || fd.get('is_active') === 'true';

		if (!id) {
			return fail(400, { error: 'Invalid product ID.' });
		}
		if (!name || !slug) {
			return fail(400, { error: 'Product name and slug are required.' });
		}
		if (!Number.isFinite(priceInr) || priceInr <= 0) {
			return fail(400, { error: 'Enter a valid India price (₹).' });
		}

		const sql = getSql();
		try {
			const updated = await sql`
				UPDATE memory_products
				SET
					slug = ${slug},
					name = ${name},
					category = ${category},
					kicker = ${kicker},
					badge = ${badge},
					price_inr = ${priceInr},
					spec = ${spec},
					image_url = ${imageUrl},
					image_alt = ${imageAlt},
					gallery_urls = ${pgGallery}::text[],
					is_active = ${isActive},
					sort_order = ${sortOrder},
					updated_at = now()
				WHERE id = ${id}
				RETURNING id
			`;

			if (!updated?.length) {
				return fail(404, { error: 'Memory product not found.' });
			}

			return { success: true };
		} catch (err) {
			console.error('memory_products update failed:', err);
			if (err?.code === '23505' || err?.message?.includes('unique')) {
				return fail(400, { error: 'Slug conflict with another memory item.' });
			}
			return fail(400, {
				error: `Could not update memory product: ${err?.message || 'unknown DB error'}`
			});
		}
	},

	delete: async ({ request }) => {
		const fd = await request.formData();
		const id = normalizeRecordId(fd.get('id'));
		if (!id) {
			return fail(400, { error: 'Invalid product ID.' });
		}

		const sql = getSql();
		await sql`DELETE FROM memory_products WHERE id = ${id}`;
		return { success: true };
	}
};