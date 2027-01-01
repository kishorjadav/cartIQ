<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { cubicOut } from 'svelte/easing';
	import { flip } from 'svelte/animate';
	import { fade, fly, slide } from 'svelte/transition';
	import Header from '$lib/components/Header.svelte';
	import { region as regionStore } from '$lib/region.js';
	import { FALLBACK_PRODUCT_IMAGE, formatMoney } from '$lib/catalog/productCard.js';

	let { data = {} } = $props();

	const STORAGE_KEY = 'tol_cart';
	const SAVED_KEY = 'tol_saved_items';
	const CHECKOUT_DRAFT_KEY = 'tol_checkout_draft';
	const FREE_DELIVERY_MIN_INR = 600;
	const FREE_DELIVERY_MIN_USD = 25;
	const WHATSAPP_NUMBER = '919008527266';

	const COLOR_SWATCHES = {
		black: '#1C1E1B',
		charcoal: '#374151',
		white: '#F9FAFB',
		cream: '#F5EFE6',
		beige: '#D6C7B2',
		brown: '#7C4A2D',
		tan: '#B58963',
		navy: '#1E3A5F',
		blue: '#2563EB',
		green: '#2F6F4E',
		olive: '#556B2F',
		red: '#B91C1C',
		gold: '#C59B27',
		silver: '#9CA3AF',
		grey: '#6B7280',
		gray: '#6B7280'
	};

	let items = $state([]);
	let savedItems = $state([]);
	let buyerFieldsByProduct = $state(data?.buyerFieldsByProduct ?? {});
	let expandedKeys = $state({});
	let editingCustomKey = $state(null);
	let editDraft = $state({ orderRef: '', mediaNote: '', customFields: {} });
	let brokenImageKeys = $state({});
	let loaded = $state(false);
	let promoCode = $state('');
	let promoApplied = $state(false);
	let promoMessage = $state('');
	let orderNote = $state('');
	let toast = $state('');

	const activeRegion = $derived($regionStore === 'US' ? 'US' : 'IN');

	const totalQty = $derived(
		items.reduce((sum, item) => sum + Math.max(1, Number(item?.qty) || 1), 0)
	);

	const subtotal = $derived(
		items.reduce((sum, item) => {
			const unit = Number(item?.unitPrice ?? item?.price ?? 0);
			const qty = Math.max(1, Number(item?.qty) || 1);
			return sum + (Number.isFinite(unit) ? unit * qty : 0);
		}, 0)
	);

	const freeDeliveryThreshold = $derived(
		activeRegion === 'US' ? FREE_DELIVERY_MIN_USD : FREE_DELIVERY_MIN_INR
	);
	const qualifiesForFreeDelivery = $derived(items.length > 0 && subtotal > freeDeliveryThreshold);
	const amountShortForFreeDelivery = $derived(
		Math.max(0, freeDeliveryThreshold + 1 - subtotal)
	);
	const shippingFee = $derived(
		items.length === 0 || qualifiesForFreeDelivery ? 0 : activeRegion === 'US' ? 12 : 99
	);
	const discountAmount = $derived(promoApplied ? Math.round(subtotal * 0.1) : 0);
	const grandTotal = $derived(Math.max(0, subtotal - discountAmount + shippingFee));

	function showToast(msg) {
		toast = msg;
		setTimeout(() => {
			if (toast === msg) toast = '';
		}, 2600);
	}

	function emitCartUpdated() {
		if (typeof window !== 'undefined') {
			window.dispatchEvent(new CustomEvent('tol:cart-updated'));
		}
	}

	function isValidUrl(val) {
		return /^https?:\/\/\S+$/i.test(String(val ?? '').trim());
	}

	function isRenderableImageSrc(val) {
		const s = String(val ?? '').trim();
		if (!s) return false;
		if (/^data:image\//i.test(s)) return true;
		if (/^blob:/i.test(s)) return true;
		if (/^https?:\/\//i.test(s) && !/drive\.google\.com/i.test(s)) return true;
		if (s.startsWith('/')) return true;
		return false;
	}

	function toImageList(val) {
		if (Array.isArray(val)) {
			return val.map((v) => String(v ?? '').trim()).filter(Boolean);
		}
		const s = String(val ?? '').trim();
		return s ? [s] : [];
	}

	function isImageValue(val) {
		if (Array.isArray(val)) {
			return val.some((v) => isImageValue(v));
		}
		const s = String(val ?? '').trim();
		if (!s) return false;
		if (/^data:image\//i.test(s)) return true;
		if (/^blob:/i.test(s)) return true;
		if (/\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(s)) return true;
		return false;
	}

	function getProductFieldDefs(item) {
		const bySlug = item?.slug ? buyerFieldsByProduct?.[item.slug] : null;
		const byId = item?.id != null ? buyerFieldsByProduct?.[String(item.id)] : null;
		return Array.isArray(bySlug) ? bySlug : Array.isArray(byId) ? byId : [];
	}

	function normalizeKey(k) {
		return String(k ?? '')
			.trim()
			.toLowerCase()
			.replace(/[-_\s]+/g, '');
	}

	function getFieldDef(item, key) {
		const defs = getProductFieldDefs(item);
		const target = normalizeKey(key);
		const matched = defs.find((d) => normalizeKey(d?.key) === target);
		if (matched) return matched;

		const snapLabel = item?.customFieldLabels?.[key];
		if (snapLabel) {
			return { key, label: String(snapLabel), type: 'text', multiple: false };
		}
		return null;
	}

	function formatFieldLabel(key, item = null) {
		const def = getFieldDef(item, key);
		if (def?.label) return String(def.label).trim();
		return String(key ?? '').replace(/[-_]+/g, ' ').trim();
	}

	function isImageField(item, key, val) {
		const def = getFieldDef(item, key);
		if (def?.type === 'image') return true;
		return isImageValue(val);
	}

	function isVideoOrLinkField(item, key, val) {
		const def = getFieldDef(item, key);
		if (def?.type === 'video' || def?.type === 'link') return true;
		return isValidUrl(val);
	}

	function isMultilineField(item, key) {
		const def = getFieldDef(item, key);
		return def?.type === 'note' || def?.type === 'textarea';
	}

	function formatCustomEntries(customFields) {
		if (!customFields || typeof customFields !== 'object') return [];
		return Object.entries(customFields).filter(([, val]) => {
			if (Array.isArray(val)) return val.some((v) => String(v ?? '').trim() !== '');
			return String(val ?? '').trim() !== '';
		});
	}

	function isCustomItem(item) {
		return Boolean(
			item?.isCustomizable ||
				item?.linkedVideoEnabled ||
				item?.orderRef ||
				item?.mediaNote ||
				formatCustomEntries(item?.customFields).length > 0
		);
	}

	function hasMediaAttached(item) {
		if (isValidUrl(item?.mediaNote) || isImageValue(item?.mediaNote)) return true;
		return Object.entries(item?.customFields ?? {}).some(([k, v]) => {
			if (Array.isArray(v)) return v.length > 0;
			const val = String(v ?? '').trim();
			if (!val) return false;
			if (isImageField(item, k, val)) return true;
			return isVideoOrLinkField(item, k, val);
		});
	}

	function buildMergeKey(entry) {
		const sortedCustom = {};
		if (entry?.customFields && typeof entry.customFields === 'object') {
			for (const k of Object.keys(entry.customFields).sort()) {
				const rawVal = entry.customFields[k];
				sortedCustom[k] = Array.isArray(rawVal)
					? rawVal.map((v) => String(v ?? '').trim()).filter(Boolean)
					: String(rawVal ?? '').trim();
			}
		}
		return [
			String(entry?.id ?? entry?.slug ?? entry?.title ?? '').trim().toLowerCase(),
			String(entry?.variantId ?? '').trim().toLowerCase(),
			String(entry?.color ?? '').trim().toLowerCase(),
			String(entry?.size ?? '').trim().toLowerCase(),
			String(entry?.orderRef ?? '').trim().toLowerCase(),
			String(entry?.mediaNote ?? '').trim().toLowerCase(),
			JSON.stringify(sortedCustom)
		].join('::');
	}

	function consolidateItems(raw) {
		if (!Array.isArray(raw)) return [];
		const map = new Map();

		for (let idx = 0; idx < raw.length; idx++) {
			const entry = raw[idx];
			if (!entry || typeof entry !== 'object') continue;

			const qty = Math.max(1, Math.min(99, Number(entry.qty) || 1));
			const unitPrice = Math.max(0, Number(entry.unitPrice ?? entry.price ?? 0) || 0);
			const normalized = {
				id: entry.id ?? null,
				variantId: entry.variantId ?? null,
				sku: entry.sku ?? entry.variantSku ?? null,
				slug: entry.slug ?? '',
				title: entry.title ?? entry.name ?? 'Untitled piece',
				brand: entry.brand ?? 'The Order Loft',
				category: entry.category ?? entry.category_name ?? null,
				href: entry.href ?? (entry.slug ? `/products/${entry.slug}` : '/home'),
				color: entry.color ?? null,
				size: entry.size ?? null,
				qty,
				unitPrice,
				image: entry.image || FALLBACK_PRODUCT_IMAGE,
				region: entry.region === 'US' ? 'US' : 'IN',
				isCustomizable: Boolean(entry.isCustomizable ?? entry.is_customizable),
				linkedVideoEnabled: Boolean(entry.linkedVideoEnabled ?? entry.linked_video_enabled),
				orderRef: entry.orderRef ?? '',
				mediaNote: entry.mediaNote ?? '',
				customFields:
					entry.customFields && typeof entry.customFields === 'object' ? entry.customFields : {},
				customFieldLabels:
					entry.customFieldLabels && typeof entry.customFieldLabels === 'object'
						? entry.customFieldLabels
						: {}
			};

			const key = buildMergeKey(normalized);
			const existing = map.get(key);
			if (existing) {
				existing.qty = Math.min(99, existing.qty + normalized.qty);
				if (!existing.sku && normalized.sku) existing.sku = normalized.sku;
				if (!existing.category && normalized.category) existing.category = normalized.category;
			} else {
				map.set(key, { ...normalized, _key: key, _uid: `${key}-${idx}` });
			}
		}

		return [...map.values()];
	}

	function persistCart(nextItems, { writeStorage = true } = {}) {
		const previousItems = items;
		const merged = consolidateItems(nextItems);
		items = merged;

		if (writeStorage) {
			try {
				localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
				emitCartUpdated();
				return true;
			} catch {
				items = previousItems;
				showToast('Storage quota exceeded — use smaller images or URLs');
				return false;
			}
		}
		return true;
	}

	function persistSaved(nextSaved) {
		savedItems = nextSaved;
		try {
			localStorage.setItem(SAVED_KEY, JSON.stringify(nextSaved));
		} catch {
			// ignore storage errors
		}
	}

	async function syncBuyerFieldsFromDb(currentItems) {
		const refs = [
			...new Set(
				(currentItems ?? [])
					.flatMap((it) => [it?.slug, it?.id != null ? String(it.id) : ''])
					.map((v) => String(v ?? '').trim())
					.filter(Boolean)
			)
		];
		if (refs.length === 0) return;

		try {
			const res = await fetch('/api/cart/buyer-fields', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ refs })
			});
			if (!res.ok) return;
			const payload = await res.json();
			if (payload?.fieldsByRef && typeof payload.fieldsByRef === 'object') {
				buyerFieldsByProduct = { ...buyerFieldsByProduct, ...payload.fieldsByRef };
			}
		} catch {
			// keep existing DB definitions if offline
		}
	}

	onMount(() => {
		try {
			const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
			const hadDuplicates = Array.isArray(parsed) && parsed.length > consolidateItems(parsed).length;
			persistCart(parsed, { writeStorage: hadDuplicates });
		} catch {
			items = [];
		}

		try {
			const savedParsed = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]');
			savedItems = Array.isArray(savedParsed) ? savedParsed : [];
		} catch {
			savedItems = [];
		}

		loaded = true;
		syncBuyerFieldsFromDb(items);
	});

	function updateQty(index, delta) {
		const next = items.map((item, i) => {
			if (i !== index) return item;
			const updated = Math.max(1, Math.min(99, (Number(item.qty) || 1) + delta));
			return { ...item, qty: updated };
		});
		persistCart(next);
	}

	function removeItem(index) {
		const target = items[index];
		if (target && editingCustomKey === target._key) editingCustomKey = null;
		const next = items.filter((_, i) => i !== index);
		persistCart(next);
		showToast('Removed from bag');
	}

	function startEditCustom(item) {
		editingCustomKey = item._key;
		const clonedFields = {};
		const defs = getProductFieldDefs(item);
		const savedEntries = Object.entries(item.customFields ?? {});

		if (defs.length === 0) {
			for (const [k, v] of savedEntries) {
				clonedFields[k] = Array.isArray(v) ? [...v] : v;
			}
			editDraft = {
				orderRef: item.orderRef ?? '',
				mediaNote: item.mediaNote ?? '',
				customFields: clonedFields
			};
			return;
		}

		const usedSavedIndices = new Set();

		for (const def of defs) {
			if (!def?.key) continue;
			const defNorm = normalizeKey(def.key);
			const matchIdx = savedEntries.findIndex(
				([k], idx) => !usedSavedIndices.has(idx) && normalizeKey(k) === defNorm
			);
			if (matchIdx !== -1) {
				usedSavedIndices.add(matchIdx);
				const v = savedEntries[matchIdx][1];
				clonedFields[def.key] = Array.isArray(v) ? [...v] : (v ?? '');
			}
		}

		for (const def of defs) {
			if (!def?.key || def.key in clonedFields) continue;

			const matchIdx = savedEntries.findIndex(([k, v], idx) => {
				if (usedSavedIndices.has(idx)) return false;
				const kNorm = normalizeKey(k);
				const isPositional = /^field\d+$/.test(kNorm);
				if (!isPositional) return false;
				if (def.type === 'image') return isImageValue(v);
				return !isImageValue(v);
			});

			if (matchIdx !== -1) {
				usedSavedIndices.add(matchIdx);
				const v = savedEntries[matchIdx][1];
				clonedFields[def.key] = Array.isArray(v) ? [...v] : (v ?? '');
			} else {
				clonedFields[def.key] = def.type === 'image' ? [] : '';
			}
		}

		for (const [k, v] of savedEntries) {
			const kNorm = normalizeKey(k);
			const alreadyMapped = Object.keys(clonedFields).some((dk) => normalizeKey(dk) === kNorm);
			if (!alreadyMapped && !/^field\d+$/.test(kNorm)) {
				clonedFields[k] = Array.isArray(v) ? [...v] : v;
			}
		}

		editDraft = {
			orderRef: item.orderRef ?? '',
			mediaNote: item.mediaNote ?? '',
			customFields: clonedFields
		};
	}

	function compressImageFile(file) {
		return new Promise((resolve) => {
			const reader = new FileReader();
			reader.onerror = () => resolve(null);
			reader.onload = () => {
				const dataUrl = typeof reader.result === 'string' ? reader.result : null;
				if (!dataUrl) return resolve(null);

				const img = new Image();
				img.onerror = () => resolve(dataUrl);
				img.onload = () => {
					const maxDim = 900;
					const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
					const canvas = document.createElement('canvas');
					canvas.width = Math.max(1, Math.round(img.width * scale));
					canvas.height = Math.max(1, Math.round(img.height * scale));
					const ctx = canvas.getContext('2d');
					if (!ctx) return resolve(dataUrl);
					ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
					const compressed = canvas.toDataURL('image/jpeg', 0.72);
					resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
				};
				img.src = dataUrl;
			};
			reader.readAsDataURL(file);
		});
	}

	function handleDraftImageUpload(fieldKey, event) {
		const files = Array.from(event.currentTarget?.files ?? []);
		if (files.length === 0) return;

		const validFiles = files.filter((file) => {
			if (!file.type.startsWith('image/')) {
				showToast('Only image files are supported');
				return false;
			}
			if (file.size > 6 * 1024 * 1024) {
				showToast(`${file.name} is over 6 MB`);
				return false;
			}
			return true;
		});

		if (validFiles.length === 0) return;

		Promise.all(validFiles.map((file) => compressImageFile(file))).then((results) => {
			const uploaded = results.filter(Boolean);
			if (uploaded.length === 0) return;

			const existing = toImageList(editDraft.customFields[fieldKey]).filter((v) =>
				isRenderableImageSrc(v)
			);
			const nextList = [...existing, ...uploaded];

			editDraft = {
				...editDraft,
				customFields: {
					...editDraft.customFields,
					[fieldKey]: nextList.length === 1 ? nextList[0] : nextList
				}
			};
			showToast(`${uploaded.length} image${uploaded.length === 1 ? '' : 's'} attached`);
		});

		event.currentTarget.value = '';
	}

	function removeDraftSingleImage(fieldKey, imgIndex) {
		const list = toImageList(editDraft.customFields[fieldKey]).filter((_, i) => i !== imgIndex);
		editDraft = {
			...editDraft,
			customFields: {
				...editDraft.customFields,
				[fieldKey]: list.length === 0 ? '' : list.length === 1 ? list[0] : list
			}
		};
	}

	function removeDraftField(fieldKey) {
		editDraft = {
			...editDraft,
			customFields: {
				...editDraft.customFields,
				[fieldKey]: ''
			}
		};
	}

	function saveEditCustom(index) {
		const next = items.map((item, i) => {
			if (i !== index) return item;
			const defs = getProductFieldDefs(item);
			const cleaned = {};

			for (const [k, v] of Object.entries(editDraft.customFields ?? {})) {
				const kNorm = normalizeKey(k);
				const hasDef = defs.some((d) => normalizeKey(d?.key) === kNorm);
				if (defs.length > 0 && !hasDef && /^field\d+$/.test(kNorm)) {
					continue;
				}
				cleaned[k] = Array.isArray(v) ? v.filter(Boolean) : v;
			}

			return {
				...item,
				orderRef: String(editDraft.orderRef ?? '').trim(),
				mediaNote: String(editDraft.mediaNote ?? '').trim(),
				customFields: cleaned
			};
		});

		const saved = persistCart(next);
		if (saved) {
			editingCustomKey = null;
			showToast('Custom details updated');
		}
	}

	function markImageBroken(itemKey, fieldKey, imgIdx = 0) {
		brokenImageKeys = { ...brokenImageKeys, [`${itemKey}::${fieldKey}::${imgIdx}`]: true };
	}

	function moveToSaved(index) {
		const target = items[index];
		if (!target) return;
		const exists = savedItems.some((s) => buildMergeKey(s) === target._key);
		if (!exists) {
			persistSaved([target, ...savedItems]);
		}
		persistCart(items.filter((_, i) => i !== index));
		showToast('Saved for later');
	}

	function moveBackToBag(savedIdx) {
		const target = savedItems[savedIdx];
		if (!target) return;
		persistCart([...items, { ...target, qty: 1 }]);
		persistSaved(savedItems.filter((_, i) => i !== savedIdx));
		showToast('Moved to bag');
	}

	function toggleDetails(key) {
		expandedKeys = { ...expandedKeys, [key]: !expandedKeys[key] };
	}

	function clearCart() {
		persistCart([]);
		promoApplied = false;
		promoMessage = '';
		orderNote = '';
		editingCustomKey = null;
	}

	function applyPromo(e) {
		e?.preventDefault();
		const code = promoCode.trim().toUpperCase();
		if (!code) {
			promoMessage = 'Enter a code to apply.';
			return;
		}
		if (code === 'LOFT10' || code === 'MEMORIES10') {
			promoApplied = true;
			promoMessage = `${code} applied · 10% off subtotal`;
		} else {
			promoApplied = false;
			promoMessage = 'Try LOFT10 for 10% off.';
		}
	}

	function proceedToCheckout() {
		if (items.length === 0) return;

		try {
			const itemsWithFieldDefs = items.map((item) => ({
				...item,
				buyerFieldsSnapshot: getProductFieldDefs(item)
			}));
			localStorage.setItem(
				CHECKOUT_DRAFT_KEY,
				JSON.stringify({
					region: activeRegion,
					promoCode: promoApplied ? promoCode.trim().toUpperCase() : null,
					discountAmount,
					orderNote: orderNote.trim(),
					subtotal,
					shippingFee,
					grandTotal,
					items: itemsWithFieldDefs
				})
			);
		} catch {
			// ignore storage errors
		}

		if (!data?.user) {
			goto('/login?next=/checkout');
			return;
		}

		goto('/checkout');
	}

	function getSwatchHex(colorName) {
		if (!colorName) return null;
		return COLOR_SWATCHES[String(colorName).trim().toLowerCase()] ?? null;
	}
