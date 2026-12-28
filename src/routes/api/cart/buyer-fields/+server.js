import { json } from '@sveltejs/kit';
import { getSql } from '$lib/server/db.js';

function normalizeFieldDefs(raw) {
	let list = raw;
	if (typeof list === 'string') {
		try {
			list = JSON.parse(list);
		} catch {
			return [];
		}
	}
	if (!Array.isArray(list)) return [];

	return list
		.map((entry, idx) => {
			if (!entry || typeof entry !== 'object') return null;
			const key = String(entry.key ?? entry.id ?? `field-${idx}`).trim();
			const label = String(entry.label ?? entry.name ?? entry.title ?? '').trim();
			const rawType = String(entry.type ?? entry.kind ?? 'text').trim().toLowerCase();
			const type =
				rawType === 'photo' || rawType === 'image'
					? 'image'
					: rawType === 'video'
						? 'video'
						: rawType === 'link' || rawType === 'url'
							? 'link'
							: rawType === 'note' || rawType === 'textarea'
								? 'note'
								: 'text';
			if (!label) return null;
			return {
				key,
				label,
				type,
				multiple: entry.multiple !== false
			};
		})
		.filter(Boolean);
}

function extractBuyerFieldsFromRow(row) {
	if (!row || typeof row !== 'object') return [];

	const directCandidates = [
		row.buyer_fields,
		row.buyerFields,
		row.buyer_field_defs,
		row.custom_fields
	];
	for (const candidate of directCandidates) {
		const defs = normalizeFieldDefs(candidate);
		if (defs.length > 0) return defs;
	}

	const containerKeys = ['data', 'payload', 'config', 'details', 'meta', 'metadata', 'product'];
	for (const col of containerKeys) {
		let val = row[col];
		if (typeof val === 'string') {
			try {
				val = JSON.parse(val);
			} catch {
				continue;
			}
		}
		if (val && typeof val === 'object') {
			const defs = normalizeFieldDefs(
				val.buyer_fields ?? val.buyerFields ?? val.fields ?? val.buyer_field_defs
			);
			if (defs.length > 0) return defs;
		}
	}

	return [];
}

export async function POST({ request }) {
	const body = await request.json().catch(() => ({}));
	const refs = Array.isArray(body?.refs)
		? [...new Set(body.refs.map((r) => String(r ?? '').trim()).filter(Boolean))]
		: [];

	if (refs.length === 0) {
		return json({ fieldsByRef: {} });
	}

	try {
		const sql = getSql();
		const rows = await sql`
			SELECT *
			FROM "tho-category-products"
			WHERE slug = ANY(${refs}) OR id::text = ANY(${refs})
		`;

		const fieldsByRef = {};
		for (const row of rows) {
			const defs = extractBuyerFieldsFromRow(row);
			const slug = row?.slug ? String(row.slug).trim() : '';
			const id = row?.id != null ? String(row.id).trim() : '';
			if (slug) fieldsByRef[slug] = defs;
			if (id) fieldsByRef[id] = defs;
		}

		return json({ fieldsByRef });
	} catch (err) {
		console.error('buyer-fields lookup failed:', err);
		return json({ fieldsByRef: {} });
	}
}