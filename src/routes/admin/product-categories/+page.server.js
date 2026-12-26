import { fail } from '@sveltejs/kit';
import { getSql } from '$lib/server/db';
import { isUuid, slugify, toNullableNumber } from '$lib/server/catalog-utils';

export async function load() {
	const sql = getSql();
	if (!sql) {
		return { categories: [], dbError: 'DATABASE_URL is not configured.' };
	}

	const categories = await sql`
		SELECT
			c.id,
			c.parent_id,
			p.name AS parent_name,
			c.name,
			c.slug,
			c.description,
			c.default_hsn_code,
			c.default_tax_rate,
			c.sort_order,
			c.is_active,
			c.created_at,
			c.updated_at,
			(
				SELECT COUNT(*)::int
				FROM "tho-category" child
				WHERE child.parent_id = c.id
			) AS subcat_count,
			(
				SELECT COUNT(*)::int
				FROM "tho-category-products" prod
				WHERE prod.category_id = c.id OR prod.subcategory_id = c.id
			) AS product_count
		FROM "tho-category" c
		LEFT JOIN "tho-category" p ON p.id = c.parent_id
		ORDER BY c.sort_order ASC, c.name ASC
	`;

	return { categories, dbError: null };
}

export const actions = {
	save: async ({ request }) => {
		const sql = getSql();
		if (!sql) return fail(500, { error: 'DATABASE_URL is not configured.' });

		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const name = String(fd.get('name') || '').trim();
		const slug = slugify(fd.get('slug') || name);
		const parentRaw = String(fd.get('parent_id') || '').trim();
		const parentId = isUuid(parentRaw) ? parentRaw : null;
		const description = String(fd.get('description') || '').trim() || null;
		const defaultHsnCode = String(fd.get('default_hsn_code') || '').trim() || null;
		const defaultTaxRate = toNullableNumber(fd.get('default_tax_rate')) ?? 0;
		const sortOrder = Number.parseInt(String(fd.get('sort_order') || '0'), 10) || 0;
		const isActive = fd.get('is_active') === 'on' || fd.get('is_active') === 'true';

		if (!name || !slug) {
			return fail(400, { error: 'Category name is required.' });
		}
		if (id && parentId === id) {
			return fail(400, { error: 'A category cannot be its own parent.' });
		}

		try {
			if (id && isUuid(id)) {
				// Prevent moving a parent into one of its own descendants
				const descendants = await sql`
					WITH RECURSIVE tree AS (
						SELECT id FROM "tho-category" WHERE parent_id = ${id}::uuid
						UNION ALL
						SELECT c.id FROM "tho-category" c INNER JOIN tree t ON c.parent_id = t.id
					)
					SELECT id FROM tree
				`;
				if (parentId && descendants.some((d) => d.id === parentId)) {
					return fail(400, { error: 'Cannot move a category under its own descendant.' });
				}

				await sql`
					UPDATE "tho-category"
					SET
						parent_id = ${parentId},
						name = ${name},
						slug = ${slug},
						description = ${description},
						default_hsn_code = ${defaultHsnCode},
						default_tax_rate = ${defaultTaxRate},
						sort_order = ${sortOrder},
						is_active = ${isActive}
					WHERE id = ${id}::uuid
				`;
			} else {
				await sql`
					INSERT INTO "tho-category" (
						parent_id, name, slug, description,
						default_hsn_code, default_tax_rate, sort_order, is_active
					) VALUES (
						${parentId}, ${name}, ${slug}, ${description},
						${defaultHsnCode}, ${defaultTaxRate}, ${sortOrder}, ${isActive}
					)
				`;
			}
			return { ok: true };
		} catch (err) {
			const msg = err?.code === '23505' ? 'Slug already exists.' : 'Failed to save category.';
			return fail(400, { error: msg });
		}
	},

	delete: async ({ request }) => {
		const sql = getSql();
		if (!sql) return fail(500, { error: 'DATABASE_URL is not configured.' });

		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		if (!isUuid(id)) return fail(400, { error: 'Invalid category ID.' });

		await sql`DELETE FROM "tho-category" WHERE id = ${id}::uuid`;
		return { ok: true };
	}
};