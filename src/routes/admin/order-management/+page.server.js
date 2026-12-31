import { getSql } from '$lib/server/db.js';

const DEFAULT_PAGE_SIZE = 10;

function isSafeImageUrl(val) {
	if (typeof val !== 'string') return false;
	const s = val.trim();
	return /^(https?:\/\/|\/)/.test(s);
}

function normalizeUrl(raw) {
	const val = String(raw || '').trim();
	if (!val) return '';
	return /^https?:\/\//i.test(val) ? val : `https://${val}`;
}

function extractFirstUrlFromMedia(primary, gallery) {
	if (typeof primary === 'string' && isSafeImageUrl(primary)) return primary.trim();

	const rawGallery = Array.isArray(gallery)
		? gallery
		: typeof gallery === 'string' && gallery.trim()
			? (() => {
					try {
						return JSON.parse(gallery);
					} catch {
						return gallery.split(/[\s,]+/);
					}
				})()
			: [];

	for (const entry of rawGallery) {
		if (typeof entry === 'string' && isSafeImageUrl(entry)) return entry.trim();
		if (entry && typeof entry === 'object') {
			const candidate = entry.url || entry.image_url || entry.thumbnail_url || entry.src || '';
			if (isSafeImageUrl(candidate)) return candidate.trim();
		}
	}
	return '';
}

function parsePipeNotesItems(notes) {
	if (!notes || typeof notes !== 'string') return [];
	const match = notes.match(/(?:^|\|)\s*Items:\s*([\s\S]+?)(?=\s*\|\s*|$)/i);
	if (!match?.[1]) return [];

	return match[1]
		.split(/\s*,\s*(?=(?:[^()]*\([^()]*\))*[^()]*$)/)
		.map((chunk) => chunk.trim())
		.filter(Boolean)
		.map((chunk) => {
			const qtyMatch = chunk.match(/\s+[x×](\d+)\s*$/i);
			const quantity = qtyMatch ? Number(qtyMatch[1]) || 1 : 1;
			const withoutQty = qtyMatch ? chunk.slice(0, qtyMatch.index).trim() : chunk;
			const sizeMatch = withoutQty.match(/\(([^)]+)\)\s*$/);
			const variant = sizeMatch ? sizeMatch[1].trim() : '';
			const title = (sizeMatch ? withoutQty.slice(0, sizeMatch.index) : withoutQty).trim();

			return {
				id: null,
				title: title || withoutQty,
				color: '',
				size: '',
				variant,
				sku: '',
				slug: '',
				quantity,
				image_url: '',
				customFields: null,
				orderRef: '',
				mediaNote: ''
			};
		});
}

function parsePipeNotesAddress(notes) {
	if (!notes || typeof notes !== 'string') return '';
	const match = notes.match(/(?:^|\|)\s*Address:\s*([\s\S]+?)(?=\s*\|\s*|$)/i);
	return match?.[1]?.trim() || '';
}

function formatShippingObj(shipping) {
	if (!shipping || typeof shipping !== 'object') return '';
	const line1 = String(
		shipping.address || shipping.addressLine1 || shipping.address_line1 || ''
	).trim();
	const city = String(shipping.city || '').trim();
	const state = String(shipping.state || '').trim();
	const pincode = String(shipping.pincode || shipping.pin_code || '').trim();
	const locality = [city, state].filter(Boolean).join(', ');
	const withPin = locality && pincode ? `${locality} - ${pincode}` : locality || pincode;
	return [line1, withPin].filter(Boolean).join(', ');
}

