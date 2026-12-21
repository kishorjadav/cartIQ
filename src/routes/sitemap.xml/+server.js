import { loadCatalog } from '$lib/server/catalog.js';
import { getSql } from '$lib/server/db.js';

/** @param {string} value */
function escapeXml(value) {
	return String(value)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

/** @type {import('./$types').RequestHandler} */
export async function GET({ url }) {
	const origin = url.origin;

	/** @type {Array<{ loc: string, lastmod?: string | null, priority: string }>} */
	const entries = [
		{ loc: `${origin}/`, priority: '1.0' },
		{ loc: `${origin}/gifts`, priority: '0.9' }
	];

	try {
		const catalog = await loadCatalog();
		const products = Array.isArray(catalog?.products) ? catalog.products : [];
		for (const p of products) {
			if (!p?.slug) continue;
			entries.push({
				loc: `${origin}/products/${encodeURIComponent(String(p.slug))}`,
				priority: '0.7'
			});
		}
	} catch (err) {
		console.error('sitemap catalog load failed:', err);
	}

	try {
		const sql = getSql();
		const rows = await sql`
			SELECT slug, updated_at
			FROM memory_products
			WHERE is_active = true
			ORDER BY sort_order ASC NULLS LAST, id DESC
		`;
		for (const row of rows) {
			if (!row?.slug) continue;
			entries.push({
				loc: `${origin}/gifts/${encodeURIComponent(String(row.slug))}`,
				lastmod: row.updated_at ? new Date(row.updated_at).toISOString() : null,
				priority: '0.8'
			});
		}
	} catch (err) {
		console.error('sitemap memory_products load failed:', err);
	}

	const deduped = Array.from(new Map(entries.map((e) => [e.loc, e])).values());

	const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${deduped
	.map((entry) => {
		const lastmodTag = entry.lastmod ? `\n\t\t<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
		return `\t<url>\n\t\t<loc>${escapeXml(entry.loc)}</loc>${lastmodTag}\n\t\t<priority>${entry.priority}</priority>\n\t</url>`;
	})
	.join('\n')}
</urlset>`;

	return new Response(xml, {
		headers: {
			'Content-Type': 'application/xml; charset=utf-8',
			'Cache-Control': 'public, max-age=3600'
		}
	});
}