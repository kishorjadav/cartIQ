<script>
	let { data } = $props();

	let orders = $state(Array.isArray(data?.orders) ? data.orders : []);
	let vendors = $state(Array.isArray(data?.vendors) ? data.vendors : []);
	let stats = $state(
		data?.stats ?? { totalOrders: 0, openOrders: 0, inTransit: 0, paidRevenue: 0 }
	);
	let pagination = $state(
		data?.pagination ?? { page: 1, pageSize: 10, total: 0, totalPages: 1 }
	);
	let search = $state(data?.q ?? '');
	let statusFilter = $state(data?.status ?? 'all');
	let loading = $state(false);
	let banner = $state(
		data?.loadError ? { type: 'err', text: data.loadError } : { type: '', text: '' }
	);

	let activeOrder = $state(null);
	let activeTab = $state('overview'); // 'overview' | 'vendors' | 'dispatch'
	let copiedKey = $state('');

	let editForm = $state({
		status: 'pending',
		paymentStatus: 'pending',
		orderDate: '',
		externalOrderId: '',
		vendorId: '',
		sourceUrl: '',
		shippingAgent: '',
		trackingNumber: '',
		notes: ''
	});
	let itemVendorRows = $state([]);
	let saving = $state(false);
	let deleting = $state(false);
	let syncingPayment = $state(false);
	let refundingPayment = $state(false);
	let paymentNotice = $state('');

	const STATUS_OPTIONS = [
		'pending',
		'confirmed',
		'processing',
		'shipped',
		'delivered',
		'cancelled',
		'refunded'
	];

	const PAYMENT_OPTIONS = ['pending', 'paid', 'failed', 'refunded'];

	const SHIPPING_AGENTS = [
		{ value: 'ekart', label: 'Ekart' },
		{ value: 'bluedart', label: 'BlueDart' },
		{ value: 'delhivery', label: 'Delhivery' },
		{ value: 'shiprocket', label: 'Shiprocket' },
		{ value: 'india_post', label: 'India Post' },
		{ value: 'dtdc', label: 'DTDC' },
		{ value: 'shadowfax', label: 'Shadowfax' },
		{ value: 'xpressbees', label: 'Xpressbees' },
		{ value: 'other', label: 'Other' }
	];

	$effect(() => {
		orders = Array.isArray(data?.orders) ? data.orders : [];
		vendors = Array.isArray(data?.vendors) ? data.vendors : [];
		stats = data?.stats ?? { totalOrders: 0, openOrders: 0, inTransit: 0, paidRevenue: 0 };
		pagination = data?.pagination ?? { page: 1, pageSize: 10, total: 0, totalPages: 1 };
		if (data?.loadError) {
			banner = { type: 'err', text: data.loadError };
		}
	});

	function setBanner(type, text) {
		banner = { type, text };
	}

	function parseJsonSafeValue(raw) {
		if (!raw) return null;
		if (typeof raw === 'object') return raw;
		if (typeof raw !== 'string') return null;
		const trimmed = raw.trim();
		if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return null;
		try {
			return JSON.parse(trimmed);
		} catch {
			return null;
		}
	}

	function formatNotesForDisplay(rawNotes) {
		const raw = typeof rawNotes === 'string' ? rawNotes.trim() : '';
		if (!raw) return '';
		const parsed = parseJsonSafeValue(raw);
		if (parsed && typeof parsed === 'object') {
			try {
				return JSON.stringify(parsed, null, 2);
			} catch {
				return raw;
			}
		}
		return raw;
	}

	function buildReadableNotesSummary(rawNotes, order) {
		const parsed = parseJsonSafeValue(rawNotes);
		if (!parsed || typeof parsed !== 'object') {
			const text = String(rawNotes || '').trim();
			return text ? { lines: [text], items: [] } : { lines: [], items: [] };
		}

		const lines = [];
		const address = parsed.address || parsed.shipping_address || order?.shipping_address || '';
		if (address) lines.push(`Address: ${address}`);

		const phone = parsed.shipping?.phone || order?.customer_phone || '';
		if (phone) lines.push(`Phone: ${phone}`);

		const pricing = parsed.pricing;
		if (pricing && typeof pricing === 'object') {
			const parts = [];
			if (pricing.subtotal != null) parts.push(`Subtotal ₹${pricing.subtotal}`);
			if (pricing.shipping_fee != null) parts.push(`Shipping ₹${pricing.shipping_fee}`);
			if (pricing.total_amount != null) parts.push(`Total ₹${pricing.total_amount}`);
			if (parts.length) lines.push(parts.join(' · '));
		}

		if (parsed.whatsapp) lines.push(`WhatsApp: ${parsed.whatsapp}`);
		if (parsed.orderRef || parsed.order_ref) {
			lines.push(`Order Ref: ${parsed.orderRef || parsed.order_ref}`);
		}
		if (parsed.mediaNote || parsed.media_note) {
			lines.push(`Media Note: ${parsed.mediaNote || parsed.media_note}`);
		}

		const items = Array.isArray(parsed.items)
			? parsed.items.map((it, idx) => {
					const title = it?.title || it?.name || `Item ${idx + 1}`;
					const qty = it?.quantity ?? it?.qty ?? 1;
					const cf =
						parseJsonSafeValue(it?.customFields ?? it?.custom_fields) ??
						it?.customFields ??
						it?.custom_fields ??
						{};
					const fields =
						cf && typeof cf === 'object'
							? Object.entries(cf)
									.filter(([, v]) => v != null && String(v).trim() !== '')
									.map(([k, v]) => `${prettifyFieldKey(k)}: ${String(v).trim()}`)
							: [];
					return {
						label: `${title} ×${qty}`,
						fields,
						orderRef: String(it?.orderRef ?? it?.order_ref ?? '').trim(),
						mediaNote: String(it?.mediaNote ?? it?.media_note ?? '').trim()
					};
				})
			: [];

		return { lines, items };
	}

	function handleFormatNotesJson() {
		editForm.notes = formatNotesForDisplay(editForm.notes);
	}

	function isHttpUrl(val) {
		return /^https?:\/\/\S+$/i.test(String(val || '').trim());
	}

	function prettifyFieldKey(key) {
		return String(key || '')
			.replace(/[_-]+/g, ' ')
			.replace(/([a-z])([A-Z])/g, '$1 $2')
			.replace(/\b\w/g, (c) => c.toUpperCase())
			.trim();
	}

	function collectEntriesFromObject(obj, prefix = '', out = []) {
		if (!obj || typeof obj !== 'object') return out;
		if (Array.isArray(obj)) {
			obj.forEach((entry, idx) => {
				if (!entry) return;
				if (typeof entry === 'object') {
					const label = String(
						entry.label ?? entry.name ?? entry.field ?? `Field ${idx + 1}`
					).trim();
					const val = entry.value ?? entry.answer ?? entry.text ?? '';
					if (val !== '' && val != null) {
						out.push({
							label: prefix ? `${prefix} · ${label}` : label,
							value: String(val).trim()
						});
					}
				} else {
					out.push({ label: prefix || `Item ${idx + 1}`, value: String(entry).trim() });
				}
			});
			return out;
		}

		for (const [k, v] of Object.entries(obj)) {
			if (v == null || v === '') continue;
			const label = prefix ? `${prefix} · ${prettifyFieldKey(k)}` : prettifyFieldKey(k);
			if (typeof v === 'object') {
				collectEntriesFromObject(v, label, out);
			} else {
				out.push({ label, value: String(v).trim() });
			}
		}
		return out;
	}

	function extractOrderCustomData(order) {
		if (!order) return [];
		const entries = [];
		const seen = new Set();
		const pushEntry = (label, value) => {
			const cleanVal = String(value ?? '').trim();
			if (!cleanVal) return;
			const key = `${String(label).toLowerCase()}::${cleanVal.toLowerCase()}`;
			if (seen.has(key)) return;
			seen.add(key);
			entries.push({ label: String(label || 'Custom Field'), value: cleanVal });
		};

		const directSources = [
			order.custom_fields,
			order.customFields,
			order.buyer_fields,
			order.custom_data,
			order.metadata?.custom_fields,
			order.metadata?.customFields
		];

		for (const src of directSources) {
			const parsed = parseJsonSafeValue(src) ?? src;
			if (parsed && typeof parsed === 'object') {
				for (const e of collectEntriesFromObject(parsed)) {
					pushEntry(e.label, e.value);
				}
			}
		}

		if (order.order_ref || order.orderRef) {
			pushEntry('Marketplace Order ID', order.order_ref || order.orderRef);
		}
		if (order.media_note || order.mediaNote) {
			pushEntry('Photo / Video Link', order.media_note || order.mediaNote);
		}

		const notesParsed = parseJsonSafeValue(order.notes);
		if (notesParsed && typeof notesParsed === 'object' && !Array.isArray(notesParsed)) {
			for (const src of [
				notesParsed.customFields,
				notesParsed.custom_fields,
				notesParsed.buyer_fields
			]) {
				if (src && typeof src === 'object') {
					for (const e of collectEntriesFromObject(src)) {
						pushEntry(e.label, e.value);
					}
				}
			}
			if (notesParsed.orderRef || notesParsed.order_ref) {
				pushEntry('Marketplace Order ID', notesParsed.orderRef || notesParsed.order_ref);
			}
			if (notesParsed.mediaNote || notesParsed.media_note) {
				pushEntry('Photo / Video Link', notesParsed.mediaNote || notesParsed.media_note);
			}
		}

		if (Array.isArray(order.items)) {
			order.items.forEach((item, idx) => {
				const itemPrefix = order.items.length > 1 ? `Item ${idx + 1}` : '';
				const itemFields =
					parseJsonSafeValue(item?.customFields ?? item?.custom_fields) ??
					item?.customFields ??
					item?.custom_fields;
				if (itemFields && typeof itemFields === 'object') {
					for (const e of collectEntriesFromObject(itemFields, itemPrefix)) {
						pushEntry(e.label, e.value);
					}
				}
				if (item?.orderRef || item?.order_ref) {
					pushEntry(
						itemPrefix ? `${itemPrefix} · Order Ref` : 'Marketplace Order ID',
						item.orderRef || item.order_ref
					);
				}
				if (item?.mediaNote || item?.media_note) {
					pushEntry(
						itemPrefix ? `${itemPrefix} · Media Note` : 'Photo / Video Link',
						item.mediaNote || item.media_note
					);
				}
			});
		}

		return entries;
	}

	function toDateInputValue(isoOrDate) {
		if (!isoOrDate) return '';
		const d = new Date(isoOrDate);
		if (Number.isNaN(d.getTime())) return '';
		return d.toISOString().slice(0, 10);
	}

	function formatAgentLabel(value) {
		if (!value) return '';
		return SHIPPING_AGENTS.find((a) => a.value === value)?.label ?? value.replaceAll('_', ' ');
	}

	function normalizeUrl(raw) {
		const val = String(raw || '').trim();
		if (!val) return '';
		return /^https?:\/\//i.test(val) ? val : `https://${val}`;
	}

	function normalizeLabel(val) {
		return String(val || '')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, ' ')
			.trim();
	}

	async function copyText(value, key) {
		if (!value) return;
		try {
			await navigator.clipboard.writeText(value);
			copiedKey = key;
			setTimeout(() => {
				if (copiedKey === key) copiedKey = '';
			}, 1400);
		} catch {
			// Ignore clipboard permission errors
		}
	}

	function getFilteredVendors(query) {
		const q = String(query || '').trim().toLowerCase();
		if (!q) return vendors;
		return vendors.filter((v) => {
			const productLabels = [
				v?.product_title,
				v?.product_name,
				v?.product,
				...(Array.isArray(v?.products) ? v.products.map((p) => p?.title || p?.name || '') : [])
			]
				.filter(Boolean)
				.join(' ')
				.toLowerCase();

			return (
				v.name?.toLowerCase().includes(q) ||
				v.mobile?.toLowerCase().includes(q) ||
				v.website?.toLowerCase().includes(q) ||
				productLabels.includes(q)
			);
		});
	}

	function extractOrderItemsForMatch(order) {
		if (Array.isArray(order?.items) && order.items.length > 0) {
			return order.items;
		}
		const notes = typeof order?.notes === 'string' ? order.notes.trim() : '';
		if (notes.startsWith('{') || notes.startsWith('[')) {
			try {
				const parsed = JSON.parse(notes);
				if (Array.isArray(parsed?.items)) return parsed.items;
			} catch {
				// Ignore non-JSON notes
			}
		}
		return [];
	}

	function extractSavedItemVendors(order) {
		if (order?.item_vendors && typeof order.item_vendors === 'object') {
			return order.item_vendors;
		}
		const notes = typeof order?.notes === 'string' ? order.notes.trim() : '';
		if (notes.startsWith('{')) {
			try {
				const parsed = JSON.parse(notes);
				if (parsed?.item_vendors && typeof parsed.item_vendors === 'object') {
					return parsed.item_vendors;
				}
			} catch {
				// Ignore non-JSON notes
			}
		}
		return {};
	}

	function matchVendorForItem(item) {
		if (!item || !vendors.length) return null;
		const itemTitle = normalizeLabel(item?.title || item?.name || '');
		const itemSku = String(item?.sku || '').toLowerCase().trim();
		const itemProductId = item?.product_id ?? item?.id ?? null;

		return (
			vendors.find((v) => {
				const linkedProducts = Array.isArray(v?.products)
					? v.products
					: [
							{
								id: v?.product_id ?? v?.linked_product_id ?? null,
								title:
									v?.product_title ||
									v?.product_name ||
									v?.product ||
									v?.category_product_title ||
									'',
								sku: v?.product_sku || v?.sku || ''
							}
						];

				return linkedProducts.some((p) => {
					if (!p) return false;
					if (itemProductId && p.id && String(p.id) === String(itemProductId)) return true;
					const pSku = String(p.sku || '').toLowerCase().trim();
					if (itemSku && pSku && itemSku === pSku) return true;
					const pTitle = normalizeLabel(p.title || p.name || '');
					if (!itemTitle || !pTitle) return false;
					return itemTitle === pTitle || itemTitle.includes(pTitle) || pTitle.includes(itemTitle);
				});
			}) ?? null
		);
	}

	function buildItemVendorRows(order) {
		const orderItems = extractOrderItemsForMatch(order);
		const savedMap = extractSavedItemVendors(order);

		if (orderItems.length === 0) {
			const fallbackVendor =
				vendors.find((v) => String(v.id) === String(order?.vendor_id)) ??
				(vendors.length === 1 ? vendors[0] : null);
			return [
				{
					key: 'default',
					itemTitle: 'Order',
					itemMeta: '',
					imageUrl: '',
					vendorId: order?.vendor_id || fallbackVendor?.id || '',
					vendorQuery: order?.vendor_name || fallbackVendor?.name || '',
					externalOrderId: order?.external_order_id || '',
					sourceUrl: order?.source_url || normalizeUrl(fallbackVendor?.website),
					dropdownOpen: false
				}
			];
		}

		return orderItems.map((item, idx) => {
			const key = String(
				item?.sku || item?.product_id || item?.id || `${item?.title || 'item'}-${idx}`
			);
			const saved = savedMap[key] || savedMap[String(item?.title || '').toLowerCase()] || null;
			const itemVendorObj = item?.vendor_id
				? vendors.find((v) => String(v.id) === String(item.vendor_id)) ?? null
				: null;

			const matched =
				(saved?.vendorId && vendors.find((v) => String(v.id) === String(saved.vendorId))) ||
				itemVendorObj ||
				matchVendorForItem(item) ||
				(idx === 0 ? vendors.find((v) => String(v.id) === String(order?.vendor_id)) : null);

			const vendorId = saved?.vendorId || item?.vendor_id || matched?.id || '';
			const vendorObj = vendors.find((v) => String(v.id) === String(vendorId)) ?? matched ?? null;

			return {
				key,
				itemTitle: item?.title || item?.name || `Item ${idx + 1}`,
				itemMeta: [
					item?.spec || [item?.color || item?.variant, item?.size].filter(Boolean).join(' · '),
					item?.sku ? `SKU: ${item.sku}` : '',
					`×${item?.quantity ?? item?.qty ?? 1}`
				]
					.filter(Boolean)
					.join(' · '),
				imageUrl: item?.image_url || '',
				vendorId,
				vendorQuery: saved?.vendorName || item?.vendor_name || vendorObj?.name || '',
				externalOrderId:
					saved?.externalOrderId || (idx === 0 ? order?.external_order_id || '' : ''),
				sourceUrl:
					saved?.sourceUrl ||
					normalizeUrl(item?.source_url) ||
					normalizeUrl(vendorObj?.website) ||
					(idx === 0 ? normalizeUrl(order?.source_url) : ''),
				dropdownOpen: false
			};
		});
	}

	function getRowVendorSummary(order) {
		if (order?.vendor_name) return order.vendor_name;
		const rows = buildItemVendorRows(order);
		const names = [...new Set(rows.map((r) => r.vendorQuery).filter(Boolean))];
		return names.length > 0 ? names.join(', ') : 'Unassigned';
	}

	function closeAllVendorDropdowns() {
		itemVendorRows = itemVendorRows.map((row) => ({ ...row, dropdownOpen: false }));
	}

	function selectRowVendor(rowIndex, vendor) {
		itemVendorRows = itemVendorRows.map((row, idx) => {
			if (idx !== rowIndex) return { ...row, dropdownOpen: false };
			if (!vendor) {
				return { ...row, vendorId: '', vendorQuery: '', dropdownOpen: false };
			}
			const nextWebsite = normalizeUrl(vendor.website);
			return {
				...row,
				vendorId: vendor.id,
				vendorQuery: vendor.name,
				sourceUrl: nextWebsite || row.sourceUrl,
				dropdownOpen: false
			};
		});

		const primary = itemVendorRows[0];
		if (primary) {
			editForm.vendorId = primary.vendorId;
			if (primary.sourceUrl) editForm.sourceUrl = primary.sourceUrl;
		}
	}

	function mergeOrderRow(prev, next) {
		if (!next) return prev;
		const nextItems =
			Array.isArray(next.items) && next.items.length > 0 ? next.items : prev?.items ?? [];
		return {
			...prev,
			...next,
			items: nextItems,
			custom_fields: next.custom_fields ?? next.customFields ?? prev?.custom_fields ?? null,
			customFields: next.customFields ?? next.custom_fields ?? prev?.customFields ?? null,
			metadata: next.metadata ?? prev?.metadata ?? null,
			item_vendors: next.item_vendors ?? prev?.item_vendors ?? null,
			shipping_address: next.shipping_address ?? prev?.shipping_address ?? '',
			vendor_id: next.vendor_id ?? prev?.vendor_id ?? null,
			vendor_name: next.vendor_name ?? prev?.vendor_name ?? null,
			external_order_id: next.external_order_id ?? prev?.external_order_id ?? null,
			source_url: next.source_url ?? prev?.source_url ?? null,
			order_date: next.order_date ?? prev?.order_date ?? null,
			shipping_agent: next.shipping_agent ?? prev?.shipping_agent ?? null,
			tracking_number: next.tracking_number ?? prev?.tracking_number ?? null,
			payment_provider: next.payment_provider ?? prev?.payment_provider ?? null,
			gateway_order_id: next.gateway_order_id ?? prev?.gateway_order_id ?? null,
			gateway_payment_id: next.gateway_payment_id ?? prev?.gateway_payment_id ?? null,
			paid_at: next.paid_at ?? prev?.paid_at ?? null
		};
	}

	async function parseJsonSafe(res) {
		const contentType = res.headers.get('content-type') || '';
		if (contentType.includes('application/json')) {
			return await res.json().catch(() => ({}));
		}
		return { message: `HTTP ${res.status} (${res.statusText})` };
	}

	async function fetchOrders(
		targetPage = pagination.page,
		targetSize = pagination.pageSize,
		targetStatus = statusFilter
	) {
		loading = true;
		try {
			const params = new URLSearchParams({
				page: String(targetPage),
				pageSize: String(targetSize)
			});
			if (search.trim()) params.set('q', search.trim());
			if (targetStatus && targetStatus !== 'all') params.set('status', targetStatus);

			const res = await fetch(`/api/admin/orders?${params.toString()}`, { cache: 'no-store' });
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Failed to load orders.');
				return;
			}

			const prevById = new Map(orders.map((o) => [o.id, o]));
			orders = (payload.orders ?? []).map((row) =>
				prevById.has(row.id) ? mergeOrderRow(prevById.get(row.id), row) : row
			);

			if (payload.stats) stats = payload.stats;
			pagination = payload.pagination ?? {
				page: targetPage,
				pageSize: targetSize,
				total: orders.length,
				totalPages: 1
			};
		} finally {
			loading = false;
		}
	}

	function handleFilterSubmit(e) {
		e.preventDefault();
		fetchOrders(1, pagination.pageSize, statusFilter);
	}

	function openDrawer(order) {
		activeOrder = order;
		activeTab = 'overview';
		paymentNotice = '';

		const rows = buildItemVendorRows(order);
		itemVendorRows = rows;
		const primaryRow = rows[0] ?? null;

		editForm = {
			status: (order.status || 'pending').toLowerCase(),
			paymentStatus: (order.payment_status || 'pending').toLowerCase(),
			orderDate: toDateInputValue(order.order_date || order.created_at),
			externalOrderId: order.external_order_id || primaryRow?.externalOrderId || '',
			vendorId: order.vendor_id || primaryRow?.vendorId || '',
			sourceUrl: order.source_url || primaryRow?.sourceUrl || '',
			shippingAgent: (order.shipping_agent || '').toLowerCase(),
			trackingNumber: order.tracking_number || '',
			notes: formatNotesForDisplay(order.notes)
		};
	}

	function closeDrawer() {
		activeOrder = null;
		itemVendorRows = [];
		paymentNotice = '';
		copiedKey = '';
	}

	async function syncOrderPayment(orderId) {
		if (!orderId || syncingPayment) return;
		syncingPayment = true;
		paymentNotice = '';
		try {
			const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/sync-payment`, {
				method: 'POST'
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok || !payload?.ok) {
				paymentNotice = payload?.message || 'Unable to sync payment status.';
				return;
			}
			const updated = payload.order;
			activeOrder = mergeOrderRow(activeOrder, updated);
			editForm.paymentStatus = (updated.payment_status || editForm.paymentStatus).toLowerCase();
			editForm.status = (updated.status || editForm.status).toLowerCase();
			orders = orders.map((o) => (o.id === updated.id ? mergeOrderRow(o, updated) : o));
			paymentNotice = `Synced: ${updated.payment_status}`;
			await fetchOrders(pagination.page, pagination.pageSize, statusFilter);
		} catch {
			paymentNotice = 'Network error while syncing payment.';
		} finally {
			syncingPayment = false;
		}
	}

	async function refundOrderPayment(orderId) {
		if (!orderId || refundingPayment) return;
		if (!window.confirm('Initiate a full Razorpay refund for this order?')) return;

		refundingPayment = true;
		paymentNotice = '';
		try {
			const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/refund`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({})
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok || !payload?.ok) {
				paymentNotice = payload?.message || 'Unable to process refund.';
				return;
			}
			const updated = payload.order;
			activeOrder = mergeOrderRow(activeOrder, updated);
			editForm.paymentStatus = (updated.payment_status || editForm.paymentStatus).toLowerCase();
			editForm.status = (updated.status || editForm.status).toLowerCase();
			orders = orders.map((o) => (o.id === updated.id ? mergeOrderRow(o, updated) : o));
			paymentNotice = `Refund initiated (${payload.refund?.id || 'ok'})`;
			await fetchOrders(pagination.page, pagination.pageSize, statusFilter);
		} catch {
			paymentNotice = 'Network error while initiating refund.';
		} finally {
			refundingPayment = false;
		}
	}

	async function handleSaveOrder(e) {
		e.preventDefault();
		if (!activeOrder) return;
		saving = true;
		setBanner('', '');
		try {
			const serializedItemVendors = {};
			for (const row of itemVendorRows) {
				serializedItemVendors[row.key] = {
					itemTitle: row.itemTitle,
					vendorId: row.vendorId || null,
					vendorName: row.vendorQuery.trim() || null,
					externalOrderId: row.externalOrderId.trim() || null,
					sourceUrl: normalizeUrl(row.sourceUrl) || null
				};
			}

			const primaryRow = itemVendorRows[0] ?? null;
			const resolvedVendorId = editForm.vendorId || primaryRow?.vendorId || null;
			const resolvedExternalOrderId =
				editForm.externalOrderId.trim() || primaryRow?.externalOrderId.trim() || null;
			const resolvedSourceUrl =
				normalizeUrl(editForm.sourceUrl) || normalizeUrl(primaryRow?.sourceUrl) || null;

			const parsedNotes = parseJsonSafeValue(editForm.notes);
			const normalizedNotes = parsedNotes
				? JSON.stringify(parsedNotes)
				: String(editForm.notes || '').trim();

			const res = await fetch(`/api/admin/orders/${encodeURIComponent(activeOrder.id)}`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					...editForm,
					notes: normalizedNotes,
					vendorId: resolvedVendorId,
					shippingAgent: editForm.shippingAgent || null,
					externalOrderId: resolvedExternalOrderId,
					sourceUrl: resolvedSourceUrl,
					itemVendors: serializedItemVendors,
					orderDate: editForm.orderDate
						? new Date(`${editForm.orderDate}T00:00:00Z`).toISOString()
						: null
				})
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Could not update order.');
				return;
			}
			const updated = payload.order;
			if (updated) {
				orders = orders.map((o) => (o.id === activeOrder.id ? mergeOrderRow(o, updated) : o));
			}
			setBanner('ok', `Updated order ${activeOrder.order_number || activeOrder.id}.`);
			closeDrawer();
			await fetchOrders(pagination.page, pagination.pageSize, statusFilter);
		} catch {
			setBanner('err', 'Network error while updating order.');
		} finally {
			saving = false;
		}
	}

	async function handleDeleteOrder(order = activeOrder) {
		if (!order || deleting) return;
		const label = order.order_number || order.id;
		if (!window.confirm(`Delete order ${label}? This cannot be undone.`)) return;

		deleting = true;
		setBanner('', '');
		try {
			const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
				method: 'DELETE'
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Could not delete order.');
				return;
			}
			orders = orders.filter((o) => o.id !== order.id);
			if (activeOrder?.id === order.id) closeDrawer();
			setBanner('ok', `Deleted order ${label}.`);
			const nextPage =
				orders.length === 0 && pagination.page > 1 ? pagination.page - 1 : pagination.page;
			await fetchOrders(nextPage, pagination.pageSize, statusFilter);
		} catch {
			setBanner('err', 'Network error while deleting order.');
		} finally {
			deleting = false;
		}
	}

	function formatCurrency(amount, currency = 'INR') {
		return new Intl.NumberFormat('en-IN', {
			style: 'currency',
			currency: currency || 'INR',
			maximumFractionDigits: 0
		}).format(Number(amount || 0));
	}

	const rangeStart = $derived(
		pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1
	);
	const rangeEnd = $derived(Math.min(pagination.page * pagination.pageSize, pagination.total));
	const activeCustomEntries = $derived(extractOrderCustomData(activeOrder));