function parseOrderNotes(notes, fallbackItemsCount = 1) {
	const raw = typeof notes === 'string' ? notes.trim() : '';
	let parsedItems = [];
	let parsedItemVendors = null;
	let shippingAddress = '';
	let shipping = null;
	let customFields = null;
	let orderRef = '';
	let mediaNote = '';

	if (raw.startsWith('{') || raw.startsWith('[')) {
		try {
			const parsed = JSON.parse(raw);
			if (parsed && !Array.isArray(parsed) && typeof parsed === 'object') {
				if (parsed.shipping && typeof parsed.shipping === 'object') {
					shipping = parsed.shipping;
				}
				if (parsed.item_vendors && typeof parsed.item_vendors === 'object') {
					parsedItemVendors = parsed.item_vendors;
				}
				shippingAddress =
					String(parsed.address || parsed.shipping_address || '').trim() ||
					formatShippingObj(parsed.shipping);
				customFields = parsed.customFields ?? parsed.custom_fields ?? parsed.buyer_fields ?? null;
				orderRef = String(parsed.orderRef ?? parsed.order_ref ?? '').trim();
				mediaNote = String(parsed.mediaNote ?? parsed.media_note ?? '').trim();
			}

			const list = Array.isArray(parsed)
				? parsed
				: Array.isArray(parsed?.items)
					? parsed.items
					: [];

			for (const entry of list) {
				if (!entry || typeof entry !== 'object') continue;
				const img =
					entry.image_url || entry.thumbnail_url || entry.image || entry.thumbnail || '';
				parsedItems.push({
					id: entry.product_id ?? entry.id ?? null,
					title: String(entry.title || entry.name || entry.product_name || 'Ordered Product').trim(),
					color: String(entry.color || '').trim(),
					size: String(entry.size || '').trim(),
					variant: String(entry.variant || '').trim(),
					sku: String(entry.sku || '').trim(),
					slug: String(entry.slug || '').toLowerCase().trim(),
					quantity: Math.max(Number(entry.quantity ?? entry.qty ?? 1) || 1, 1),
					image_url: isSafeImageUrl(img) ? img.trim() : '',
					customFields: entry.customFields ?? entry.custom_fields ?? entry.buyer_fields ?? null,
					orderRef: String(entry.orderRef ?? entry.order_ref ?? '').trim(),
					mediaNote: String(entry.mediaNote ?? entry.media_note ?? '').trim()
				});
			}
		} catch {
			// Fallback to pipe format
		}
	}

	if (!shippingAddress) {
		shippingAddress = parsePipeNotesAddress(raw);
	}
	if (parsedItems.length === 0) {
		parsedItems = parsePipeNotesItems(raw);
	}

	return {
		items: parsedItems,
		itemVendors: parsedItemVendors,
		shippingAddress,
		shipping,
		customFields,
		orderRef,
		mediaNote,
		itemsCount:
			parsedItems.length > 0
				? parsedItems.reduce((s, it) => s + it.quantity, 0)
				: Math.max(Number(fallbackItemsCount) || 1, 1)
	};
}

