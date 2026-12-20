import { loadCatalog } from '$lib/server/catalog.js';

export async function GET({ url }) {
  const { products } = await loadCatalog();
  const origin = url.origin;

  const urls = [
    `${origin}/`,
    ...products.map((p) => `${origin}/products/${p.slug}`)
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((loc) => `\t<url><loc>${loc}</loc></url>`).join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' }
  });
}
