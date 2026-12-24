import { fail } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

const ALLOWED_THEMES = new Set(['light', 'dark']);
const ALLOWED_BOTTLE_TYPES = new Set(['tube', 'dropper', 'jar', 'spray', 'oil', 'pump']);
const ALLOWED_ASSET_KINDS = new Set(['jasmine', 'dew', 'cloud', 'rose', 'night']);

function parseTags(raw) {
	if (Array.isArray(raw)) {
		return raw.map((t) => String(t).trim()).filter(Boolean);
	}
	if (typeof raw === 'string') {
		try {
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed)) {
				return parsed.map((t) => String(t).trim()).filter(Boolean);
			}
		} catch {
			// Comma-separated fallback
		}
		return raw
			.split(',')
			.map((t) => t.trim())
			.filter(Boolean);
	}
	return [];
}

function parseCallout(rawTitle, rawSub, rawJson) {
	if (rawJson && typeof rawJson === 'string') {
		try {
			const parsed = JSON.parse(rawJson);
			if (parsed && typeof parsed === 'object') {
				return {
					title: String(parsed.title ?? rawTitle ?? '').trim() || 'SMALL BATCH',
					sub: String(parsed.sub ?? rawSub ?? '').trim() || 'Edition'
				};
			}
		} catch {
			// Fallback to explicit fields
		}
	}
	return {
		title: String(rawTitle ?? '').trim() || 'SMALL BATCH',
		sub: String(rawSub ?? '').trim() || 'Edition'
	};
}

function sanitizeAffiliateUrl(raw) {
	const value = String(raw ?? '').trim();
	if (!value) return '';
	try {
		const parsed = new URL(value);
		if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
			return parsed.toString();
		}
	} catch {
		// Reject malformed or unsafe schemes
	}
	return '';
}

function slugifyId(input) {
	return String(input || '')
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9-]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

function extractSlidePayload(formData) {
	const rawId = String(formData.get('id') ?? '').trim();
	const word = String(formData.get('word') ?? '').trim().toUpperCase();
	const title = String(formData.get('title') ?? '').trim();
	const id = slugifyId(rawId || word || title);

	const desc = String(formData.get('desc') ?? '').trim();
	const meta = String(formData.get('meta') ?? '').trim();
	const rating = String(formData.get('rating') ?? '4.9').trim();
	const reviews = String(formData.get('reviews') ?? '0').trim();
	const price = String(formData.get('price') ?? '$0.00').trim();
	const size = String(formData.get('size') ?? '50 ml').trim();
	const batch = String(formData.get('batch') ?? 'N°01').trim();
	const tagline = String(formData.get('tagline') ?? '').trim();
	const remaining = String(formData.get('remaining') ?? '40').trim();

	const themeInput = String(formData.get('theme') ?? 'light').trim().toLowerCase();
	const theme = ALLOWED_THEMES.has(themeInput) ? themeInput : 'light';

	const bgLight = String(formData.get('bgLight') ?? '#F4D5B8').trim();
	const bg = String(formData.get('bg') ?? '#E7C19E').trim();
	const bgDeep = String(formData.get('bgDeep') ?? '#D4A57D').trim();
	const accent = String(formData.get('accent') ?? '#C49A76').trim();
	const dotColor = String(formData.get('dotColor') ?? '#F7E7B4').trim();

	const bottleTypeInput = String(formData.get('bottleType') ?? 'pump').trim().toLowerCase();
	const bottleType = ALLOWED_BOTTLE_TYPES.has(bottleTypeInput) ? bottleTypeInput : 'pump';
	const bottleColor = String(formData.get('bottleColor') ?? '#EFEAE2').trim();

	const assetKindInput = String(formData.get('assetKind') ?? 'cloud').trim().toLowerCase();
	const assetKind = ALLOWED_ASSET_KINDS.has(assetKindInput) ? assetKindInput : 'cloud';

	const image = String(
		formData.get('image') ??
			'/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png'
	).trim();

	const amazonAffiliateLink = sanitizeAffiliateUrl(formData.get('amazonAffiliateLink'));

	const tags = parseTags(formData.get('tags'));
	const callout = parseCallout(
		formData.get('calloutTitle'),
		formData.get('calloutSub'),
		formData.get('callout')
	);

	const sortOrderRaw = Number(formData.get('sortOrder') ?? 0);
	const sortOrder = Number.isFinite(sortOrderRaw) ? Math.trunc(sortOrderRaw) : 0;
	const isActive = formData.get('isActive') === 'on' || formData.get('isActive') === 'true';

	return {
		id,
		word,
		title,
		desc,
		meta,
		rating,
		reviews,
		tags,
		price,
		size,
		batch,
		tagline,
		remaining,
		theme,
		bgLight,
		bg,
		bgDeep,
		accent,
		bottleType,
		bottleColor,
		assetKind,
		image,
		amazonAffiliateLink,
		callout,
		dotColor,
		sortOrder,
		isActive
	};
}