function normalizeLabel(val) {
	return String(val || '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

function matchVendorForItems(items, vendors, vendorById) {
	if (!Array.isArray(items) || items.length === 0 || !Array.isArray(vendors) || vendors.length === 0) {
		return null;
	}

	for (const item of items) {
		if (item?.vendor_id && vendorById.has(String(item.vendor_id))) {
			return vendorById.get(String(item.vendor_id));
		}

		const itemTitleNorm = normalizeLabel(item?.title);
		if (!itemTitleNorm) continue;

		const matchedByName = vendors.find((v) => {
			const vName = normalizeLabel(v?.name);
			return vName && (itemTitleNorm.includes(vName) || vName.includes(itemTitleNorm));
		});
		if (matchedByName) return matchedByName;
	}

	return null;
}

export async function load({ locals, url }) {
	const page = Math.max(Number.parseInt(url.searchParams.get('page') || '1', 10) || 1, 1);
	const pageSize = Math.min(
		Math.max(
			Number.parseInt(url.searchParams.get('pageSize') || String(DEFAULT_PAGE_SIZE), 10) ||
				DEFAULT_PAGE_SIZE,
			5
		),
		100
	);
	const q = String(url.searchParams.get('q') ?? '').trim().toLowerCase();
	const status = String(url.searchParams.get('status') ?? '').trim().toLowerCase();
	const offset = (page - 1) * pageSize;

	try {
		const sql = getSql();
		const pattern = `%${q}%`;

		const countRows = await sql`
			SELECT COUNT(*)::int AS total
			FROM orders o
			LEFT JOIN vendors v ON v.id = o.vendor_id
			WHERE (${q === ''} OR (
				LOWER(COALESCE(o.order_number, o.id::text, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.external_order_id, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.gateway_order_id, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.gateway_payment_id, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.payment_provider, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.customer_name, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.customer_email, '')) LIKE ${pattern}
				OR COALESCE(o.customer_phone, '') LIKE ${pattern}
				OR LOWER(COALESCE(v.name, '')) LIKE ${pattern}
				OR LOWER(COALESCE(o.notes, '')) LIKE ${pattern}
			))
			  AND (${status === '' || status === 'all'} OR LOWER(COALESCE(o.status, '')) = ${status})
		`;

		const total = countRows?.[0]?.total ?? 0;

		const [orders, statsRows, vendors, productRows, variantRows] = await Promise.all([
			sql`
				SELECT
					o.id,
					o.order_number,
					o.external_order_id,
					o.order_date,
					o.vendor_id,
					v.name AS vendor_name,
					o.source_url,
					o.customer_name,
					o.customer_email,
					o.customer_phone,
					o.status,
					o.payment_status,
					o.payment_provider,
					o.gateway_order_id,
					o.gateway_payment_id,
					o.paid_at,
					o.total_amount,
					o.currency,
					o.items_count,
					o.shipping_agent,
					o.tracking_number,
					o.notes,
					o.created_at,
					o.updated_at
				FROM orders o
				LEFT JOIN vendors v ON v.id = o.vendor_id
				WHERE (${q === ''} OR (
					LOWER(COALESCE(o.order_number, o.id::text, '')) LIKE ${pattern}
					OR LOWER(COALESCE(o.external_order_id, '')) LIKE ${pattern}
					OR LOWER(COALESCE(o.gateway_order_id, '')) LIKE ${pattern}
					OR LOWER(COALESCE(o.gateway_payment_id, '')) LIKE ${pattern}
					OR LOWER(COALESCE(o.payment_provider, '')) LIKE ${pattern}
					OR LOWER(COALESCE(o.customer_name, '')) LIKE ${pattern}
					OR LOWER(COALESCE(o.customer_email, '')) LIKE ${pattern}
					OR COALESCE(o.customer_phone, '') LIKE ${pattern}
					OR LOWER(COALESCE(v.name, '')) LIKE ${pattern}
					OR LOWER(COALESCE(o.notes, '')) LIKE ${pattern}
				))
				  AND (${status === '' || status === 'all'} OR LOWER(COALESCE(o.status, '')) = ${status})
				ORDER BY COALESCE(o.order_date, o.created_at) DESC NULLS LAST, o.id DESC
				LIMIT ${pageSize} OFFSET ${offset}
			`,
			sql`
				SELECT
					COUNT(*)::int AS total_orders,
					COUNT(*) FILTER (WHERE LOWER(COALESCE(status, '')) IN ('pending', 'processing', 'confirmed'))::int AS open_orders,
					COUNT(*) FILTER (WHERE LOWER(COALESCE(status, '')) IN ('shipped', 'out_for_delivery'))::int AS in_transit,
					COALESCE(SUM(total_amount) FILTER (WHERE LOWER(COALESCE(payment_status, '')) = 'paid'), 0)::numeric AS paid_revenue
				FROM orders
			`,
			sql`
				SELECT id, name, mobile, address, website
				FROM vendors
				ORDER BY name ASC
			`,
			sql`
				SELECT id, title, slug, sku, vendor_id, thumbnail_url, gallery
				FROM "tho-category-products"
				ORDER BY id DESC
				LIMIT 400
			`.catch(async () => {
				return await sql`
					SELECT id, title, slug, sku, thumbnail_url, gallery
					FROM "tho-category-products"
					ORDER BY id DESC
					LIMIT 400
				`;
			}),
			sql`
				SELECT id, product_id, title, sku, image_url, gallery
				FROM "tho-category-product-variants"
				WHERE is_active IS DISTINCT FROM FALSE
				ORDER BY sort_order ASC, id ASC
				LIMIT 800
			`
		]);

		const vendorById = new Map((vendors ?? []).map((v) => [String(v.id), v]));

		const productById = new Map();
		const productBySlug = new Map();
		const productBySku = new Map();
		const productByTitle = new Map();

		for (const p of productRows ?? []) {
			const entry = {
				id: p.id,
				title: String(p.title || '').trim(),
				slug: String(p.slug || '').toLowerCase().trim(),
				sku: String(p.sku || '').toLowerCase().trim(),
				vendor_id: p.vendor_id ?? null,
				image_url: extractFirstUrlFromMedia(p.thumbnail_url, p.gallery)
			};
			productById.set(String(p.id), entry);
			if (entry.slug) productBySlug.set(entry.slug, entry);
			if (entry.sku) productBySku.set(entry.sku, entry);
			if (entry.title) productByTitle.set(normalizeLabel(entry.title), entry);
		}

		const variantBySku = new Map();
		for (const v of variantRows ?? []) {
			const parent = productById.get(String(v.product_id));
			const sku = String(v.sku || '').toLowerCase().trim();
			if (sku) {
				variantBySku.set(sku, {
					title: parent?.title || String(v.title || '').trim(),
					vendor_id: parent?.vendor_id ?? null,
					image_url: extractFirstUrlFromMedia(v.image_url, v.gallery) || parent?.image_url || ''
				});
			}
		}

		const enrichedOrders = (orders ?? []).map((o) => {
			const parsed = parseOrderNotes(o.notes, o.items_count);
			const items = parsed.items.map((item) => {
				const skuKey = item.sku.toLowerCase();
				const titleKey = normalizeLabel(item.title);
				const matched =
					(item.id && productById.get(String(item.id))) ||
					(skuKey && variantBySku.get(skuKey)) ||
					(skuKey && productBySku.get(skuKey)) ||
					(item.slug && productBySlug.get(item.slug)) ||
					(titleKey && productByTitle.get(titleKey)) ||
					null;

				const resolvedVendorId = matched?.vendor_id ?? null;
				const resolvedVendor = resolvedVendorId ? vendorById.get(String(resolvedVendorId)) : null;
				const spec = [item.color || item.variant, item.size].filter(Boolean).join(' · ');

				return {
					...item,
					title: matched?.title || item.title,
					vendor_id: resolvedVendorId,
					vendor_name: resolvedVendor?.name ?? null,
					source_url: resolvedVendor?.website ? normalizeUrl(resolvedVendor.website) : '',
					spec,
					image_url: item.image_url || matched?.image_url || ''
				};
			});

			const suggestedVendor = !o.vendor_id
				? matchVendorForItems(items, vendors ?? [], vendorById)
				: null;

			return {
				...o,
				items,
				custom_fields: parsed.customFields,
				customFields: parsed.customFields,
				order_ref: parsed.orderRef || null,
				media_note: parsed.mediaNote || null,
				item_vendors: parsed.itemVendors,
				shipping_address: parsed.shippingAddress,
				shipping: parsed.shipping,
				items_count: parsed.itemsCount,
				suggested_vendor_id: suggestedVendor?.id ?? null,
				suggested_vendor_name: suggestedVendor?.name ?? null,
				suggested_source_url: suggestedVendor?.website
					? normalizeUrl(suggestedVendor.website)
					: null,
				total_amount: Number(o.total_amount ?? 0),
				paid_at: o.paid_at ? new Date(o.paid_at).toISOString() : null,
				order_date: o.order_date ? new Date(o.order_date).toISOString() : null,
				created_at: o.created_at ? new Date(o.created_at).toISOString() : null,
				updated_at: o.updated_at ? new Date(o.updated_at).toISOString() : null
			};
		});

		return {
			orders: enrichedOrders,
			vendors: vendors ?? [],
			stats: {
				totalOrders: Number(statsRows?.[0]?.total_orders ?? 0),
				openOrders: Number(statsRows?.[0]?.open_orders ?? 0),
				inTransit: Number(statsRows?.[0]?.in_transit ?? 0),
				paidRevenue: Number(statsRows?.[0]?.paid_revenue ?? 0)
			},
			pagination: {
				page,
				pageSize,
				total,
				totalPages: Math.max(Math.ceil(total / pageSize), 1)
			},
			q,
			status: status || 'all',
			loadError: '',
			adminUser: locals.adminUser ?? null
		};
	} catch (err) {
		console.error('[admin/order-management load]', err);
		return {
			orders: [],
			vendors: [],
			stats: { totalOrders: 0, openOrders: 0, inTransit: 0, paidRevenue: 0 },
			pagination: { page: 1, pageSize, total: 0, totalPages: 1 },
			q,
			status: status || 'all',
			loadError: err instanceof Error ? err.message : 'Failed to load orders from database.',
			adminUser: locals.adminUser ?? null
		};
	}
}
