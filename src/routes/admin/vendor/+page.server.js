import { fail } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

function cleanOptional(val) {
	const s = String(val ?? '').trim();
	return s.length > 0 ? s : null;
}

export async function load() {
	const sql = getSql();

	const [vendors, products] = await Promise.all([
		sql`
			SELECT
				v.id,
				v.name,
				v.mobile,
				v.address,
				v.website,
				v.created_at,
				v.updated_at,
				COUNT(p.id)::int AS product_count,
				COALESCE(
					ARRAY_REMOVE(ARRAY_AGG(p.title ORDER BY p.title ASC), NULL),
					ARRAY[]::text[]
				) AS product_titles,
				(
					SELECT p2.id
					FROM "tho-category-products" p2
					WHERE p2.vendor_id = v.id
					ORDER BY p2.title ASC
					LIMIT 1
				) AS product_id
			FROM vendors v
			LEFT JOIN "tho-category-products" p ON p.vendor_id = v.id
			GROUP BY v.id
			ORDER BY v.created_at DESC
		`,
		sql`
			SELECT id, title, status, vendor_id
			FROM "tho-category-products"
			ORDER BY title ASC
		`
	]);

	return { vendors, products };
}

async function syncProductVendor(sql, vendorId, productId) {
	await sql`
		UPDATE "tho-category-products"
		SET vendor_id = NULL
		WHERE vendor_id = ${vendorId}::uuid
	`;

	if (productId) {
		await sql`
			UPDATE "tho-category-products"
			SET vendor_id = ${vendorId}::uuid
			WHERE id = ${productId}::uuid
		`;
	}
}

export const actions = {
	create: async ({ request }) => {
		const fd = await request.formData();
		const name = String(fd.get('name') ?? '').trim();
		const mobile = cleanOptional(fd.get('mobile'));
		const address = cleanOptional(fd.get('address'));
		const website = cleanOptional(fd.get('website'));
		const productId = cleanOptional(fd.get('product_id'));

		if (name.length < 2) {
			return fail(400, { action: 'create', message: 'Vendor name is required (min 2 characters).' });
		}

		try {
			const sql = getSql();
			const created = await sql`
				INSERT INTO vendors (name, mobile, address, website)
				VALUES (${name}, ${mobile}, ${address}, ${website})
				RETURNING id
			`;
			const vendorId = created[0].id;
			await syncProductVendor(sql, vendorId, productId);

			return { ok: true, action: 'create', message: 'Vendor added.' };
		} catch (err) {
			console.error('[admin/vendor create]', err);
			return fail(500, { action: 'create', message: 'Unable to add vendor right now.' });
		}
	},

	update: async ({ request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '').trim();
		const name = String(fd.get('name') ?? '').trim();
		const mobile = cleanOptional(fd.get('mobile'));
		const address = cleanOptional(fd.get('address'));
		const website = cleanOptional(fd.get('website'));
		const productId = cleanOptional(fd.get('product_id'));

		if (!id) {
			return fail(400, { action: 'update', message: 'Missing vendor ID.' });
		}
		if (name.length < 2) {
			return fail(400, { action: 'update', message: 'Vendor name is required (min 2 characters).' });
		}

		try {
			const sql = getSql();
			const updated = await sql`
				UPDATE vendors
				SET
					name = ${name},
					mobile = ${mobile},
					address = ${address},
					website = ${website},
					updated_at = NOW()
				WHERE id = ${id}::uuid
				RETURNING id
			`;
			if (!updated?.[0]) {
				return fail(404, { action: 'update', message: 'Vendor not found.' });
			}

			await syncProductVendor(sql, id, productId);

			return { ok: true, action: 'update', message: 'Vendor updated.' };
		} catch (err) {
			console.error('[admin/vendor update]', err);
			return fail(500, { action: 'update', message: 'Unable to update vendor right now.' });
		}
	},

	delete: async ({ request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '').trim();

		if (!id) {
			return fail(400, { action: 'delete', message: 'Missing vendor ID.' });
		}

		try {
			const sql = getSql();
			await sql`DELETE FROM vendors WHERE id = ${id}::uuid`;
			return { ok: true, action: 'delete', message: 'Vendor deleted.' };
		} catch (err) {
			console.error('[admin/vendor delete]', err);
			return fail(500, { action: 'delete', message: 'Unable to delete vendor right now.' });
		}
	}
};