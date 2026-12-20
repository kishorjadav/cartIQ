import { fail, redirect } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

const ADMIN_COOKIE = 'cartiq_admin';

function slugify(val) {
	return String(val || '')
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

function isAdminAuthorized(locals, cookies) {
	return Boolean(locals?.isAdmin || cookies.get(ADMIN_COOKIE));
}

export async function load({ cookies, locals }) {
	if (!isAdminAuthorized(locals, cookies)) {
		throw redirect(303, '/admin/login');
	}

	const sql = getSql();
	if (!sql) {
		return { connected: false, categories: [] };
	}

	const categories = await sql`
		SELECT
			c.id,
			c.name,
			c.slug,
			c.parent_id,
			p.name AS parent_name,
			COUNT(DISTINCT child.id)::int AS subcat_count,
			COUNT(DISTINCT pr.id)::int AS product_count
		FROM categories c
		LEFT JOIN categories p ON p.id = c.parent_id
		LEFT JOIN categories child ON child.parent_id = c.id
		LEFT JOIN products pr ON pr.category_id = c.id
		GROUP BY c.id, c.name, c.slug, c.parent_id, p.name
		ORDER BY c.name ASC, c.id ASC
	`;

	return { connected: true, categories };
}

export const actions = {
	create: async ({ request, cookies, locals }) => {
		if (!isAdminAuthorized(locals, cookies)) {
			return fail(401, { error: 'Unauthorized' });
		}

		const sql = getSql();
		if (!sql) {
			return fail(500, { error: 'Database not connected' });
		}

		const fd = await request.formData();
		const name = String(fd.get('name') || '').trim();
		const rawParent = String(fd.get('parent_id') || '').trim();
		const parentId = rawParent ? Number(rawParent) : null;
		const slug = slugify(fd.get('slug') || (parentId ? `${parentId}-${name}` : name));

		if (!name) {
			return fail(400, { error: 'Category name is required.' });
		}

		if (parentId !== null) {
			const [parentRow] = await sql`SELECT id FROM categories WHERE id = ${parentId} LIMIT 1`;
			if (!parentRow) {
				return fail(400, { error: 'Selected parent category does not exist.' });
			}
		}

		try {
			await sql`
				INSERT INTO categories (name, slug, parent_id)
				VALUES (${name}, ${slug}, ${parentId})
			`;
			return { success: true };
		} catch (err) {
			if (String(err?.code) === '23505') {
				return fail(400, { error: 'A category with that slug already exists.' });
			}
			console.error('Failed to create category:', err);
			return fail(500, { error: 'Could not create category.' });
		}
	},

	delete: async ({ request, cookies, locals }) => {
		if (!isAdminAuthorized(locals, cookies)) {
			return fail(401, { error: 'Unauthorized' });
		}

		const sql = getSql();
		if (!sql) {
			return fail(500, { error: 'Database not connected' });
		}

		const fd = await request.formData();
		const id = Number(fd.get('id'));
		if (!id) {
			return fail(400, { error: 'Invalid category ID.' });
		}

		const [counts] = await sql`
			SELECT
				(SELECT COUNT(*)::int FROM categories WHERE parent_id = ${id}) AS child_count,
				(SELECT COUNT(*)::int FROM products WHERE category_id = ${id}) AS product_count
		`;

		if ((counts?.child_count ?? 0) > 0 || (counts?.product_count ?? 0) > 0) {
			return fail(400, {
				error: 'Move or delete sub-categories and products under this category first.'
			});
		}

		await sql`DELETE FROM categories WHERE id = ${id}`;
		return { success: true };
	}
};