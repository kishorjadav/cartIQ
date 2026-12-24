import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

function parseJsonField(val, fallback) {
	if (val == null) return fallback;
	if (typeof val === 'object') return val;
	try {
		return JSON.parse(val);
	} catch {
		return fallback;
	}
}

export async function GET() {
	const sql = getSql();
	if (!sql) {
		return json({ slides: [], connected: false });
	}

	try {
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
				callout,
				dot_color AS "dotColor"
			FROM carousel_slides
			WHERE is_active = true
			ORDER BY sort_order ASC
		`;

		const slides = (rows || []).map((row) => ({
			...row,
			tags: Array.isArray(row.tags) ? row.tags : parseJsonField(row.tags, []),
			callout:
				row.callout && typeof row.callout === 'object'
					? row.callout
					: parseJsonField(row.callout, { title: '', sub: '' })
		}));

		return json({ slides, connected: true });
	} catch (err) {
		console.error('GET /api/carousel failed:', err);
		return json(
			{ slides: [], connected: false, error: 'Failed to load carousel slides' },
			{ status: 500 }
		);
	}
}