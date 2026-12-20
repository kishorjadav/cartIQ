import { getSql } from './db.js';
import { SEED_CATEGORIES, SEED_PRODUCTS } from '$lib/data/seed.js';

export async function loadCatalog() {
  const sql = getSql();
  if (!sql) {
    return {
      source: 'seed',
      categories: SEED_CATEGORIES,
      products: SEED_PRODUCTS
    };
  }

  try {
    const categories = await sql`
      SELECT id, slug, name, sort_order
      FROM categories
      ORDER BY sort_order ASC, name ASC
    `;
    const products = await sql`
      SELECT
        p.*,
        c.slug AS category_slug,
        c.name AS category_name,
        COALESCE(
          json_agg(
            json_build_object(
              'country_code', o.country_code,
              'currency', o.currency,
              'price', o.price,
              'amazon_url', o.amazon_url
            )
          ) FILTER (WHERE o.id IS NOT NULL),
          '[]'
        ) AS offers
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN product_offers o ON o.product_id = p.id
      WHERE p.is_published = TRUE
      GROUP BY p.id, c.slug, c.name
      ORDER BY p.created_at DESC
    `;

    if (products.length === 0) {
      return { source: 'seed', categories: SEED_CATEGORIES, products: SEED_PRODUCTS };
    }

    return { source: 'neon', categories, products };
  } catch (err) {
    console.warn('Neon query failed, falling back to seed catalog:', err?.message);
    return { source: 'seed', categories: SEED_CATEGORIES, products: SEED_PRODUCTS };
  }
}