</script>

<section class="om-page">
	<div class="om-shell">
		<header class="om-header">
			<div>
				<p class="om-kicker">The Order loft · Admin</p>
				<h1>Order Management</h1>
			</div>
			<div class="om-header-actions">
				<a href="/admin" class="btn-soft">← Admin Home</a>
				<button
					type="button"
					class="btn-primary"
					onclick={() => fetchOrders(pagination.page, pagination.pageSize, statusFilter)}
					disabled={loading}
				>
					{loading ? 'Syncing…' : 'Refresh'}
				</button>
			</div>
		</header>

		<div class="kpi-row">
			<div class="kpi-card">
				<span>Total Orders</span>
				<strong>{stats.totalOrders}</strong>
			</div>
			<div class="kpi-card">
				<span>Open / Processing</span>
				<strong>{stats.openOrders}</strong>
			</div>
			<div class="kpi-card">
				<span>In Transit</span>
				<strong>{stats.inTransit}</strong>
			</div>
			<div class="kpi-card kpi-accent">
				<span>Paid Revenue</span>
				<strong>{formatCurrency(stats.paidRevenue)}</strong>
			</div>
		</div>

		<form class="filter-bar" onsubmit={handleFilterSubmit}>
			<input
				type="search"
				class="input-control search-grow"
				placeholder="Search order #, gateway ID, vendor, customer, email, or phone…"
				bind:value={search}
			/>
			<select
				class="input-control status-select"
				aria-label="Filter by order status"
				bind:value={statusFilter}
				onchange={() => fetchOrders(1, pagination.pageSize, statusFilter)}
			>
				<option value="all">All statuses</option>
				{#each STATUS_OPTIONS as opt}
					<option value={opt}>{opt.replaceAll('_', ' ')}</option>
				{/each}
			</select>
			<button type="submit" class="btn-soft" disabled={loading}>Filter</button>
		</form>

		{#if banner.text}
			<div class="toast-banner" class:ok={banner.type === 'ok'} class:err={banner.type === 'err'}>
				{banner.text}
			</div>
		{/if}

		<div class="table-panel">
			<div class="table-scroll">
				<table class="orders-table">
					<thead>
						<tr>
							<th>Order</th>
							<th>Customer</th>
							<th>Items</th>
							<th>Vendors / Courier</th>
							<th class="num">Total</th>
							<th>Payment</th>
							<th>Status</th>
							<th class="sticky-col right">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#if orders.length === 0}
							<tr>
								<td colspan="8" class="empty-state">No matching orders found.</td>
							</tr>
						{:else}
							{#each orders as order (order.id)}
								{@const rowCustomEntries = extractOrderCustomData(order)}
								<tr>
									<td>
										<div class="strong-text">{order.order_number || order.id}</div>
										<div class="sub-text">
											{order.order_date || order.created_at
												? new Date(order.order_date || order.created_at).toLocaleDateString('en-IN')
												: '—'}
										</div>
									</td>
									<td>
										<div class="strong-text">{order.customer_name || '—'}</div>
										<div class="sub-text truncate">
											{order.customer_email || order.customer_phone || ''}
										</div>
									</td>
									<td>
										{#if order.items?.length}
											<div class="items-stack">
												{#each order.items.slice(0, 2) as item, i (item.sku || item.title || i)}
													<div class="item-mini">
														{#if item.image_url}
															<img src={item.image_url} alt={item.title} class="thumb-sm" />
														{/if}
														<div class="item-mini-copy">
															<div class="item-title-clamp">{item.title} ×{item.quantity}</div>
															{#if item.sku}
																<div class="sub-text">{item.sku}</div>
															{/if}
														</div>
													</div>
												{/each}
												{#if order.items.length > 2}
													<div class="sub-text">+{order.items.length - 2} more</div>
												{/if}
												{#if rowCustomEntries.length > 0}
													<div class="custom-badge">
														Custom: {rowCustomEntries
															.slice(0, 2)
															.map((e) => e.value)
															.join(' · ')}
													</div>
												{/if}
											</div>
										{:else}
											<span class="sub-text">{order.items_count || 1} item(s)</span>
										{/if}
									</td>
									<td>
										<div class="strong-text">{getRowVendorSummary(order)}</div>
										<div class="sub-text">
											{order.shipping_agent ? formatAgentLabel(order.shipping_agent) : 'No courier'}
											{order.tracking_number ? ` · ${order.tracking_number}` : ''}
										</div>
									</td>
									<td class="num strong-text">
										{formatCurrency(order.total_amount, order.currency)}
									</td>
									<td>
										<span
											class="pill"
											class:pill-paid={(order.payment_status || '').toLowerCase() === 'paid'}
											class:pill-refund={(order.payment_status || '').toLowerCase() === 'refunded'}
										>
											{order.payment_status || 'pending'}
										</span>
										{#if order.payment_provider}
											<div class="sub-text">{order.payment_provider}</div>
										{/if}
									</td>
									<td>
										<span
											class="pill"
											class:pill-ok={['shipped', 'delivered'].includes(
												(order.status || '').toLowerCase()
											)}
											class:pill-refund={['cancelled', 'refunded'].includes(
												(order.status || '').toLowerCase()
											)}
										>
											{(order.status || 'pending').replaceAll('_', ' ')}
										</span>
									</td>
									<td class="sticky-col right">
										<div class="row-actions">
											<button type="button" class="btn-mini" onclick={() => openDrawer(order)}>
												Manage
											</button>
											<button
												type="button"
												class="btn-mini btn-mini-danger"
												disabled={deleting}
												onclick={() => handleDeleteOrder(order)}
											>
												Delete
											</button>
										</div>
									</td>
								</tr>
							{/each}
						{/if}
					</tbody>
				</table>
			</div>

			<div class="pager">
				<span class="sub-text">
					Showing <strong>{rangeStart}–{rangeEnd}</strong> of <strong>{pagination.total}</strong>
				</span>
				<div class="pager-controls">
					<select
						class="input-control pager-size"
						aria-label="Rows per page"
						value={pagination.pageSize}
						onchange={(e) => fetchOrders(1, Number(e.currentTarget.value), statusFilter)}
					>
						<option value={10}>10 / page</option>
						<option value={25}>25 / page</option>
						<option value={50}>50 / page</option>
					</select>
					<button
						type="button"
						class="btn-soft"
						disabled={loading || pagination.page <= 1}
						onclick={() => fetchOrders(pagination.page - 1, pagination.pageSize, statusFilter)}
					>
						← Prev
					</button>
					<span class="pager-label">Page {pagination.page} / {pagination.totalPages}</span>
					<button
						type="button"
						class="btn-soft"
						disabled={loading || pagination.page >= pagination.totalPages}
						onclick={() => fetchOrders(pagination.page + 1, pagination.pageSize, statusFilter)}
					>
						Next →
					</button>
				</div>
			</div>
		</div>
	</div>

	{#if activeOrder}
		<div
			class="drawer-backdrop"
			role="dialog"
			aria-modal="true"
			aria-label="Manage order"
			onclick={closeDrawer}
		>
			<form
				class="drawer-panel"
				onsubmit={handleSaveOrder}
				onclick={(e) => {
					e.stopPropagation();
					closeAllVendorDropdowns();
				}}
			>
				<div class="drawer-top">
					<div>
						<p class="om-kicker">Order Fulfillment</p>
						<h2>{activeOrder.order_number || activeOrder.id}</h2>
						<p class="sub-text">
							{activeOrder.customer_name} · {activeOrder.customer_email || activeOrder.customer_phone || ''}
						</p>
					</div>
					<button type="button" class="btn-soft" onclick={closeDrawer}>Close</button>
				</div>

				<div class="drawer-tabs" role="tablist">
					<button
						type="button"
						role="tab"
						aria-selected={activeTab === 'overview'}
						class="tab-btn"
						class:active={activeTab === 'overview'}
						onclick={() => (activeTab = 'overview')}
					>
						Overview & Payment
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={activeTab === 'vendors'}
						class="tab-btn"
						class:active={activeTab === 'vendors'}
						onclick={() => (activeTab = 'vendors')}
					>
						Vendors ({itemVendorRows.length})
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={activeTab === 'dispatch'}
						class="tab-btn"
						class:active={activeTab === 'dispatch'}
						onclick={() => (activeTab = 'dispatch')}
					>
						Dispatch & Notes
					</button>
				</div>

				<div class="drawer-body">
					{#if activeTab === 'overview'}
						<div class="two-col">
							<label class="field-group">
								<span>Order Status</span>
								<select class="input-control" bind:value={editForm.status}>
									{#each STATUS_OPTIONS as opt}
										<option value={opt}>{opt.replaceAll('_', ' ')}</option>
									{/each}
								</select>
							</label>
							<label class="field-group">
								<span>Payment Status</span>
								<select class="input-control" bind:value={editForm.paymentStatus}>
									{#each PAYMENT_OPTIONS as opt}
										<option value={opt}>{opt}</option>
									{/each}
								</select>
							</label>
						</div>

						<div class="surface-box">
							<div class="surface-head">
								<strong>Custom Frame / Buyer Details</strong>
								<span class="pill">{activeCustomEntries.length} field(s)</span>
							</div>

							{#if activeCustomEntries.length > 0}
								<div class="kv-list">
									{#each activeCustomEntries as entry, idx (`${entry.label}-${idx}`)}
										<div class="kv-row">
											<span>{entry.label}</span>
											<div class="kv-right">
												{#if isHttpUrl(entry.value)}
													<a
														href={entry.value}
														target="_blank"
														rel="noopener noreferrer"
														class="link-pill"
													>
														Open Link ↗
													</a>
												{:else}
													<code title={entry.value}>{entry.value}</code>
												{/if}
												<button
													type="button"
													class="copy-btn"
													onclick={() => copyText(entry.value, `cf_${idx}`)}
												>
													{copiedKey === `cf_${idx}` ? 'Copied' : 'Copy'}
												</button>
											</div>
										</div>
									{/each}
								</div>
							{:else}
								<p class="sub-text no-margin">
									No custom form fields found on this order record. Verify checkout/order creation saves
									<code>custom_fields</code> (or <code>items[].customFields</code>) and returns it from
									<code>/api/admin/orders</code>.
								</p>
							{/if}
						</div>

						<div class="surface-box">
							<div class="surface-head">
								<strong>Gateway Reconciliation</strong>
								<span class="pill">{activeOrder.payment_provider || 'manual'}</span>
							</div>

							<div class="kv-list">
								<div class="kv-row">
									<span>Order ID</span>
									<div class="kv-right">
										<code>{activeOrder.gateway_order_id || '—'}</code>
										{#if activeOrder.gateway_order_id}
											<button
												type="button"
												class="copy-btn"
												onclick={() => copyText(activeOrder.gateway_order_id, 'gw_order')}
											>
												{copiedKey === 'gw_order' ? 'Copied' : 'Copy'}
											</button>
										{/if}
									</div>
								</div>
								<div class="kv-row">
									<span>Payment ID</span>
									<div class="kv-right">
										<code>{activeOrder.gateway_payment_id || '—'}</code>
										{#if activeOrder.gateway_payment_id}
											<button
												type="button"
												class="copy-btn"
												onclick={() => copyText(activeOrder.gateway_payment_id, 'gw_pay')}
											>
												{copiedKey === 'gw_pay' ? 'Copied' : 'Copy'}
											</button>
										{/if}
									</div>
								</div>
								<div class="kv-row">
									<span>Paid At</span>
									<span>
										{activeOrder.paid_at
											? new Date(activeOrder.paid_at).toLocaleString('en-IN')
											: '—'}
									</span>
								</div>
							</div>

							{#if paymentNotice}
								<div class="notice-strip">{paymentNotice}</div>
							{/if}

							<div class="btn-row">
								<button
									type="button"
									class="btn-soft"
									disabled={!activeOrder.gateway_order_id || syncingPayment || refundingPayment}
									onclick={() => syncOrderPayment(activeOrder.id)}
								>
									{syncingPayment ? 'Syncing…' : 'Sync from Razorpay'}
								</button>
								{#if editForm.paymentStatus === 'paid' && activeOrder.gateway_payment_id}
									<button
										type="button"
										class="btn-danger-soft"
										disabled={refundingPayment || syncingPayment}
										onclick={() => refundOrderPayment(activeOrder.id)}
									>
										{refundingPayment ? 'Refunding…' : 'Refund Payment'}
									</button>
								{/if}
							</div>
						</div>

						<div class="surface-box">
							<div class="surface-head">
								<strong>Items & Delivery</strong>
								<span class="sub-text"
									>{formatCurrency(activeOrder.total_amount, activeOrder.currency)}</span
								>
							</div>
							{#if activeOrder.shipping_address}
								<p class="address-line"><strong>Address:</strong> {activeOrder.shipping_address}</p>
							{/if}
							{#if activeOrder.items?.length}
								<div class="summary-items">
									{#each activeOrder.items as item, i (item.sku || item.title || i)}
										<div class="summary-item">
											{#if item.image_url}
												<img src={item.image_url} alt={item.title} class="thumb-md" />
											{/if}
											<div>
												<div class="strong-text">{item.title} ×{item.quantity}</div>
												<div class="sub-text">
													{[item.spec, item.sku ? `SKU: ${item.sku}` : ''].filter(Boolean).join(' · ')}
												</div>
											</div>
										</div>
									{/each}
								</div>
							{/if}
						</div>
					{:else if activeTab === 'vendors'}
						<div class="two-col">
							<label class="field-group">
								<span>Order Date</span>
								<input class="input-control" type="date" bind:value={editForm.orderDate} />
							</label>
							<label class="field-group">
								<span>Primary Vendor Order ID</span>
								<input
									class="input-control"
									type="text"
									placeholder="e.g. AMZ-408 / FK-9921"
									bind:value={editForm.externalOrderId}
								/>
							</label>
						</div>

						<div class="vendor-cards">
							{#each itemVendorRows as row, idx (row.key)}
								{@const rowVendor = vendors.find((v) => String(v.id) === String(row.vendorId)) ?? null}
								{@const rowFiltered = getFilteredVendors(row.vendorQuery)}
								<div class="vendor-card">
									<div class="vendor-card-top">
										<div class="summary-item">
											{#if row.imageUrl}
												<img src={row.imageUrl} alt={row.itemTitle} class="thumb-sm" />
											{/if}
											<div>
												<div class="strong-text">{row.itemTitle}</div>
												{#if row.itemMeta}
													<div class="sub-text">{row.itemMeta}</div>
												{/if}
											</div>
										</div>
										{#if rowVendor?.mobile}
											<span class="pill">{rowVendor.mobile}</span>
										{/if}
									</div>

									<div class="field-group combo-box" onclick={(e) => e.stopPropagation()}>
										<span>Vendor</span>
										<div class="combo-input-wrap">
											<input
												class="input-control"
												type="text"
												autocomplete="off"
												placeholder="Search vendor…"
												value={row.vendorQuery}
												onfocus={() => {
													itemVendorRows = itemVendorRows.map((r, i) => ({
														...r,
														dropdownOpen: i === idx
													}));
												}}
												oninput={(e) => {
													const val = e.currentTarget.value;
													itemVendorRows = itemVendorRows.map((r, i) => {
														if (i !== idx) return { ...r, dropdownOpen: false };
														const matchedObj = vendors.find(
															(v) => String(v.id) === String(r.vendorId)
														);
														return {
															...r,
															vendorQuery: val,
															vendorId: matchedObj && val === matchedObj.name ? r.vendorId : '',
															dropdownOpen: true
														};
													});
												}}
											/>
											{#if row.vendorId || row.vendorQuery}
												<button
													type="button"
													class="combo-x"
													aria-label="Clear vendor"
													onclick={() => selectRowVendor(idx, null)}
												>
													×
												</button>
											{/if}
										</div>

										{#if row.dropdownOpen}
											<div class="combo-popover" role="listbox">
												<button
													type="button"
													class="combo-item muted"
													onclick={() => selectRowVendor(idx, null)}
												>
													No vendor assigned
												</button>
												{#if rowFiltered.length === 0}
													<div class="combo-empty">No matching vendors</div>
												{:else}
													{#each rowFiltered as vendor (vendor.id)}
														<button
															type="button"
															class="combo-item"
															class:selected={String(vendor.id) === String(row.vendorId)}
															onclick={() => selectRowVendor(idx, vendor)}
														>
															<span>{vendor.name}</span>
															{#if vendor.mobile}
																<span class="sub-text">{vendor.mobile}</span>
															{/if}
														</button>
													{/each}
												{/if}
											</div>
										{/if}
									</div>

									<div class="two-col">
										<label class="field-group">
											<span>Vendor Order ID</span>
											<input
												class="input-control"
												type="text"
												placeholder="e.g. AMZ-408"
												bind:value={row.externalOrderId}
											/>
										</label>
										<label class="field-group">
											<span>Source URL</span>
											<input
												class="input-control"
												type="url"
												placeholder="https://…"
												bind:value={row.sourceUrl}
											/>
										</label>
									</div>
								</div>
							{/each}
						</div>
					{:else}
						{@const notesSummary = buildReadableNotesSummary(editForm.notes, activeOrder)}
						<div class="two-col">
							<label class="field-group">
								<span>Shipping Agent</span>
								<select class="input-control" bind:value={editForm.shippingAgent}>
									<option value="">Select courier</option>
									{#each SHIPPING_AGENTS as agent}
										<option value={agent.value}>{agent.label}</option>
									{/each}
								</select>
							</label>
							<label class="field-group">
								<span>Tracking Number / AWB</span>
								<input
									class="input-control"
									type="text"
									placeholder="AWB / tracking code"
									bind:value={editForm.trackingNumber}
								/>
							</label>
						</div>

						{#if notesSummary.lines.length > 0 || notesSummary.items.length > 0}
							<div class="surface-box">
								<div class="surface-head">
									<strong>Readable Notes Summary</strong>
									<button type="button" class="copy-btn" onclick={handleFormatNotesJson}>
										Format JSON
									</button>
								</div>
								{#if notesSummary.lines.length > 0}
									<div class="readable-lines">
										{#each notesSummary.lines as line}
											<div>{line}</div>
										{/each}
									</div>
								{/if}
								{#if notesSummary.items.length > 0}
									<div class="readable-items">
										{#each notesSummary.items as it}
											<div class="readable-item">
												<div class="strong-text">{it.label}</div>
												{#if it.fields.length > 0}
													<div class="sub-text">{it.fields.join(' · ')}</div>
												{/if}
												{#if it.orderRef}
													<div class="sub-text">Order Ref: {it.orderRef}</div>
												{/if}
												{#if it.mediaNote}
													<div class="sub-text">Media Note: {it.mediaNote}</div>
												{/if}
											</div>
										{/each}
									</div>
								{/if}
							</div>
						{/if}

						<label class="field-group">
							<span>Internal / Print Notes (JSON or text)</span>
							<textarea
								class="input-control notes-box mono-notes"
								rows="10"
								placeholder="Frame size, video link status, WhatsApp confirmation…"
								bind:value={editForm.notes}
							></textarea>
						</label>
					{/if}
				</div>

				<div class="drawer-footer">
					<button
						type="button"
						class="btn-danger-soft"
						disabled={saving || deleting}
						onclick={() => handleDeleteOrder(activeOrder)}
					>
						{deleting ? 'Deleting…' : 'Delete'}
					</button>
					<div class="drawer-footer-right">
						<button type="button" class="btn-soft" onclick={closeDrawer}>Cancel</button>
						<button type="submit" class="btn-primary" disabled={saving || deleting}>
							{saving ? 'Saving…' : 'Save Order'}
						</button>
					</div>
				</div>
			</form>
		</div>
	{/if}
</section>

<style>
	.om-page {
		min-height: 100vh;
		padding: 24px 16px 48px;
		background: #faf7f4;
		color: #1c1e1b;
	}

	.om-shell {
		max-width: 1280px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.om-header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}

	.om-kicker {
		margin: 0 0 2px;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #9e3b24;
	}

	.om-header h1,
	.drawer-top h2 {
		margin: 0;
		font-size: 24px;
		line-height: 1.2;
		font-weight: 700;
	}

	.om-header-actions,
	.btn-row,
	.row-actions,
	.pager-controls,
	.drawer-footer-right {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.kpi-row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 12px;
	}

	.kpi-card {
		background: #ffffff;
		border: 1px solid rgba(28, 30, 27, 0.09);
		border-radius: 14px;
		padding: 14px 16px;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.kpi-card span {
		font-size: 12px;
		color: #676a64;
	}

	.kpi-card strong {
		font-size: 22px;
	}

	.kpi-accent {
		border-color: rgba(185, 45, 21, 0.25);
		background: #fff9f7;
	}

	.filter-bar {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
		background: #ffffff;
		padding: 10px;
		border-radius: 14px;
		border: 1px solid rgba(28, 30, 27, 0.09);
	}

	.search-grow {
		flex: 1 1 260px;
	}

	.status-select {
		min-width: 150px;
	}

	.input-control {
		height: 38px;
		padding: 0 12px;
		border-radius: 10px;
		border: 1px solid rgba(28, 30, 27, 0.16);
		background: #ffffff;
		color: #1c1e1b;
		font-size: 13px;
		width: 100%;
		box-sizing: border-box;
	}

	.notes-box {
		height: auto;
		padding: 10px 12px;
		resize: vertical;
	}

	.mono-notes {
		font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
		font-size: 12px;
		line-height: 1.45;
		white-space: pre;
		overflow-x: auto;
	}

	.readable-lines,
	.readable-items {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 12px;
	}

	.readable-item {
		padding-top: 6px;
		border-top: 1px dashed rgba(28, 30, 27, 0.12);
	}

	.btn-primary,
	.btn-soft,
	.btn-danger-soft,
	.btn-mini {
		border-radius: 10px;
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
		text-decoration: none;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border: 1px solid transparent;
	}

	.btn-primary {
		height: 38px;
		padding: 0 16px;
		background: #c92d14;
		color: #ffffff;
	}

	.btn-soft {
		height: 38px;
		padding: 0 14px;
		background: #f3efe9;
		color: #1c1e1b;
		border-color: rgba(28, 30, 27, 0.12);
	}

	.btn-danger-soft {
		height: 36px;
		padding: 0 14px;
		background: #fff1f0;
		color: #b42318;
		border-color: rgba(180, 35, 24, 0.25);
	}

	.btn-mini {
		height: 30px;
		padding: 0 10px;
		font-size: 12px;
		background: #f3efe9;
		color: #1c1e1b;
	}

	.btn-mini-danger {
		background: #fff1f0;
		color: #b42318;
	}

	.toast-banner {
		padding: 10px 14px;
		border-radius: 12px;
		font-size: 13px;
		font-weight: 500;
	}

	.toast-banner.ok {
		background: #ecfdf3;
		color: #067647;
		border: 1px solid #abefc6;
	}

	.toast-banner.err {
		background: #fef3f2;
		color: #b42318;
		border: 1px solid #fecdca;
	}

	.table-panel {
		background: #ffffff;
		border: 1px solid rgba(28, 30, 27, 0.09);
		border-radius: 16px;
		overflow: hidden;
	}

	.table-scroll {
		overflow-x: auto;
	}

	.orders-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
	}

	.orders-table th,
	.orders-table td {
		padding: 12px 14px;
		border-bottom: 1px solid rgba(28, 30, 27, 0.07);
		vertical-align: top;
		text-align: left;
	}

	.orders-table th {
		font-size: 11px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #676a64;
		background: #fcfbfa;
		white-space: nowrap;
	}

	.sticky-col {
		position: sticky;
		right: 0;
		background: #ffffff;
		box-shadow: -8px 0 12px -10px rgba(28, 30, 27, 0.14);
	}

	.orders-table th.sticky-col {
		background: #fcfbfa;
	}

	.num,
	.right {
		text-align: right;
	}

	.strong-text {
		font-weight: 600;
	}

	.sub-text {
		font-size: 12px;
		color: #676a64;
	}

	.no-margin {
		margin: 0;
	}

	.custom-badge {
		font-size: 11px;
		color: #7c4a2d;
		background: #faf5ee;
		border: 1px solid rgba(211, 162, 93, 0.35);
		border-radius: 6px;
		padding: 2px 7px;
		max-width: 240px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.truncate {
		max-width: 190px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.items-stack,
	.summary-items,
	.vendor-cards {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.item-mini,
	.summary-item {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.item-mini-copy {
		min-width: 0;
		max-width: 240px;
	}

	.item-title-clamp {
		font-weight: 600;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}

	.thumb-sm {
		width: 34px;
		height: 34px;
		border-radius: 8px;
		object-fit: cover;
		flex-shrink: 0;
	}

	.thumb-md {
		width: 44px;
		height: 44px;
		border-radius: 10px;
		object-fit: cover;
		flex-shrink: 0;
	}

	.pill {
		display: inline-flex;
		align-items: center;
		padding: 3px 9px;
		border-radius: 999px;
		font-size: 11px;
		font-weight: 600;
		text-transform: capitalize;
		background: #f3efe9;
		color: #363834;
	}

	.pill-paid,
	.pill-ok {
		background: #ecfdf3;
		color: #067647;
	}

	.pill-refund {
		background: #fef3f2;
		color: #b42318;
	}

	.empty-state {
		text-align: center;
		padding: 32px;
		color: #676a64;
	}

	.pager {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 12px 16px;
		background: #fcfbfa;
	}

	.pager-size {
		width: auto;
		height: 34px;
	}

	.pager-label {
		font-size: 12px;
		color: #676a64;
	}

	.drawer-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(20, 21, 19, 0.42);
		display: flex;
		justify-content: flex-end;
		z-index: 60;
	}

	.drawer-panel {
		width: min(600px, 100vw);
		height: 100%;
		background: #ffffff;
		display: flex;
		flex-direction: column;
		box-shadow: -16px 0 40px rgba(0, 0, 0, 0.16);
	}

	.drawer-top {
		padding: 18px 20px;
		border-bottom: 1px solid rgba(28, 30, 27, 0.08);
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12px;
	}

	.drawer-tabs {
		display: flex;
		gap: 6px;
		padding: 10px 20px;
		border-bottom: 1px solid rgba(28, 30, 27, 0.08);
		background: #fcfbfa;
	}

	.tab-btn {
		padding: 7px 12px;
		border-radius: 999px;
		border: 1px solid transparent;
		background: transparent;
		font-size: 12px;
		font-weight: 600;
		color: #676a64;
		cursor: pointer;
	}

	.tab-btn.active {
		background: #1c1e1b;
		color: #ffffff;
	}

	.drawer-body {
		flex: 1;
		overflow-y: auto;
		padding: 18px 20px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.two-col {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
		gap: 12px;
	}

	.field-group {
		display: flex;
		flex-direction: column;
		gap: 5px;
		font-size: 12px;
		font-weight: 600;
		color: #363834;
	}

	.surface-box,
	.vendor-card {
		border: 1px solid rgba(28, 30, 27, 0.1);
		border-radius: 14px;
		padding: 14px;
		background: #fcfbfa;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.surface-head,
	.vendor-card-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.kv-list {
		display: flex;
		flex-direction: column;
		gap: 8px;
		font-size: 12px;
	}

	.kv-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.kv-row > span:first-child {
		color: #676a64;
	}

	.kv-right {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}

	.kv-right code {
		font-size: 12px;
		background: #f3efe9;
		padding: 2px 7px;
		border-radius: 6px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 280px;
	}

	.link-pill {
		font-size: 11px;
		font-weight: 600;
		color: #2e3b29;
		background: #f3efe9;
		padding: 2px 8px;
		border-radius: 6px;
		text-decoration: none;
		white-space: nowrap;
	}

	.copy-btn {
		border: 1px solid rgba(28, 30, 27, 0.14);
		background: #ffffff;
		border-radius: 6px;
		font-size: 11px;
		padding: 2px 7px;
		cursor: pointer;
	}

	.notice-strip {
		font-size: 12px;
		padding: 8px 10px;
		border-radius: 8px;
		background: #eef4ff;
		color: #1d4ed8;
	}

	.address-line {
		margin: 0;
		font-size: 12px;
		color: #4b4e49;
	}

	.combo-box {
		position: relative;
	}

	.combo-input-wrap {
		position: relative;
		display: flex;
		align-items: center;
	}

	.combo-x {
		position: absolute;
		right: 8px;
		border: none;
		background: transparent;
		font-size: 16px;
		line-height: 1;
		cursor: pointer;
		color: #676a64;
	}

	.combo-popover {
		position: absolute;
		top: calc(100% + 4px);
		left: 0;
		right: 0;
		z-index: 20;
		background: #ffffff;
		border: 1px solid rgba(28, 30, 27, 0.16);
		border-radius: 10px;
		box-shadow: 0 12px 24px rgba(0, 0, 0, 0.12);
		max-height: 200px;
		overflow-y: auto;
	}

	.combo-item {
		width: 100%;
		border: none;
		background: transparent;
		padding: 9px 12px;
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: 13px;
		cursor: pointer;
		text-align: left;
	}

	.combo-item:hover,
	.combo-item.selected {
		background: #f5f1ec;
	}

	.combo-item.muted,
	.combo-empty {
		color: #676a64;
		font-size: 12px;
		padding: 9px 12px;
	}

	.drawer-footer {
		padding: 14px 20px;
		border-top: 1px solid rgba(28, 30, 27, 0.08);
		background: #ffffff;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
</style>