</script>

<Header spacer={true} cartCount={totalQty} />

{#if toast}
	<div
		in:fly={{ y: 16, duration: 200, easing: cubicOut }}
		out:fade={{ duration: 150 }}
		class="fixed right-5 bottom-44 z-50 rounded-full bg-[#2E3B29] px-4 py-2 text-xs font-medium text-[#FAF5EE] shadow-[0_12px_28px_rgba(30,37,26,0.28)] md:bottom-6"
	>
		{toast}
	</div>
{/if}

<main class="mx-auto w-full max-w-[1340px] overflow-x-clip bg-[#FAF5EE] px-3.5 pt-5 pb-48 text-[#1E251A] sm:px-6 md:px-10 md:pt-7 md:pb-16">
	<div class="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-[#1E251A]/[0.07] pb-4">
		<div class="min-w-0">
			<div class="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#4E5C46]">
				<span class="inline-block h-1.5 w-1.5 rounded-full bg-[#D3A25D]"></span>
				<span>The Order Loft Bag</span>
			</div>
			<h1 class="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#1E251A] sm:text-3xl md:text-[2.35rem]">
				Your <span class="font-normal text-[#4E5C46]">Cart</span>
			</h1>
		</div>

		<div class="flex shrink-0 items-center gap-2">
			<span class="rounded-full bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium text-[#1E251A] shadow-[0_2px_10px_rgba(30,37,26,0.04)] tabular-nums">
				{items.length} {items.length === 1 ? 'item' : 'items'} · {totalQty} units
			</span>
			{#if items.length > 0}
				<button
					type="button"
					onclick={clearCart}
					class="cursor-pointer rounded-full bg-[#D6AF91]/25 px-3.5 py-1.5 text-xs font-medium text-[#2E3B29] transition hover:bg-[#D6AF91]/45"
				>
					Clear
				</button>
			{/if}
		</div>
	</div>

	{#if !loaded}
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.38fr)_minmax(320px,0.62fr)]">
			<div class="h-64 animate-pulse rounded-[28px] bg-[#FFFFFF]/75"></div>
			<div class="h-64 animate-pulse rounded-[28px] bg-[#FFFFFF]/75"></div>
		</div>
	{:else if items.length === 0}
		<div
			in:fade={{ duration: 180 }}
			class="rounded-[28px] bg-[#FFFFFF] p-10 text-center shadow-[0_12px_36px_-18px_rgba(30,37,26,0.12)]"
		>
			<p class="text-2xl font-semibold tracking-[-0.02em] text-[#1E251A]">Your cart is currently empty</p>
			<p class="mx-auto mt-2 max-w-md text-sm text-[#4E5C46]">
				Select a color and size on any product page and hit <strong class="font-semibold text-[#2E3B29]">Buy Now</strong> to list it here.
			</p>
			<button
				type="button"
				onclick={() => goto('/home')}
				class="mt-6 cursor-pointer rounded-full bg-[#2E3B29] px-6 py-3 text-xs font-semibold text-[#FAF5EE] shadow-[0_10px_24px_-10px_rgba(46,59,41,0.5)] transition hover:bg-[#4E5C46]"
			>
				Explore Catalog
			</button>
		</div>
	{:else}
		<div class="mb-5 rounded-2xl bg-[#FFFFFF] px-4 py-3.5 text-xs text-[#1E251A] shadow-[0_4px_20px_rgba(30,37,26,0.04)]">
			<div class="flex flex-wrap items-center justify-between gap-2">
				{#if qualifiesForFreeDelivery}
					<span class="font-semibold text-[#2E3B29]">✓ Free Delivery unlocked</span>
				{:else}
					<span class="text-[#4E5C46]">
						Add <strong class="font-semibold text-[#1E251A] tabular-nums">{formatMoney(amountShortForFreeDelivery, activeRegion)}</strong> more for Free Delivery (over {formatMoney(freeDeliveryThreshold, activeRegion)})
					</span>
				{/if}
				<span class="font-medium text-[#4E5C46] tabular-nums">
					{Math.min(100, Math.round((subtotal / freeDeliveryThreshold) * 100))}%
				</span>
			</div>
			<div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E9E3D6]">
				<div
					class="h-full rounded-full bg-[#2E3B29] transition-all duration-300"
					style="width: {Math.min(100, Math.round((subtotal / freeDeliveryThreshold) * 100))}%"
				></div>
			</div>
		</div>

		<div class="grid w-full grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.38fr)_minmax(320px,0.62fr)] lg:items-start lg:gap-8">
			<section class="min-w-0 space-y-3 sm:space-y-3.5">
				{#each items as item, idx (item._key)}
					{@const lineTotal = item.unitPrice * item.qty}
					{@const swatch = getSwatchHex(item.color)}
					{@const isExpanded = Boolean(expandedKeys[item._key])}
					{@const customEntries = formatCustomEntries(item.customFields)}
					{@const showCustomBlock = isCustomItem(item)}
					{@const isEditing = editingCustomKey === item._key}

					<article
						animate:flip={{ duration: 280, easing: cubicOut }}
						in:fly={{ y: 14, duration: 280, delay: Math.min(idx * 45, 240), easing: cubicOut }}
						out:fly={{ x: 24, duration: 200, easing: cubicOut }}
						class="cart-card min-w-0 overflow-hidden rounded-[24px] bg-[#FFFFFF] p-3.5 shadow-[0_10px_28px_-20px_rgba(30,37,26,0.14)] transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-20px_rgba(30,37,26,0.2)] sm:rounded-[28px] sm:p-4"
					>
						<div class="flex min-w-0 items-start gap-3.5 sm:gap-4">
							<a
								href={item.href || '/home'}
								class="group relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-[#FAF5EE] sm:h-24 sm:w-24"
							>
								<img
									src={item.image || FALLBACK_PRODUCT_IMAGE}
									alt={item.title}
									referrerpolicy="no-referrer"
									onerror={(e) => {
										const img = e.currentTarget;
										if (img.dataset.fallbackApplied !== '1') {
											img.dataset.fallbackApplied = '1';
											img.src = FALLBACK_PRODUCT_IMAGE;
										}
									}}
									class="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
								/>
							</a>

							<div class="min-w-0 flex-1">
								<div class="flex items-start justify-between gap-2">
									<div class="min-w-0 flex-1">
										<a
											href={item.href || '/home'}
											class="block overflow-hidden capitalize text-ellipsis whitespace-nowrap text-lg font-semibold leading-snug tracking-[-0.015em] text-[#1E251A] no-underline transition hover:text-[#2E3B29] sm:text-[1.25rem]"
											title={item.title}
										>
											{item.title}
										</a>
										<p class="mt-0.5 text-xs text-[#4E5C46] tabular-nums">
											Price Per 1: <strong class="font-semibold text-[#1E251A]">{formatMoney(item.unitPrice, activeRegion)}</strong>
										</p>
									</div>

									<button
										type="button"
										onclick={() => removeItem(idx)}
										aria-label="Remove item"
										title="Remove item"
										class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#4E5C46] transition duration-150 hover:bg-[#D6AF91]/30 hover:text-[#1E251A] active:scale-90"
									>
										<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
											<path d="M3 6h18" />
											<path d="M8 6V4h8v2" />
											<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
											<path d="M10 11v6" />
											<path d="M14 11v6" />
										</svg>
									</button>
								</div>

								<div class="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
									{#if item.isCustomizable}
										<span class="rounded-full bg-[#2E3B29] px-2.5 py-0.5 font-semibold text-[#FAF5EE]">
											Custom
										</span>
									{/if}
									{#if item.color}
										<span class="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5EE] px-2.5 py-0.5 font-medium capitalize text-[#1E251A]">
											{#if swatch}
												<span class="h-2 w-2 rounded-full shadow-[inset_0_0_0_1px_rgba(30,37,26,0.2)]" style="background-color: {swatch}"></span>
											{/if}
											{item.color}
										</span>
									{/if}
									{#if item.size}
										<span class="rounded-full bg-[#FAF5EE] px-2.5 py-0.5 font-medium text-[#1E251A]">
											{item.size}
										</span>
									{/if}
									<button
										type="button"
										onclick={() => toggleDetails(item._key)}
										class="cursor-pointer rounded-full px-2 py-0.5 font-medium text-[#4E5C46] transition hover:bg-[#FAF5EE] hover:text-[#1E251A]"
									>
										{isExpanded ? 'Hide details' : 'Details'}
									</button>
									<button
										type="button"
										onclick={() => moveToSaved(idx)}
										class="cursor-pointer rounded-full px-2 py-0.5 font-medium text-[#4E5C46] transition hover:bg-[#FAF5EE] hover:text-[#1E251A]"
									>
										Save
									</button>
								</div>

								<div class="mt-3 flex items-center justify-between gap-3">
									<div class="flex h-8 items-center rounded-full bg-[#FAF5EE] px-1">
										<button
											type="button"
											onclick={() => updateQty(idx, -1)}
											aria-label="Decrease quantity"
											class="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-xs font-semibold text-[#1E251A] transition hover:bg-[#E9E3D6] active:scale-85"
										>
											−
										</button>
										{#key item.qty}
											<span
												in:fly={{ y: -6, duration: 160, easing: cubicOut }}
												class="w-8 text-center text-xs font-bold tabular-nums text-[#1E251A]"
											>
												{item.qty}
											</span>
										{/key}
										<button
											type="button"
											onclick={() => updateQty(idx, 1)}
											aria-label="Increase quantity"
											class="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-xs font-semibold text-[#1E251A] transition hover:bg-[#E9E3D6] active:scale-85"
										>
											+
										</button>
									</div>

									{#key lineTotal}
										<p
											in:fade={{ duration: 160 }}
											class="shrink-0 text-lg font-bold text-[#1E251A] tabular-nums sm:text-xl"
										>
											{formatMoney(lineTotal, activeRegion)}
										</p>
									{/key}
								</div>
							</div>
						</div>

						{#if showCustomBlock}
							<div
								transition:slide={{ duration: 200, easing: cubicOut }}
								class="mt-3 rounded-2xl bg-[#FAF5EE] p-3 text-[11px] text-[#4E5C46]"
							>
								<div class="mb-2 flex items-center justify-between gap-2">
									<span class="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#4E5C46]">
										Custom Order Details
									</span>
									{#if isEditing}
										<div class="flex items-center gap-1.5">
											<button
												type="button"
												onclick={() => (editingCustomKey = null)}
												class="cursor-pointer rounded-full px-2.5 py-0.5 text-[10px] font-medium text-[#4E5C46] hover:bg-[#E9E3D6]"
											>
												Cancel
											</button>
											<button
												type="button"
												onclick={() => saveEditCustom(idx)}
												class="cursor-pointer rounded-full bg-[#2E3B29] px-3 py-0.5 text-[10px] font-semibold text-[#FAF5EE]"
											>
												Save
											</button>
										</div>
									{:else}
										<button
											type="button"
											onclick={() => startEditCustom(item)}
											class="cursor-pointer font-semibold text-[#2E3B29] underline decoration-[#D6AF91] decoration-2 underline-offset-4 hover:opacity-80"
										>
											Edit details
										</button>
									{/if}
								</div>

								{#if isEditing}
									<div class="space-y-2.5">
										{#each Object.keys(editDraft.customFields) as fieldKey}
											{@const fieldVal = editDraft.customFields[fieldKey]}
											{@const def = getFieldDef(item, fieldKey)}
											{@const label = formatFieldLabel(fieldKey, item)}
											{@const imgList = toImageList(fieldVal)}
											{#if isImageField(item, fieldKey, fieldVal)}
												<div class="rounded-xl bg-[#FFFFFF] p-2.5 shadow-[0_1px_6px_rgba(30,37,26,0.04)]">
													<div class="mb-2 flex items-center justify-between gap-2">
														<span class="text-[10px] font-semibold uppercase tracking-wide text-[#4E5C46]">
															{label} ({imgList.length})
														</span>
														{#if imgList.length > 0}
															<button
																type="button"
																onclick={() => removeDraftField(fieldKey)}
																class="cursor-pointer text-[10px] font-semibold text-[#2E3B29] underline underline-offset-2"
															>
																Clear all
															</button>
														{/if}
													</div>

													{#if imgList.length > 0}
														<div class="mb-2.5 flex flex-wrap gap-2">
															{#each imgList as src, imgIdx (`${fieldKey}-${imgIdx}`)}
																{@const canRender =
																	isRenderableImageSrc(src) &&
																	!brokenImageKeys[`${item._key}::${fieldKey}::${imgIdx}`]}
																<div class="relative h-14 w-14 overflow-hidden rounded-lg bg-[#FAF5EE]">
																	{#if canRender}
																		<img
																			{src}
																			alt={`${label} ${imgIdx + 1}`}
																			onerror={() => markImageBroken(item._key, fieldKey, imgIdx)}
																			class="h-full w-full object-cover"
																		/>
																	{:else}
																		<div
																			title={src}
																			class="flex h-full w-full items-center justify-center text-[#4E5C46]/60"
																		>
																			<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
																				<rect x="3" y="3" width="18" height="18" rx="3" />
																				<circle cx="8.5" cy="8.5" r="1.5" />
																				<path d="M21 15l-5-5L5 21" />
																			</svg>
																		</div>
																	{/if}
																	<button
																		type="button"
																		aria-label="Remove image"
																		onclick={() => removeDraftSingleImage(fieldKey, imgIdx)}
																		class="absolute top-0.5 right-0.5 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full bg-[#1E251A]/80 text-[10px] leading-none text-[#FAF5EE] hover:bg-[#2E3B29]"
																	>
																		×
																	</button>
																</div>
															{/each}
														</div>
														{#if imgList.some((src) => !isRenderableImageSrc(src))}
															<p class="mb-2 text-[10px] text-[#4E5C46]">
																Saved filename only (no URL/data): {imgList.filter((src) => !isRenderableImageSrc(src)).join(', ')}
															</p>
														{/if}
													{/if}

													<label class="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FAF5EE] px-3 py-1.5 text-[11px] font-semibold text-[#2E3B29] transition hover:bg-[#E9E3D6]">
														<input
															type="file"
															accept="image/*"
															multiple={def?.multiple !== false}
															class="sr-only"
															onchange={(e) => handleDraftImageUpload(fieldKey, e)}
														/>
														{def?.multiple === false && imgList.length > 0 ? 'Replace Image' : '+ Add Images'}
													</label>
												</div>
											{:else if isMultilineField(item, fieldKey)}
												<label class="block">
													<span class="mb-0.5 block text-[10px] font-semibold text-[#4E5C46]">
														{label}
													</span>
													<textarea
														rows="2"
														bind:value={editDraft.customFields[fieldKey]}
														class="w-full resize-none rounded-xl border border-[#1E251A]/[0.09] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#1E251A] outline-none focus:border-[#2E3B29]"
													></textarea>
												</label>
											{:else}
												<label class="block">
													<span class="mb-0.5 block text-[10px] font-semibold text-[#4E5C46]">
														{label}
													</span>
													<input
														type={def?.type === 'video' || def?.type === 'link' ? 'url' : 'text'}
														bind:value={editDraft.customFields[fieldKey]}
														class="w-full rounded-xl border border-[#1E251A]/[0.09] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#1E251A] outline-none focus:border-[#2E3B29]"
													/>
												</label>
											{/if}
										{/each}

										{#if editDraft.orderRef !== '' || Object.keys(editDraft.customFields).length === 0}
											<label class="block">
												<span class="mb-0.5 block text-[10px] font-semibold text-[#4E5C46]">
													Order Reference
												</span>
												<input
													type="text"
													bind:value={editDraft.orderRef}
													class="w-full rounded-xl border border-[#1E251A]/[0.09] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#1E251A] outline-none focus:border-[#2E3B29]"
												/>
											</label>
										{/if}
										{#if editDraft.mediaNote !== '' || Object.keys(editDraft.customFields).length === 0}
											<label class="block">
												<span class="mb-0.5 block text-[10px] font-semibold text-[#4E5C46]">
													Media Note
												</span>
												<input
													type="text"
													bind:value={editDraft.mediaNote}
													class="w-full rounded-xl border border-[#1E251A]/[0.09] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#1E251A] outline-none focus:border-[#2E3B29]"
												/>
											</label>
										{/if}
									</div>
								{:else}
									<div class="space-y-1.5">
										{#if item.orderRef}
											<p class="break-words"><strong class="text-[#1E251A]">Order Ref:</strong> {item.orderRef}</p>
										{/if}
										{#if item.mediaNote}
											<p class="break-words">
												<strong class="text-[#1E251A]">Note:</strong>
												{#if isValidUrl(item.mediaNote)}
													<a
														href={item.mediaNote}
														target="_blank"
														rel="noopener noreferrer"
														class="ml-1 font-semibold text-[#2E3B29] underline underline-offset-2"
													>
														Open link ↗
													</a>
												{:else}
													{item.mediaNote}
												{/if}
											</p>
										{/if}
										{#each customEntries as [key, val]}
											{@const label = formatFieldLabel(key, item)}
											{@const imgList = toImageList(val)}
											{#if isImageField(item, key, val)}
												<div class="rounded-xl bg-[#FFFFFF] p-2.5 shadow-[0_1px_6px_rgba(30,37,26,0.04)]">
													<div class="mb-1.5 flex items-center justify-between gap-2">
														<p class="text-[10px] font-semibold uppercase tracking-wide text-[#4E5C46]">
															{label}
														</p>
														<p class="text-[11px] font-semibold text-[#2E3B29]">
															{imgList.length} {imgList.length === 1 ? 'image' : 'images'} attached
														</p>
													</div>
													<div class="flex flex-wrap gap-2">
														{#each imgList as src, imgIdx (`${key}-${imgIdx}`)}
															{@const canRender =
																isRenderableImageSrc(src) &&
																!brokenImageKeys[`${item._key}::${key}::${imgIdx}`]}
															{#if canRender}
																<img
																	{src}
																	alt={`${label} ${imgIdx + 1}`}
																	onerror={() => markImageBroken(item._key, key, imgIdx)}
																	class="h-12 w-12 shrink-0 rounded-lg object-cover"
																/>
															{:else}
																<div
																	title={src}
																	class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#FAF5EE] text-[#4E5C46]"
																>
																	<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
																		<rect x="3" y="3" width="18" height="18" rx="3" />
																		<circle cx="8.5" cy="8.5" r="1.5" />
																		<path d="M21 15l-5-5L5 21" />
																	</svg>
																</div>
															{/if}
														{/each}
													</div>
													{#if imgList.some((src) => !isRenderableImageSrc(src))}
														<p class="mt-1.5 text-[10px] text-[#4E5C46]">
															Saved filename only (no URL/data): {imgList.filter((src) => !isRenderableImageSrc(src)).join(', ')}
														</p>
													{/if}
												</div>
											{:else}
												<p class="break-words">
													<strong class="text-[#1E251A]">{label}:</strong>
													{#if isVideoOrLinkField(item, key, val) && isValidUrl(val)}
														<a
															href={val}
															target="_blank"
															rel="noopener noreferrer"
															class="ml-1 font-semibold text-[#2E3B29] underline underline-offset-2"
														>
															Open link ↗
														</a>
													{:else}
														{val}
													{/if}
												</p>
											{/if}
										{/each}

										{#if !hasMediaAttached(item)}
											<p class="mt-1.5 border-t border-[#1E251A]/[0.07] pt-1.5 text-[10px] text-[#4E5C46]">
												No media attached yet — upload via Edit or share after checkout on
												<a
													href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi The Order Loft, I want to share media for: ${item.title}`)}`}
													target="_blank"
													rel="noopener noreferrer"
													class="font-semibold text-[#2E3B29] underline decoration-[#D6AF91] decoration-2 underline-offset-2"
												>
													WhatsApp
												</a>.
											</p>
										{/if}
									</div>
								{/if}
							</div>
						{/if}

						{#if isExpanded}
							<dl
								transition:slide={{ duration: 220, easing: cubicOut }}
								class="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-[#FAF5EE] p-3 text-[11px] sm:grid-cols-4"
							>
								<div class="min-w-0">
									<dt class="text-[10px] uppercase text-[#4E5C46]">Brand</dt>
									<dd class="truncate font-semibold text-[#1E251A]">{item.brand}</dd>
								</div>
								<div class="min-w-0">
									<dt class="text-[10px] uppercase text-[#4E5C46]">Region</dt>
									<dd class="font-semibold text-[#1E251A]">{item.region}</dd>
								</div>
								<div class="min-w-0">
									<dt class="text-[10px] uppercase text-[#4E5C46]">SKU</dt>
									<dd class="truncate font-semibold text-[#1E251A]">{item.sku || 'Standard'}</dd>
								</div>
								<div class="min-w-0">
									<dt class="text-[10px] uppercase text-[#4E5C46]">Variant</dt>
									<dd class="truncate font-semibold text-[#1E251A]">{item.variantId ?? 'Default'}</dd>
								</div>
							</dl>
						{/if}
					</article>
				{/each}
			</section>

			<aside class="min-w-0 rounded-[28px] bg-[#FFFFFF] p-5 shadow-[0_16px_38px_-20px_rgba(30,37,26,0.14)] sm:p-6 lg:sticky lg:top-24">
				<h2 class="text-2xl font-semibold tracking-[-0.02em] text-[#1E251A]">Order Summary</h2>

				<div class="mt-5 border-t border-[#1E251A]/[0.07] pt-4">
					<div class="mb-2.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4E5C46]">
						<span>Items in Bag</span>
						<span class="tabular-nums">{items.length} items · {totalQty} units</span>
					</div>

					<ul class="space-y-2 overflow-y-auto pr-0.5 text-xs">
						{#each items as item (item._key)}
							{@const lineTotal = item.unitPrice * item.qty}
							{@const customCount = formatCustomEntries(item.customFields).length}
							<li class="flex items-start justify-between gap-2.5 rounded-xl bg-[#FAF5EE] px-3 py-2">
								<div class="flex min-w-0 items-start gap-2.5">
									<img
										src={item.image || FALLBACK_PRODUCT_IMAGE}
										alt={item.title}
										referrerpolicy="no-referrer"
										class="h-10 w-10 shrink-0 rounded-lg object-cover"
									/>
									<div class="min-w-0">
										<p class="truncate capitalize text-sm font-semibold leading-tight text-[#1E251A]" title={item.title}>
											{item.title}
										</p>
										<p class="mt-0.5 truncate text-[11px] text-[#4E5C46] tabular-nums">
											×{item.qty}
											{#if item.color} · <span class="capitalize">{item.color}</span>{/if}
											{#if item.size} · {item.size}{/if}
											· {formatMoney(item.unitPrice, activeRegion)} ea
										</p>
										{#if item.orderRef || customCount > 0}
											<p class="mt-0.5 truncate text-[10px] font-medium text-[#4E5C46]/80">
												{item.orderRef ? `Ref: ${item.orderRef}` : `${customCount} custom detail${customCount === 1 ? '' : 's'} attached`}
											</p>
										{/if}
									</div>
								</div>

								<span class="shrink-0 font-semibold text-[#1E251A] tabular-nums">
									{formatMoney(lineTotal, activeRegion)}
								</span>
							</li>
						{/each}
					</ul>
				</div>

				<dl class="mt-4 space-y-2.5 border-t border-[#1E251A]/[0.07] pt-4 text-xs">
					<div class="flex justify-between text-[#4E5C46]">
						<dt>Subtotal ({totalQty})</dt>
						<dd class="font-semibold text-[#1E251A] tabular-nums">{formatMoney(subtotal, activeRegion)}</dd>
					</div>
					{#if discountAmount > 0}
						<div class="flex justify-between text-[#2E3B29]">
							<dt>Promo discount</dt>
							<dd class="font-semibold tabular-nums">−{formatMoney(discountAmount, activeRegion)}</dd>
						</div>
					{/if}
					<div class="flex justify-between text-[#4E5C46]">
						<dt>Shipping</dt>
						<dd class="font-semibold text-[#1E251A] tabular-nums">
							{#if qualifiesForFreeDelivery}
								<span class="text-[#2E3B29]">Free Delivery</span>
							{:else}
								{formatMoney(shippingFee, activeRegion)}
							{/if}
						</dd>
					</div>
					<div class="flex justify-between border-t border-[#1E251A]/[0.07] pt-3 text-base font-bold text-[#1E251A]">
						<dt>Total</dt>
						<dd class="tabular-nums">{formatMoney(grandTotal, activeRegion)}</dd>
					</div>
				</dl>

				<button
					type="button"
					onclick={proceedToCheckout}
					class="mt-5 w-full cursor-pointer rounded-full bg-[#2E3B29] py-3.5 text-xs font-semibold tracking-wide text-[#FAF5EE] shadow-[0_12px_26px_-12px_rgba(46,59,41,0.55)] transition hover:bg-[#4E5C46] active:scale-[0.99]"
				>
					Proceed to Checkout · {formatMoney(grandTotal, activeRegion)}
				</button>

				<div class="mt-3.5 grid grid-cols-2 gap-2 text-center text-[10px] font-medium text-[#4E5C46]">
					<div class="rounded-xl bg-[#FAF5EE] py-2">24–48h Dispatch</div>
					<div class="rounded-xl bg-[#FAF5EE] py-2">Secure Bag</div>
				</div>
			</aside>
		</div>
	{/if}

	{#if savedItems.length > 0}
		<section class="mt-12 border-t border-[#1E251A]/[0.07] pt-8">
			<h2 class="mb-4 text-2xl font-semibold tracking-[-0.02em] text-[#1E251A]">Saved for later ({savedItems.length})</h2>
			<div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
				{#each savedItems as saved, idx (saved._key ?? `${idx}-${saved.title}`)}
					<div
						animate:flip={{ duration: 240, easing: cubicOut }}
						in:fade={{ duration: 180 }}
						out:fade={{ duration: 150 }}
						class="flex items-center gap-3.5 rounded-2xl bg-[#FFFFFF] p-3.5 shadow-[0_6px_20px_rgba(30,37,26,0.04)]"
					>
						<img
							src={saved.image || FALLBACK_PRODUCT_IMAGE}
							alt={saved.title}
							referrerpolicy="no-referrer"
							class="h-16 w-16 shrink-0 rounded-xl object-cover"
						/>
						<div class="min-w-0 flex-1">
							<p class="truncate text-base font-semibold text-[#1E251A]">{saved.title}</p>
							<p class="truncate text-xs text-[#4E5C46] tabular-nums">
								{[saved.color, saved.size, formatMoney(saved.unitPrice, activeRegion)].filter(Boolean).join(' · ')}
							</p>
							<button
								type="button"
								onclick={() => moveBackToBag(idx)}
								class="mt-1.5 cursor-pointer text-xs font-semibold text-[#2E3B29] underline decoration-[#D6AF91] decoration-2 underline-offset-4"
							>
								Move to bag
							</button>
						</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}
</main>

{#if items.length > 0}
	<div
		in:fly={{ y: 24, duration: 220, easing: cubicOut }}
		out:fly={{ y: 24, duration: 180, easing: cubicOut }}
		class="fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] z-40 flex items-center justify-between gap-3 border-t border-[#1E251A]/[0.07] bg-[#FFFFFF]/95 px-4 py-2.5 shadow-[0_-4px_20px_rgba(30,37,26,0.06)] backdrop-blur-xl lg:hidden"
		style="padding-bottom: max(0.625rem, env(safe-area-inset-bottom));"
	>
		<div class="min-w-0">
			<p class="text-[10px] font-semibold uppercase tracking-wider text-[#4E5C46]">
				Total ({totalQty} {totalQty === 1 ? 'unit' : 'units'})
			</p>
			<p class="truncate text-base font-bold leading-tight text-[#1E251A] tabular-nums">
				{formatMoney(grandTotal, activeRegion)}
			</p>
		</div>
		<button
			type="button"
			onclick={proceedToCheckout}
			class="shrink-0 cursor-pointer rounded-full bg-[#2E3B29] px-5 py-2.5 text-xs font-semibold text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.22)] transition active:scale-95"
		>
			Checkout
		</button>
	</div>
{/if}

<style>
	@media (prefers-reduced-motion: reduce) {
		.cart-card,
		.cart-card * {
			transition-duration: 0.01ms !important;
			animation-duration: 0.01ms !important;
		}
	}
</style>