export async function load({ url }) {
	const search = (url.searchParams.get('q') ?? '').trim();
	const themeFilter = (url.searchParams.get('theme') ?? 'all').trim().toLowerCase();
	const pageParam = Number(url.searchParams.get('page') ?? '1');
	const pageSizeParam = Number(url.searchParams.get('limit') ?? '8');

	const pageSize = [5, 8, 12, 20].includes(pageSizeParam) ? pageSizeParam : 8;
	const currentPage = Number.isFinite(pageParam) && pageParam >= 1 ? Math.trunc(pageParam) : 1;

	const sql = getSql();
	if (!sql) {
		return {
			slides: [],
			pagination: {
				page: 1,
				pageSize,
				total: 0,
				totalPages: 1
			},
			filters: { q: search, theme: themeFilter },
			dbConnected: false
		};
	}

	try {
		const likePattern = `%${search}%`;
		const validTheme = ALLOWED_THEMES.has(themeFilter) ? themeFilter : null;

		const countRows = await sql`
			SELECT COUNT(*)::int AS total
			FROM carousel_slides
			WHERE (${search} = '' OR (
				id ILIKE ${likePattern}
				OR word ILIKE ${likePattern}
				OR title ILIKE ${likePattern}
				OR COALESCE(meta, '') ILIKE ${likePattern}
				OR COALESCE(batch, '') ILIKE ${likePattern}
				OR COALESCE(amazon_affiliate_link, '') ILIKE ${likePattern}
			))
			AND (${validTheme}::text IS NULL OR theme = ${validTheme})
		`;

		const total = countRows[0]?.total ?? 0;
		const totalPages = Math.max(1, Math.ceil(total / pageSize));
		const safePage = Math.min(currentPage, totalPages);
		const offset = (safePage - 1) * pageSize;

		const rows = await sql`
			SELECT
				id,
				word,
				title,
				description AS "desc",
				meta,
				rating,
				reviews,
				tags,
				price,
				size,
				batch,
				tagline,
				remaining,
				theme,
				bg_light AS "bgLight",
				bg,
				bg_deep AS "bgDeep",
				accent,
				bottle_type AS "bottleType",
				bottle_color AS "bottleColor",
				asset_kind AS "assetKind",
				image,
				amazon_affiliate_link AS "amazonAffiliateLink",
				callout,
				dot_color AS "dotColor",
				sort_order AS "sortOrder",
				is_active AS "isActive"
			FROM carousel_slides
			WHERE (${search} = '' OR (
				id ILIKE ${likePattern}
				OR word ILIKE ${likePattern}
				OR title ILIKE ${likePattern}
				OR COALESCE(meta, '') ILIKE ${likePattern}
				OR COALESCE(batch, '') ILIKE ${likePattern}
				OR COALESCE(amazon_affiliate_link, '') ILIKE ${likePattern}
			))
			AND (${validTheme}::text IS NULL OR theme = ${validTheme})
			ORDER BY sort_order ASC, title ASC
			LIMIT ${pageSize}
			OFFSET ${offset}
		`;

		return {
			slides: rows ?? [],
			pagination: {
				page: safePage,
				pageSize,
				total,
				totalPages
			},
			filters: { q: search, theme: validTheme ?? 'all' },
			dbConnected: true
		};
	} catch (err) {
		console.error('Failed to load carousel slides:', err);
		return {
			slides: [],
			pagination: {
				page: 1,
				pageSize,
				total: 0,
				totalPages: 1
			},
			filters: { q: search, theme: themeFilter },
			dbConnected: false,
			error: 'Unable to fetch slides from database.'
		};
	}
}

export const actions = {
	create: async ({ request }) => {
		const formData = await request.formData();
		const slide = extractSlidePayload(formData);

		if (!slide.id || !slide.title || !slide.word) {
			return fail(400, { action: 'create', message: 'ID, display word, and title are required.' });
		}

		const sql = getSql();
		if (!sql) {
			return fail(500, { action: 'create', message: 'Database connection is unavailable.' });
		}

		try {
			await sql`
				INSERT INTO carousel_slides (
					id, word, title, description, meta, rating, reviews, tags,
					price, size, batch, tagline, remaining, theme,
					bg_light, bg, bg_deep, accent, bottle_type, bottle_color,
					asset_kind, image, amazon_affiliate_link, callout, dot_color, sort_order, is_active
				) VALUES (
					${slide.id},
					${slide.word},
					${slide.title},
					${slide.desc},
					${slide.meta},
					${slide.rating},
					${slide.reviews},
					${JSON.stringify(slide.tags)}::jsonb,
					${slide.price},
					${slide.size},
					${slide.batch},
					${slide.tagline},
					${slide.remaining},
					${slide.theme},
					${slide.bgLight},
					${slide.bg},
					${slide.bgDeep},
					${slide.accent},
					${slide.bottleType},
					${slide.bottleColor},
					${slide.assetKind},
					${slide.image},
					${slide.amazonAffiliateLink},
					${JSON.stringify(slide.callout)}::jsonb,
					${slide.dotColor},
					${slide.sortOrder},
					${slide.isActive}
				)
			`;
			return { action: 'create', success: true, message: `Created "${slide.title}".` };
		} catch (err) {
			console.error('Create slide failed:', err);
			const isDuplicate = String(err?.code ?? '') === '23505';
			return fail(isDuplicate ? 409 : 500, {
				action: 'create',
				message: isDuplicate
					? `A slide with id "${slide.id}" already exists.`
					: 'Could not create carousel slide.'
			});
		}
	},

	update: async ({ request }) => {
		const formData = await request.formData();
		const originalId = slugifyId(String(formData.get('originalId') ?? formData.get('id') ?? ''));
		const slide = extractSlidePayload(formData);

		if (!originalId || !slide.title || !slide.word) {
			return fail(400, { action: 'update', message: 'Slide ID, word, and title are required.' });
		}

		const sql = getSql();
		if (!sql) {
			return fail(500, { action: 'update', message: 'Database connection is unavailable.' });
		}

		try {
			const updated = await sql`
				UPDATE carousel_slides
				SET
					word = ${slide.word},
					title = ${slide.title},
					description = ${slide.desc},
					meta = ${slide.meta},
					rating = ${slide.rating},
					reviews = ${slide.reviews},
					tags = ${JSON.stringify(slide.tags)}::jsonb,
					price = ${slide.price},
					size = ${slide.size},
					batch = ${slide.batch},
					tagline = ${slide.tagline},
					remaining = ${slide.remaining},
					theme = ${slide.theme},
					bg_light = ${slide.bgLight},
					bg = ${slide.bg},
					bg_deep = ${slide.bgDeep},
					accent = ${slide.accent},
					bottle_type = ${slide.bottleType},
					bottle_color = ${slide.bottleColor},
					asset_kind = ${slide.assetKind},
					image = ${slide.image},
					amazon_affiliate_link = ${slide.amazonAffiliateLink},
					callout = ${JSON.stringify(slide.callout)}::jsonb,
					dot_color = ${slide.dotColor},
					sort_order = ${slide.sortOrder},
					is_active = ${slide.isActive}
				WHERE id = ${originalId}
				RETURNING id
			`;

			if (!updated.length) {
				return fail(404, { action: 'update', message: `Slide "${originalId}" was not found.` });
			}

			return { action: 'update', success: true, message: `Updated "${slide.title}".` };
		} catch (err) {
			console.error('Update slide failed:', err);
			return fail(500, { action: 'update', message: 'Could not update carousel slide.' });
		}
	},

	delete: async ({ request }) => {
		const formData = await request.formData();
		const id = slugifyId(String(formData.get('id') ?? ''));

		if (!id) {
			return fail(400, { action: 'delete', message: 'Missing slide ID.' });
		}

		const sql = getSql();
		if (!sql) {
			return fail(500, { action: 'delete', message: 'Database connection is unavailable.' });
		}

		try {
			const deleted = await sql`
				DELETE FROM carousel_slides
				WHERE id = ${id}
				RETURNING id, title
			`;

			if (!deleted.length) {
				return fail(404, { action: 'delete', message: `Slide "${id}" was not found.` });
			}

			return {
				action: 'delete',
				success: true,
				message: `Deleted "${deleted[0].title}".`
			};
		} catch (err) {
			console.error('Delete slide failed:', err);
			return fail(500, { action: 'delete', message: 'Could not delete carousel slide.' });
		}
	}
};