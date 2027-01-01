<script>
	import { onMount } from 'svelte';
	import Header from '$lib/components/Header.svelte';
	import EditorialCard from '$lib/components/EditorialCard.svelte';
	import { goto } from '$app/navigation';
	import {
		computeProductPricing,
		FALLBACK_PRODUCT_IMAGE,
		formatMoney,
		parseAmount,
		parseJsonObject
	} from '$lib/catalog/productCard.js';

	const STORAGE_KEY = 'tol_cart';

	let { data } = $props();

	const product = $derived(data.product);
	const related = $derived(data.related ?? []);
	const region = $derived(data.region === 'US' ? 'US' : 'IN');

	const variants = $derived(Array.isArray(product?.variants) ? product.variants : []);

	const COLOR_NAMES = [
		'black',
		'charcoal',
		'white',
		'cream',
		'beige',
		'brown',
		'tan',
		'navy',
		'blue',
		'green',
		'olive',
		'red',
		'gold',
		'silver',
		'grey',
		'gray'
	];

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

	function getSwatchHex(name) {
		const key = String(name ?? '').trim().toLowerCase();
		return COLOR_SWATCHES[key] ?? null;
	}

	function extractColor(variant) {
		const opts = parseJsonObject(variant?.options) ?? variant?.options ?? {};
		const raw =
			opts.color ??
			opts.colour ??
			opts.shade ??
			opts.finish ??
			variant?.color ??
			'';
		if (String(raw).trim()) return String(raw).trim();

		const label = String(variant?.title ?? variant?.name ?? '').trim();
		const match = label.match(
			/\b(black|white|charcoal|navy|beige|olive|brown|red|blue|green|gold|silver|cream|grey|gray)\b/i
		);
		return match ? match[1] : '';
	}

	function extractSize(variant) {
		const opts = parseJsonObject(variant?.options) ?? variant?.options ?? {};
		const raw = opts.size ?? opts.dimension ?? opts.variant_size ?? variant?.size ?? '';
		return String(raw).trim();
	}

	function extractVariantPrice(variant, activeRegion) {
		if (!variant) return null;
		const map = parseJsonObject(variant.prices);
		if (map) {
			const keys =
				activeRegion === 'US'
					? ['US', 'us', 'USD', 'usd', 'IN', 'in', 'INR', 'inr']
					: ['IN', 'in', 'INR', 'inr', 'US', 'us', 'USD', 'usd'];
			for (const k of keys) {
				const v = map[k];
				if (v && typeof v === 'object') {
					const nested = parseAmount(v.amount ?? v.price ?? v.sale_price ?? v.current);
					if (nested != null) return nested;
				}
				const amt = parseAmount(v);
				if (amt != null) return amt;
			}
		}

		return parseAmount(
			activeRegion === 'US'
				? variant.price_usd ??
						variant.usd_price ??
						variant.sale_price ??
						variant.price ??
						variant.amount ??
						variant.unit_price
				: variant.price_inr ??
						variant.inr_price ??
						variant.sale_price ??
						variant.price ??
						variant.amount ??
						variant.unit_price
		);
	}

	function extractVariantCompare(variant, activeRegion) {
		if (!variant) return null;
		const map = parseJsonObject(variant.compare_at_prices ?? variant.compareAtPrices);
		if (map) {
			const keys =
				activeRegion === 'US'
					? ['US', 'us', 'USD', 'usd', 'IN', 'in', 'INR', 'inr']
					: ['IN', 'in', 'INR', 'inr', 'US', 'us', 'USD', 'usd'];
			for (const k of keys) {
				const amt = parseAmount(map[k]);
				if (amt != null) return amt;
			}
		}
		return parseAmount(variant.compare_at_price ?? variant.mrp ?? variant.original_price);
	}

	function normalizeHighlights(raw) {
		if (!raw) return [];
		if (Array.isArray(raw)) {
			return raw
				.flatMap((line) => String(line ?? '').split(/\r?\n/))
				.map((s) => s.trim())
				.filter(Boolean);
		}
		if (typeof raw === 'string') {
			const trimmed = raw.trim();
			if (!trimmed) return [];
			if (trimmed.startsWith('[')) {
				try {
					const parsed = JSON.parse(trimmed);
					if (Array.isArray(parsed)) return normalizeHighlights(parsed);
				} catch {
					// fall through
				}
			}
			return trimmed
				.split(/\r?\n/)
				.map((s) => s.trim())
				.filter(Boolean);
		}
		return [];
	}

	function extractGalleryColor(entry) {
		if (!entry || typeof entry === 'string') return '';
		const opts = parseJsonObject(entry.options) ?? entry.options ?? {};
		const raw =
			entry.color ??
			entry.variant_color ??
			opts.color ??
			opts.colour ??
			entry.alt ??
			entry.label ??
			'';
		const match = String(raw).match(
			/\b(black|white|charcoal|navy|beige|olive|brown|red|blue|green|gold|silver|cream|grey|gray)\b/i
		);
		return match ? match[1].toLowerCase() : '';
	}

	function urlMentionsDifferentColor(url, chosenColor) {
		const target = String(chosenColor ?? '').trim().toLowerCase();
		if (!target || !url) return false;
		const lower = String(url).toLowerCase();
		if (lower.includes(target)) return false;
		return COLOR_NAMES.some(
			(c) => c !== target && new RegExp(`(^|[^a-z])${c}([^a-z]|$)`, 'i').test(lower)
		);
	}

	const colorOptions = $derived.by(() => {
		const seen = new Set();
		const list = [];
		for (const v of variants) {
			const c = extractColor(v);
			if (!c) continue;
			const key = c.toLowerCase();
			if (seen.has(key)) continue;
			seen.add(key);
			list.push(c);
		}
		return list;
	});

	const sizeOptions = $derived.by(() => {
		const fromVariants = variants.map(extractSize).filter(Boolean);
		const unique = [...new Set(fromVariants)];
		if (unique.length > 0) return unique;
		return Array.isArray(product?.sizes) ? product.sizes.filter(Boolean) : [];
	});

	const optionGroups = $derived.by(() => {
		const groups = new Map();

		for (const v of variants) {
			const opts = parseJsonObject(v?.options) ?? v?.options ?? {};
			const entries = Object.entries(opts).filter(
				([, val]) => String(val ?? '').trim() !== ''
			);

			if (entries.length === 0) {
				const fallbackLabel = String(v?.title ?? v?.sku ?? 'Option').trim();
				if (!groups.has('option')) {
					groups.set('option', { key: 'option', label: 'Option', values: [] });
				}
				const g = groups.get('option');
				if (!g.values.some((x) => x.toLowerCase() === fallbackLabel.toLowerCase())) {
					g.values.push(fallbackLabel);
				}
				continue;
			}

			for (const [rawKey, rawVal] of entries) {
				const key = String(rawKey).trim().toLowerCase();
				const val = String(rawVal).trim();
				if (!groups.has(key)) {
					groups.set(key, {
						key,
						label: key.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
						values: []
					});
				}
				const g = groups.get(key);
				if (!g.values.some((x) => x.toLowerCase() === val.toLowerCase())) {
					g.values.push(val);
				}
			}
		}

		return Array.from(groups.values());
	});

	const hasOnlyStandardColorSize = $derived.by(() => {
		if (optionGroups.length === 0) return true;
		return optionGroups.every((g) => g.key === 'color' || g.key === 'size');
	});

	let selectedVariantId = $state(variants[0]?.id ?? null);
	let selectedColor = $state(variants[0] ? extractColor(variants[0]) : '');
	let selectedSize = $state(
		variants[0] ? extractSize(variants[0]) || product?.sizes?.[0] || '' : product?.sizes?.[0] ?? ''
	);
	let activeImageIndex = $state(0);
	let swipeDirection = $state(1);
	let slideKey = $state(0);
	let quantity = $state(1);
	let orderRef = $state('');
	let mediaNote = $state('');
	let customFieldValues = $state({});
	let cartCount = $state(0);
	let addedToast = $state(false);
	let toastTimer = null;
	let copiedSku = $state(false);
	let savedWishlist = $state(false);
	let descriptionExpanded = $state(false);
	let heroLoaded = $state(false);
	let heroImgEl = $state(null);
	let activeTab = $state('highlights');
	let sizeGuideOpen = $state(false);
	let lightboxOpen = $state(false);
	let zoomActive = $state(false);
	let zoomOrigin = $state('50% 50%');

	let touchStartX = 0;
	let touchStartY = 0;
	let touchSwiped = false;

	function readStoredCartCount() {
		if (typeof window === 'undefined') return 0;
		try {
			const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
			if (!Array.isArray(raw)) return 0;
			return raw.reduce((sum, i) => sum + Math.max(1, Number(i?.qty) || 1), 0);
		} catch {
			return 0;
		}
	}

	function emitCartUpdated() {
		if (typeof window !== 'undefined') {
			window.dispatchEvent(new CustomEvent('tol:cart-updated'));
		}
	}

	onMount(() => {
		cartCount = readStoredCartCount();

		const syncFromStorage = () => {
			cartCount = readStoredCartCount();
		};
		const onKeyDown = (e) => {
			if (e.key === 'Escape') {
				lightboxOpen = false;
				sizeGuideOpen = false;
			}
		};

		window.addEventListener('storage', syncFromStorage);
		window.addEventListener('tol:cart-updated', syncFromStorage);
		window.addEventListener('keydown', onKeyDown);

		return () => {
			window.removeEventListener('storage', syncFromStorage);
			window.removeEventListener('tol:cart-updated', syncFromStorage);
			window.removeEventListener('keydown', onKeyDown);
			if (toastTimer) clearTimeout(toastTimer);
		};
	});

	$effect(() => {
		if (variants.length > 0) {
			const exists = variants.some((v) => String(v.id) === String(selectedVariantId));
			if (!exists) {
				selectedVariantId = variants[0].id;
			}
		} else {
			selectedVariantId = null;
		}

		if (colorOptions.length > 0) {
			const exists = colorOptions.some(
				(c) => c.toLowerCase() === String(selectedColor ?? '').toLowerCase()
			);
			if (!exists) {
				selectedColor = colorOptions[0];
			}
		} else {
			selectedColor = '';
		}

		if (sizeOptions.length > 0) {
			const exists = sizeOptions.some(
				(s) => String(s).toLowerCase() === String(selectedSize ?? '').toLowerCase()
			);
			if (!exists) {
				selectedSize = sizeOptions[0];
			}
		} else {
			selectedSize = '';
		}
	});

	const matchingVariants = $derived.by(() => {
		if (!selectedColor) return variants;
		const target = selectedColor.toLowerCase();
		const byColor = variants.filter((v) => extractColor(v).toLowerCase() === target);
		return byColor.length > 0 ? byColor : variants;
	});

	const activeVariant = $derived.by(() => {
		if (variants.length === 0) return null;
		const byId = variants.find((v) => String(v.id) === String(selectedVariantId));
		if (byId) return byId;

		const sizeTarget = String(selectedSize ?? '').toLowerCase();
		const exact = matchingVariants.find((v) => extractSize(v).toLowerCase() === sizeTarget);
		return exact ?? matchingVariants[0] ?? variants[0];
	});

	const activePricing = $derived.by(() => {
		const variantCurrent = extractVariantPrice(activeVariant, region);
		const variantCompare = extractVariantCompare(activeVariant, region);

		if (variantCurrent != null) {
			const hasCompare = variantCompare != null && variantCompare > variantCurrent;
			const discountPct = hasCompare
				? Math.max(1, Math.round(((variantCompare - variantCurrent) / variantCompare) * 100))
				: 0;
			return {
				current: variantCurrent,
				scratch: hasCompare ? variantCompare : null,
				discountPct,
				currentLabel: formatMoney(variantCurrent, region),
				scratchLabel: hasCompare ? formatMoney(variantCompare, region) : ''
			};
		}

		const fallback = computeProductPricing({ ...product, defaultVariant: activeVariant }, region);
		return {
			...fallback,
			scratch: fallback.scratch && fallback.scratch > fallback.current ? fallback.scratch : null
		};
	});

	const isOutOfStock = $derived.by(() => {
		if (activeVariant && activeVariant.stock_qty !== undefined && activeVariant.stock_qty !== null) {
			return Number(activeVariant.stock_qty) <= 0;
		}
		if (product?.stock_qty !== undefined && product?.stock_qty !== null) {
			return Number(product.stock_qty) <= 0;
		}
		return false;
	});

	const displayHeading = $derived(
		String(activeVariant?.title ?? product.title ?? product.name ?? 'Untitled Product').trim()
	);

	const totalPriceLabel = $derived.by(() => {
		const unit = activePricing?.current ?? Number(product.price ?? 0);
		const safeQty = Math.max(1, Number(quantity) || 1);
		return formatMoney(unit * safeQty, region);
	});

	const displayGallery = $derived.by(() => {
		const chosen = String(selectedColor ?? '').trim().toLowerCase();
		const variantUrls = [];

		if (activeVariant) {
			for (const candidate of [
				activeVariant.image_url,
				activeVariant.thumbnail_url,
				activeVariant.variant_image_url
			]) {
				if (candidate) variantUrls.push(String(candidate).trim());
			}

			const vGallery = parseJsonObject(activeVariant.gallery) ?? activeVariant.gallery;
			if (Array.isArray(vGallery)) {
				for (const g of vGallery) {
					const u = typeof g === 'string' ? g : g?.url;
					if (u) variantUrls.push(String(u).trim());
				}
			}
		}

		if (variantUrls.length > 0) {
			return [...new Set(variantUrls.filter(Boolean))];
		}

		const productUrls = [];
		if (Array.isArray(product?.gallery)) {
			for (const g of product.gallery) {
				const u = typeof g === 'string' ? g : g?.url;
				if (!u) continue;
				const trimmed = String(u).trim();
				const entryColor = extractGalleryColor(g);
				if (chosen) {
					if (entryColor && entryColor !== chosen) continue;
					if (!entryColor && urlMentionsDifferentColor(trimmed, chosen)) continue;
				}
				productUrls.push(trimmed);
			}
		}

		const unique = [...new Set(productUrls.filter(Boolean))];
		return unique.length > 0 ? unique : [FALLBACK_PRODUCT_IMAGE];
	});

	const activeImage = $derived(
		displayGallery[activeImageIndex] ?? displayGallery[0] ?? FALLBACK_PRODUCT_IMAGE
	);

	$effect(() => {
		if (activeImageIndex >= displayGallery.length) {
			activeImageIndex = 0;
		}
	});

	$effect(() => {
		activeImage;
		if (heroImgEl?.complete && heroImgEl.naturalWidth > 0) {
			heroLoaded = true;
		} else {
			heroLoaded = false;
		}
	});

	const isVideoLinked = $derived(
		Boolean(
			product.video_linked ||
				product.linked_video_enabled ||
				product.is_video_frame ||
				/video|qr|scan/i.test(product.title ?? product.name ?? '')
		)
	);

	const buyerFields = $derived.by(() => {
		const raw =
			parseJsonObject(product?.custom_fields ?? product?.buyer_fields) ??
			product?.custom_fields ??
			product?.buyer_fields;
		const list = Array.isArray(raw) ? raw : Array.isArray(raw?.fields) ? raw.fields : [];
		return list
			.map((f, idx) => ({
				id: f?.id ?? `field-${idx}`,
				label: String(f?.label ?? f?.name ?? `Field ${idx + 1}`).trim(),
				type: String(f?.type ?? 'text').toLowerCase()
			}))
			.filter((f) => f.label);
	});

	const shortSummary = $derived(
		String(
			activeVariant?.summary?.trim() ||
				product.short_summary ||
				product.summary ||
				''
		).trim()
	);

	const rawDescription = $derived(
		String(
			activeVariant?.description?.trim() ||
				product.description ||
				''
		).trim()
	);

	const isLoremDescription = $derived(/lorem ipsum/i.test(rawDescription));
	const descriptionLines = $derived.by(() => {
		if (!rawDescription || isLoremDescription) return [];
		return rawDescription
			.split(/\r?\n|(?<=\.)\s+(?=[A-Z])/)
			.map((s) => s.replace(/^[-•*]\s*/, '').trim())
			.filter(Boolean);
	});

	const dispatchText = $derived(
		String(
			activeVariant?.dispatch_label ??
				product.dispatch_label ??
				product.dispatchLabel ??
				product.dispatch_time ??
				product.dispatch_days ??
				product.dispatch_note ??
				'24–48h Dispatch'
		).trim() || '24–48h Dispatch'
	);

	const deliveryText = $derived(
		String(
			activeVariant?.delivery_label ??
				product.delivery_label ??
				product.deliveryLabel ??
				product.delivery_time ??
				product.delivery_days ??
				product.delivery_note ??
				'3–4 Working Days Delivery'
		).trim() || '3–4 Working Days Delivery'
	);

	const variantHighlights = $derived(
		normalizeHighlights(
			activeVariant?.benefits ?? activeVariant?.highlights ?? activeVariant?.features
		)
	);

	const productHighlights = $derived(
		normalizeHighlights(product.highlights ?? product.benefits ?? product.features)
	);

	const highlights = $derived(
		variantHighlights.length > 0 ? variantHighlights : productHighlights
	);

	const quickPills = $derived.by(() => {
		const pills = [];
		for (const line of highlights) {
			const cleaned = line.replace(/^[^:]+:\s*/, '').trim();
			if (cleaned && cleaned.length <= 26 && !cleaned.includes('|')) {
				pills.push(cleaned);
			}
			if (pills.length >= 3) break;
		}
		return pills;
	});

	const detailPairs = $derived.by(() => {
		const pairs = [];
		if (product.brand) pairs.push(['Brand', product.brand]);
		if (product.category_name) pairs.push(['Category', product.category_name]);
		if (product.subcategory_name) pairs.push(['Subcategory', product.subcategory_name]);
		if (activeVariant?.sku || product.sku) pairs.push(['SKU', activeVariant?.sku ?? product.sku]);
		if (activeVariant?.title) pairs.push(['Variant', activeVariant.title]);
		if (selectedColor) pairs.push(['Color', selectedColor]);
		if (sizeOptions.length > 0 && selectedSize) pairs.push(['Size', selectedSize]);
		if (activeVariant?.material || product.material) {
			pairs.push(['Material', activeVariant?.material ?? product.material]);
		}
		return pairs;
	});

	function goBack() {
		if (typeof window !== 'undefined' && window.history.length > 1) {
			window.history.back();
		} else {
			goto('/home');
		}
	}

	function selectColor(color) {
		selectedColor = color;
		swipeDirection = 1;
		activeImageIndex = 0;
		slideKey += 1;
		descriptionExpanded = false;

		const target = String(color).toLowerCase();
		const colorVars = variants.filter((v) => extractColor(v).toLowerCase() === target);
		if (colorVars.length === 0) return;

		const currentSizeTarget = String(selectedSize ?? '').toLowerCase();
		const exactMatch = colorVars.find(
			(v) => extractSize(v).toLowerCase() === currentSizeTarget
		);
		const chosenVariant = exactMatch ?? colorVars[0];
		selectedVariantId = chosenVariant.id;

		const fallbackSize = extractSize(chosenVariant);
		if (!exactMatch && fallbackSize) selectedSize = fallbackSize;
	}

	function selectSize(size) {
		selectedSize = size;
		swipeDirection = 1;
		activeImageIndex = 0;
		slideKey += 1;
		descriptionExpanded = false;

		const sizeTarget = String(size).toLowerCase();
		const match =
			matchingVariants.find((v) => extractSize(v).toLowerCase() === sizeTarget) ??
			variants.find((v) => extractSize(v).toLowerCase() === sizeTarget);
		if (match) {
			selectedVariantId = match.id;
			const c = extractColor(match);
			if (c) selectedColor = c;
		}
	}

	function selectVariantByGroupValue(key, value) {
		const target = String(value).toLowerCase();
		const match = variants.find((v) => {
			if (key === 'option') {
				return String(v?.title ?? '').trim().toLowerCase() === target;
			}
			const opts = parseJsonObject(v?.options) ?? v?.options ?? {};
			return String(opts?.[key] ?? '').trim().toLowerCase() === target;
		});

		if (match) {
			selectedVariantId = match.id;
			swipeDirection = 1;
			activeImageIndex = 0;
			slideKey += 1;
			descriptionExpanded = false;
			const c = extractColor(match);
			const s = extractSize(match);
			if (c) selectedColor = c;
			if (s) selectedSize = s;
		}
	}

	function selectGalleryIndex(index) {
		const len = displayGallery.length;
		if (len <= 1) return;
		const nextIdx = ((index % len) + len) % len;
		if (nextIdx === activeImageIndex) return;
		swipeDirection = nextIdx > activeImageIndex ? 1 : -1;
		activeImageIndex = nextIdx;
		slideKey += 1;
	}

	function stepGallery(delta) {
		const len = displayGallery.length;
		if (len <= 1) return;
		swipeDirection = delta >= 0 ? 1 : -1;
		activeImageIndex = (activeImageIndex + delta + len) % len;
		slideKey += 1;
	}

	function handleTouchStart(e) {
		const touch = e.changedTouches?.[0];
		if (!touch) return;
		touchStartX = touch.clientX;
		touchStartY = touch.clientY;
		touchSwiped = false;
	}

	function handleTouchMove(e) {
		const touch = e.changedTouches?.[0];
		if (!touch || displayGallery.length <= 1) return;
		const dx = touch.clientX - touchStartX;
		const dy = touch.clientY - touchStartY;
		if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy) * 1.3) {
			touchSwiped = true;
		}
	}

	function handleTouchEnd(e) {
		const touch = e.changedTouches?.[0];
		if (!touch || displayGallery.length <= 1) return;
		const dx = touch.clientX - touchStartX;
		const dy = touch.clientY - touchStartY;
		if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
			stepGallery(dx < 0 ? 1 : -1);
			touchSwiped = true;
		}
	}

	function handleZoomMove(e) {
		const rect = e.currentTarget.getBoundingClientRect();
		const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
		const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
		zoomOrigin = `${x.toFixed(1)}% ${y.toFixed(1)}%`;
	}

	async function copySku() {
		const sku = activeVariant?.sku ?? product.sku;
		if (!sku || typeof navigator === 'undefined') return;
		try {
			await navigator.clipboard.writeText(String(sku));
			copiedSku = true;
			setTimeout(() => (copiedSku = false), 1600);
		} catch {
			// ignore clipboard errors
		}
	}

	function decrementQty(e) {
		e?.stopPropagation();
		const current = Number.isFinite(Number(quantity)) ? Number(quantity) : 1;
		quantity = Math.max(1, current - 1);
	}

	function incrementQty(e) {
		e?.stopPropagation();
		const current = Number.isFinite(Number(quantity)) ? Number(quantity) : 1;
		quantity = Math.min(99, current + 1);
	}

	function addToCart() {
		if (isOutOfStock) return;
		const safeQty = Math.max(1, Math.min(99, Number(quantity) || 1));
		const unitPrice = activePricing?.current ?? Number(product.price ?? 0);
		const item = {
			id: product.id,
			variantId: activeVariant?.id ?? null,
			sku: activeVariant?.sku ?? product.sku ?? null,
			slug: product.slug,
			title: displayHeading,
			brand: product.brand ?? 'The Order Loft',
			category: product.category_name ?? null,
			href: product.href,
			color: selectedColor || null,
			size: selectedSize || null,
			variant: activeVariant?.title ?? null,
			qty: safeQty,
			unitPrice,
			image: activeImage,
			region,
			orderRef: orderRef.trim(),
			mediaNote: mediaNote.trim(),
			customFields: customFieldValues
		};

		try {
			const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
			const existing = Array.isArray(parsed) ? parsed : [];
			existing.push(item);
			localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
			cartCount = existing.reduce((sum, i) => sum + Math.max(1, Number(i?.qty) || 1), 0);
			emitCartUpdated();
		} catch {
			cartCount += safeQty;
		}

		addedToast = true;
		if (toastTimer) clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (addedToast = false), 2600);
	}

	async function buyNow() {
		if (isOutOfStock) return;
		addToCart();
		await goto('/cart');
	}
</script>

<Header spacer={true} {cartCount} />

<main class="mx-auto max-w-[1360px] bg-[#FAF5EE] px-4 pt-5 pb-48 text-[#1E251A] md:px-10 md:pb-16">
	<!-- Top Bar -->
	<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
		<div class="flex min-w-0 flex-wrap items-center gap-2.5">
			<button
				type="button"
				onclick={goBack}
				class="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium text-[#1E251A] shadow-[0_2px_10px_rgba(30,37,26,0.05)] transition hover:-translate-x-0.5 hover:bg-[#E9E3D6]/70"
			>
				<svg class="h-3.5 w-3.5 text-[#4E5C46]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
					<path d="m15 18-6-6 6-6" />
				</svg>
				<span>Back</span>
			</button>

			<nav aria-label="Breadcrumb" class="flex min-w-0 items-center gap-1.5 text-xs text-[#4E5C46]">
				<a href="/home" class="shrink-0 rounded-full px-2 py-0.5 no-underline transition hover:bg-[#E9E3D6]/55 hover:text-[#1E251A]">Home</a>
				<span class="text-[#1E251A]/25">/</span>
				{#if product.category_name}
					<a
						href={`/home?category=${encodeURIComponent(product.category_id ?? '')}`}
						class="shrink-0 rounded-full px-2 py-0.5 no-underline transition hover:bg-[#E9E3D6]/55 hover:text-[#1E251A]"
					>
						{product.category_name}
					</a>
					<span class="text-[#1E251A]/25">/</span>
				{/if}
				<span class="max-w-[180px] truncate font-semibold text-[#1E251A]">
					{product.title ?? product.name}
				</span>
			</nav>
		</div>

		<button
			type="button"
			onclick={() => (savedWishlist = !savedWishlist)}
			class="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition {savedWishlist
				? 'bg-[#2E3B29] text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.18)]'
				: 'bg-[#FFFFFF] text-[#1E251A] shadow-[0_2px_10px_rgba(30,37,26,0.05)] hover:bg-[#E9E3D6]/70'}"
		>
			<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill={savedWishlist ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2">
				<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
			</svg>
			<span>{savedWishlist ? 'Saved' : 'Save'}</span>
		</button>
	</div>

	<div class="grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:gap-12">
		<!-- Gallery Column -->
		<section class="flex min-w-0 flex-col gap-3.5 lg:sticky lg:top-24">
			<div
				role="button"
				tabindex="0"
				aria-label="Zoom or expand product photo"
				onmouseenter={() => (zoomActive = true)}
				onmouseleave={() => {
					zoomActive = false;
					zoomOrigin = '50% 50%';
				}}
				onmousemove={handleZoomMove}
				ontouchstart={handleTouchStart}
				ontouchmove={handleTouchMove}
				ontouchend={handleTouchEnd}
				onclick={() => {
					if (touchSwiped) {
						touchSwiped = false;
						return;
					}
					lightboxOpen = true;
				}}
				onkeydown={(e) => {
					if (e.key === 'Enter' || e.key === ' ') {
						e.preventDefault();
						lightboxOpen = true;
					}
				}}
				class="group relative aspect-[4/4.35] w-full cursor-zoom-in touch-pan-y overflow-hidden rounded-[28px] bg-gradient-to-b from-[#FAF5EE] via-[#E9E3D6] to-[#D6AF91]/35 shadow-[0_22px_48px_-20px_rgba(30,37,26,0.18)]"
			>
				{#if !heroLoaded}
					<div class="absolute inset-0 animate-pulse bg-[#1E251A]/[0.05]" aria-hidden="true"></div>
				{/if}

				{#key `${slideKey}-${activeImage}`}
					<img
						bind:this={heroImgEl}
						src={activeImage}
						alt={`${displayHeading}${activeVariant?.title ? ` - ${activeVariant.title}` : ''}`}
						loading="eager"
						decoding="async"
						referrerpolicy="no-referrer"
						onload={() => (heroLoaded = true)}
						onerror={(e) => {
							const img = e.currentTarget;
							if (img.dataset.fallbackApplied !== '1') {
								img.dataset.fallbackApplied = '1';
								img.src = FALLBACK_PRODUCT_IMAGE;
							}
							heroLoaded = true;
						}}
						style:transform-origin={zoomOrigin}
						style:--slide-from={swipeDirection > 0 ? '36px' : '-36px'}
						class="gallery-slide-in h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] {zoomActive
							? 'scale-[1.58]'
							: 'scale-100'}"
					/>
				{/key}

				<div class="pointer-events-none absolute inset-x-4 top-4 flex items-center justify-between gap-2">
					<div class="flex items-center gap-2">
						{#if activePricing?.discountPct > 0}
							<span class="rounded-full bg-[#D3A25D] px-3 py-1 text-[11px] font-bold tracking-wide text-[#1E251A] shadow-sm">
								{activePricing.discountPct}% OFF
							</span>
						{/if}
						<span class="rounded-full bg-[#FAF5EE]/92 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#2E3B29] backdrop-blur-md">
							{activeVariant?.title || selectedColor || product.category_name || 'Edition'}
						</span>
					</div>

					{#if displayGallery.length > 1}
						<span class="rounded-full bg-[#1E251A]/80 px-2.5 py-1 text-[10px] font-semibold text-[#FAF5EE] tabular-nums backdrop-blur-md">
							{activeImageIndex + 1} / {displayGallery.length}
						</span>
					{/if}
				</div>

				{#if displayGallery.length > 1}
					<button
						type="button"
						onclick={(e) => {
							e.stopPropagation();
							stepGallery(-1);
						}}
						aria-label="Previous image"
						class="absolute top-1/2 left-3 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#FAF5EE]/95 text-base font-semibold text-[#2E3B29] opacity-0 shadow-[0_6px_18px_rgba(30,37,26,0.14)] backdrop-blur-md transition duration-300 hover:scale-105 hover:bg-[#2E3B29] hover:text-[#FAF5EE] group-hover:opacity-100"
					>
						‹
					</button>
					<button
						type="button"
						onclick={(e) => {
							e.stopPropagation();
							stepGallery(1);
						}}
						aria-label="Next image"
						class="absolute top-1/2 right-3 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#FAF5EE]/95 text-base font-semibold text-[#2E3B29] opacity-0 shadow-[0_6px_18px_rgba(30,37,26,0.14)] backdrop-blur-md transition duration-300 hover:scale-105 hover:bg-[#2E3B29] hover:text-[#FAF5EE] group-hover:opacity-100"
					>
						›
					</button>
				{/if}

				<div class="pointer-events-none absolute inset-x-4 bottom-4 flex items-center justify-between">
					<span class="rounded-full bg-[#1E251A]/75 px-3 py-1 text-[10px] font-medium text-[#FAF5EE] backdrop-blur-md">
						{displayGallery.length > 1 ? 'Swipe or hover to zoom' : zoomActive ? 'Click for fullscreen' : 'Hover to zoom'}
					</span>
				</div>
			</div>

			{#if displayGallery.length > 1}
				<div class="flex gap-3 overflow-x-auto px-1 py-1.5">
					{#each displayGallery as img, i (`${i}-${img}`)}
						<button
							type="button"
							onclick={() => selectGalleryIndex(i)}
							class="h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-2xl transition-all duration-300 {activeImageIndex === i
								? 'ring-2 ring-[#2E3B29] ring-offset-2 ring-offset-[#FAF5EE] shadow-[0_6px_14px_rgba(46,59,41,0.18)]'
								: 'opacity-65 hover:opacity-100'}"
						>
							<img
								src={img}
								alt=""
								loading="lazy"
								decoding="async"
								referrerpolicy="no-referrer"
								onerror={(e) => {
									const imgEl = e.currentTarget;
									if (imgEl.dataset.fallbackApplied !== '1') {
										imgEl.dataset.fallbackApplied = '1';
										imgEl.src = FALLBACK_PRODUCT_IMAGE;
									}
								}}
								class="h-full w-full object-cover"
							/>
						</button>
					{/each}
				</div>
			{/if}
		</section>

		<!-- Conversion-Focused Details Card -->
		<section class="relative z-10 min-w-0 rounded-[28px] bg-[#FFFFFF] p-5 shadow-[0_14px_40px_-16px_rgba(30,37,26,0.08)] sm:p-7">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex flex-wrap items-center gap-2">
					{#if product.brand}
						<span class="rounded-full bg-[#2E3B29] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FAF5EE]">
							{product.brand}
						</span>
					{/if}
					{#if product.sku || activeVariant?.sku}
						<button
							type="button"
							onclick={copySku}
							title="Copy SKU"
							class="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full bg-[#FAF5EE] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#4E5C46] transition hover:bg-[#E9E3D6]"
						>
							<span class="truncate">{activeVariant?.sku ?? product.sku}</span>
							<span class="text-[#2E3B29]">{copiedSku ? 'Copied ✓' : 'Copy'}</span>
						</button>
					{/if}
				</div>

				{#if activeVariant?.stock_qty != null}
					<span class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold {isOutOfStock
						? 'bg-[#B91C1C]/12 text-[#991B1B]'
						: activeVariant.stock_qty <= 2
							? 'bg-[#D3A25D]/20 text-[#1E251A]'
							: 'bg-[#4E5C46]/12 text-[#2E3B29]'}">
						<span class="h-1.5 w-1.5 rounded-full {isOutOfStock ? 'bg-[#B91C1C]' : activeVariant.stock_qty <= 2 ? 'bg-[#D3A25D]' : 'bg-[#2E3B29]'}"></span>
						{!isOutOfStock
							? activeVariant.stock_qty <= 2
								? `Only ${activeVariant.stock_qty} left`
								: `${activeVariant.stock_qty} in stock`
							: 'Out of stock'}
					</span>
				{/if}
			</div>

			<h1 class="mt-3.5 line-clamp-2 capitalize break-words text-2xl font-semibold leading-tight tracking-[-0.025em] text-[#1E251A] sm:text-[2.15rem]">
				{displayHeading}
			</h1>

			{#if shortSummary}
				<p class="mt-1.5 break-words text-sm font-medium text-[#4E5C46]">
					{shortSummary}
				</p>
			{/if}

			<!-- Price & Value Framing -->
			<div class="mt-4 flex flex-wrap items-baseline gap-3 rounded-2xl bg-[#FAF5EE] px-4 py-3.5">
				<span class="text-3xl font-bold tracking-tight text-[#1E251A] tabular-nums">
					{activePricing?.currentLabel || formatMoney(product.price, region)}
				</span>
				{#if activePricing?.scratchLabel}
					<span class="text-sm text-[#4E5C46]/65 line-through tabular-nums">
						{activePricing.scratchLabel}
					</span>
				{/if}
				<span class="ml-auto rounded-full bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#4E5C46] shadow-[0_1px_4px_rgba(30,37,26,0.04)]">
					{region === 'US' ? 'USD · Global' : 'All taxes incl.'}
				</span>
			</div>

			{#if quickPills.length > 0}
				<div class="mt-3.5 flex flex-wrap gap-1.5">
					{#each quickPills as pill}
						<span class="rounded-full bg-[#E9E3D6]/65 px-3 py-1 text-[11px] font-medium text-[#1E251A]">
							{pill}
						</span>
					{/each}
				</div>
			{/if}

			{#if descriptionLines.length > 0}
				<div class="mt-3.5">
					<ul class="space-y-1.5 text-sm leading-relaxed text-[#4E5C46]">
						{#each descriptionExpanded ? descriptionLines : descriptionLines.slice(0, 3) as line, i (`${i}-${line}`)}
							<li class="flex items-start gap-2.5">
								<span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D3A25D]"></span>
								<span class="break-words">{line}</span>
							</li>
						{/each}
					</ul>
					{#if descriptionLines.length > 3}
						<button
							type="button"
							onclick={() => (descriptionExpanded = !descriptionExpanded)}
							class="mt-1.5 cursor-pointer text-xs font-semibold text-[#2E3B29] underline decoration-[#D6AF91] decoration-2 underline-offset-4"
						>
							{descriptionExpanded ? 'Show less' : `Read more (${descriptionLines.length - 3} more)`}
						</button>
					{/if}
				</div>
			{/if}

			<!-- Color Swatches -->
			{#if colorOptions.length > 0}
				<div class="mt-5 border-t border-[#1E251A]/[0.07] pt-5">
					<div class="mb-2.5 flex items-center justify-between text-xs">
						<span class="font-semibold uppercase tracking-[0.14em] text-[#4E5C46]">Color</span>
						<span class="font-semibold capitalize text-[#1E251A]">{selectedColor}</span>
					</div>
					<div class="flex flex-wrap gap-2">
						{#each colorOptions as color, i (`${i}-${color}`)}
							{@const active = selectedColor.toLowerCase() === color.toLowerCase()}
							{@const swatch = getSwatchHex(color)}
							<button
								type="button"
								onclick={() => selectColor(color)}
								aria-pressed={active}
								class="variant-btn inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold capitalize {active
									? 'variant-btn-active variant-pulse-ring border-[#2E3B29] bg-[#2E3B29] text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.22)]'
									: 'border-[#1E251A]/18 bg-[#FAF5EE] text-[#1E251A] shadow-[0_1px_2px_rgba(30,37,26,0.06)] hover:border-[#2E3B29]/60 hover:bg-[#EFE9DF]'}"
							>
								{#if swatch}
									<span
										class="h-3.5 w-3.5 rounded-full shadow-[inset_0_0_0_1px_rgba(30,37,26,0.25)]"
										style="background-color: {swatch}"
									></span>
								{/if}
								<span>{color}</span>
							</button>
						{/each}
					</div>
				</div>
			{/if}

			<!-- Size Selector -->
			{#if sizeOptions.length > 0}
				<div class="mt-5 border-t border-[#1E251A]/[0.07] pt-5">
					<div class="mb-2.5 flex items-center justify-between text-xs">
						<span class="font-semibold uppercase tracking-[0.14em] text-[#4E5C46]">Size</span>
						<button
							type="button"
							onclick={() => (sizeGuideOpen = true)}
							class="cursor-pointer font-medium text-[#4E5C46] underline decoration-[#D6AF91] decoration-2 underline-offset-4 hover:text-[#2E3B29]"
						>
							Size guide
						</button>
					</div>
					<div class="flex flex-wrap gap-2">
						{#each sizeOptions as size, i (`${i}-${size}`)}
							<button
								type="button"
								onclick={() => selectSize(size)}
								aria-pressed={selectedSize === size}
								class="variant-btn cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold {selectedSize === size
									? 'variant-btn-active variant-pulse-ring border-[#2E3B29] bg-[#2E3B29] text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.22)]'
									: 'border-[#1E251A]/18 bg-[#FAF5EE] text-[#1E251A] shadow-[0_1px_2px_rgba(30,37,26,0.06)] hover:border-[#2E3B29]/60 hover:bg-[#EFE9DF]'}"
							>
								{size}
							</button>
						{/each}
					</div>
				</div>
			{/if}

			<!-- Dynamic Custom Variant Axes & Fallback Options -->
			{#if !hasOnlyStandardColorSize}
				<div class="mt-5 space-y-4 border-t border-[#1E251A]/[0.07] pt-5">
					{#each optionGroups.filter((g) => g.key !== 'color' && g.key !== 'size') as group (group.key)}
						<div>
							<div class="mb-2 flex items-center justify-between text-xs">
								<span class="font-semibold uppercase tracking-[0.14em] text-[#4E5C46]">{group.label}</span>
								<span class="font-semibold text-[#1E251A]">{activeVariant?.title ?? ''}</span>
							</div>
							<div class="flex flex-wrap gap-2">
								{#each group.values as val (val)}
									{@const isSelected =
										group.key === 'option'
											? String(activeVariant?.title ?? '').toLowerCase() === val.toLowerCase()
											: String(activeVariant?.options?.[group.key] ?? '').toLowerCase() ===
												val.toLowerCase()}
									<button
										type="button"
										onclick={() => selectVariantByGroupValue(group.key, val)}
										aria-pressed={isSelected}
										class="variant-btn inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold {isSelected
											? 'variant-btn-active variant-pulse-ring border-[#2E3B29] bg-[#2E3B29] text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.22)]'
											: 'border-[#1E251A]/18 bg-[#FAF5EE] text-[#1E251A] shadow-[0_1px_2px_rgba(30,37,26,0.06)] hover:border-[#2E3B29]/60 hover:bg-[#EFE9DF]'}"
									>
										<span
											class="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border {isSelected
												? 'border-[#D3A25D] bg-[#D3A25D]'
												: 'border-[#4E5C46]/45 bg-white'}"
										>
											{#if isSelected}
												<span class="variant-dot-pop h-1.5 w-1.5 rounded-full bg-[#1E251A]"></span>
											{/if}
										</span>
										<span>{val}</span>
									</button>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			{/if}

			{#if buyerFields.length > 0 || isVideoLinked}
				<div class="mt-5 space-y-2.5 rounded-2xl bg-[#FAF5EE] p-4">
					<p class="text-xs font-semibold text-[#1E251A]">Custom Frame Details</p>
					{#each buyerFields as field, i (`${i}-${field.id}`)}
						{#if field.type === 'image' || field.type === 'photo'}
							<label class="block text-[11px] font-medium text-[#4E5C46]">
								{field.label}
								<input
									type="file"
									accept="image/*"
									onchange={(e) => {
										const file = e.currentTarget.files?.[0];
										customFieldValues = { ...customFieldValues, [field.id]: file?.name ?? '' };
									}}
									class="mt-1 block w-full text-xs text-[#1E251A]"
								/>
							</label>
						{:else if field.type === 'video'}
							<input
								type="text"
								bind:value={customFieldValues[field.id]}
								placeholder="{field.label} (Google Drive / video link)"
								class="w-full rounded-xl border border-[#1E251A]/[0.08] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1E251A] placeholder-[#4E5C46]/55 outline-none focus:border-[#2E3B29]"
							/>
						{:else}
							<input
								type="text"
								bind:value={customFieldValues[field.id]}
								placeholder={field.label}
								class="w-full rounded-xl border border-[#1E251A]/[0.08] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1E251A] placeholder-[#4E5C46]/55 outline-none focus:border-[#2E3B29]"
							/>
						{/if}
					{/each}
					{#if isVideoLinked}
						<input
							type="text"
							bind:value={orderRef}
							placeholder="Marketplace Order ID (Amazon / Flipkart)"
							class="w-full rounded-xl border border-[#1E251A]/[0.08] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1E251A] placeholder-[#4E5C46]/55 outline-none focus:border-[#2E3B29]"
						/>
						<input
							type="text"
							bind:value={mediaNote}
							placeholder="Photo / video drive link or WhatsApp note"
							class="w-full rounded-xl border border-[#1E251A]/[0.08] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1E251A] placeholder-[#4E5C46]/55 outline-none focus:border-[#2E3B29]"
						/>
					{/if}
				</div>
			{/if}

			<!-- Desktop Action Row -->
			<div class="mt-6 border-t border-[#1E251A]/[0.07] pt-5">
				<div class="hidden items-center gap-2.5 sm:flex">
					<div class="qty-pill flex h-12 shrink-0 items-center rounded-full border border-[#1E251A]/10 bg-[#FAF5EE] px-1.5 hover:border-[#2E3B29]/30">
						<button
							type="button"
							onclick={decrementQty}
							disabled={isOutOfStock}
							aria-label="Decrease quantity"
							class="qty-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-semibold text-[#1E251A] {isOutOfStock
								? 'cursor-not-allowed opacity-40'
								: 'cursor-pointer hover:bg-[#E9E3D6]'}"
						>
							−
						</button>
						{#key quantity}
							<input
								type="number"
								min="1"
								max="99"
								bind:value={quantity}
								disabled={isOutOfStock}
								aria-label="Quantity"
								class="qty-pop w-9 shrink-0 bg-transparent text-center text-xs font-semibold tabular-nums text-[#1E251A] outline-none disabled:opacity-50"
							/>
						{/key}
						<button
							type="button"
							onclick={incrementQty}
							disabled={isOutOfStock}
							aria-label="Increase quantity"
							class="qty-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-semibold text-[#1E251A] {isOutOfStock
								? 'cursor-not-allowed opacity-40'
								: 'cursor-pointer hover:bg-[#E9E3D6]'}"
						>
							+
						</button>
					</div>

					<button
						type="button"
						onclick={addToCart}
						disabled={isOutOfStock}
						class="cta-btn h-12 shrink-0 whitespace-nowrap rounded-full px-5 text-xs font-semibold text-[#FAF5EE] {isOutOfStock
							? 'cursor-not-allowed bg-[#4E5C46]/35 opacity-60'
							: addedToast
								? 'cta-added-pop cursor-pointer bg-[#2E3B29] shadow-[0_10px_22px_-8px_rgba(46,59,41,0.5)]'
								: 'cursor-pointer bg-[#4E5C46] shadow-[0_6px_16px_-8px_rgba(46,59,41,0.45)] hover:bg-[#2E3B29] hover:shadow-[0_10px_24px_-8px_rgba(46,59,41,0.55)]'}"
					>
						{isOutOfStock ? 'Out of Stock' : addedToast ? 'Added ✓' : 'Add to Cart'}
					</button>

					<button
						type="button"
						onclick={buyNow}
						disabled={isOutOfStock}
						class="cta-btn h-12 min-w-0 flex-1 whitespace-nowrap rounded-full px-5 text-xs font-semibold tracking-wide text-[#FAF5EE] {isOutOfStock
							? 'cursor-not-allowed bg-[#2E3B29]/35 opacity-60 shadow-none'
							: 'cta-shimmer cursor-pointer bg-[#2E3B29] shadow-[0_10px_24px_-10px_rgba(46,59,41,0.55)] hover:bg-[#1E251A] hover:shadow-[0_14px_28px_-10px_rgba(30,37,26,0.65)]'}"
					>
						{isOutOfStock ? 'Unavailable' : 'Buy Now'}
					</button>
				</div>

				<!-- Trust Micro-Strip -->
				<div class="mt-3.5 grid grid-cols-3 gap-2 text-center text-[11px] text-[#4E5C46]">
					<div class="rounded-xl bg-[#FAF5EE] px-2 py-2 font-medium">{dispatchText}</div>
					<div class="rounded-xl bg-[#FAF5EE] px-2 py-2 font-medium">{deliveryText}</div>
					<div class="rounded-xl bg-[#FAF5EE] px-2 py-2 font-medium">Quality Checked</div>
				</div>
			</div>

			<!-- Tabbed Details -->
			<div class="mt-6 border-t border-[#1E251A]/[0.07] pt-5">
				<div class="flex gap-1 rounded-full bg-[#FAF5EE] p-1 text-xs">
					<button
						type="button"
						onclick={() => (activeTab = 'highlights')}
						class="flex-1 cursor-pointer rounded-full py-1.5 font-medium transition {activeTab === 'highlights'
							? 'bg-[#FFFFFF] font-semibold text-[#1E251A] shadow-[0_2px_8px_rgba(30,37,26,0.06)]'
							: 'text-[#4E5C46] hover:text-[#1E251A]'}"
					>
						Highlights
					</button>
					<button
						type="button"
						onclick={() => (activeTab = 'specs')}
						class="flex-1 cursor-pointer rounded-full py-1.5 font-medium transition {activeTab === 'specs'
							? 'bg-[#FFFFFF] font-semibold text-[#1E251A] shadow-[0_2px_8px_rgba(30,37,26,0.06)]'
							: 'text-[#4E5C46] hover:text-[#1E251A]'}"
					>
						Specs
					</button>
					<button
						type="button"
						onclick={() => (activeTab = 'delivery')}
						class="flex-1 cursor-pointer rounded-full py-1.5 font-medium transition {activeTab === 'delivery'
							? 'bg-[#FFFFFF] font-semibold text-[#1E251A] shadow-[0_2px_8px_rgba(30,37,26,0.06)]'
							: 'text-[#4E5C46] hover:text-[#1E251A]'}"
					>
						Shipping
					</button>
				</div>

				<div class="mt-4">
					{#if activeTab === 'highlights'}
						{#if highlights.length > 0}
							<ul class="space-y-2 text-xs text-[#4E5C46]">
								{#each highlights as line, i (`${i}-${line}`)}
									<li class="flex items-start gap-2.5 rounded-xl bg-[#FAF5EE] px-3 py-2">
										<span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D3A25D]"></span>
										<span class="break-words text-[#1E251A]">{line}</span>
									</li>
								{/each}
							</ul>
						{:else}
							<p class="text-xs text-[#4E5C46]">Crafted for everyday wear and gifting.</p>
						{/if}
					{:else if activeTab === 'specs'}
						{#if detailPairs.length > 0}
							<dl class="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-2xl bg-[#FAF5EE] p-3.5 text-xs">
								{#each detailPairs as [label, value], i (`${i}-${label}`)}
									<div class="min-w-0">
										<dt class="text-[10px] uppercase tracking-[0.12em] text-[#4E5C46]/75">{label}</dt>
										<dd class="truncate font-medium text-[#1E251A]">{value}</dd>
									</div>
								{/each}
							</dl>
						{:else}
							<p class="text-xs text-[#4E5C46]">Standard specifications apply.</p>
						{/if}
					{:else}
						<div class="space-y-2 rounded-2xl bg-[#FAF5EE] p-3.5 text-xs text-[#4E5C46]">
							<p><strong class="text-[#1E251A]">Dispatch:</strong> {dispatchText}.</p>
							<p><strong class="text-[#1E251A]">Delivery:</strong> {deliveryText}.</p>
							<p><strong class="text-[#1E251A]">Returns:</strong> No Exchanges: Because each item is custom-made with your personal details and photos, no returns or exchanges are available once the order is placed.</p>
						</div>
					{/if}
				</div>
			</div>
		</section>
	</div>

	{#if related.length > 0}
		<section class="mt-14 border-t border-[#1E251A]/[0.07] pt-9">
			<h2 class="mb-5 text-2xl font-semibold tracking-[-0.02em] text-[#1E251A]">More in this collection</h2>
			<div class="grid grid-cols-2 gap-4 md:grid-cols-4">
				{#each related as rel, i (rel.id ?? `${i}-${rel.slug ?? rel.href}`)}
					<EditorialCard
						item={rel}
						{region}
						onSelect={(chosen) => goto(chosen?.href || `/products/${chosen?.slug || chosen?.id}`)}
					/>
				{/each}
			</div>
		</section>
	{/if}
</main>

{#if addedToast}
	<div class="fixed right-5 bottom-44 z-50 flex items-center gap-3 rounded-full bg-[#2E3B29] px-4 py-2.5 text-xs font-medium text-[#FAF5EE] shadow-[0_12px_28px_rgba(30,37,26,0.28)] sm:bottom-6">
		<span>Added to cart</span>
		<button
			type="button"
			onclick={() => goto('/cart')}
			class="cursor-pointer rounded-full bg-[#D3A25D] px-2.5 py-0.5 text-[11px] font-bold text-[#1E251A] transition hover:brightness-105"
		>
			View Cart →
		</button>
	</div>
{/if}

{#if sizeGuideOpen}
	<div
		role="dialog"
		aria-modal="true"
		aria-label="Size and Fit Guide"
		class="fixed inset-0 z-50 flex items-center justify-center bg-[#1E251A]/45 p-4 backdrop-blur-xs"
		onclick={() => (sizeGuideOpen = false)}
	>
		<div
			class="w-full max-w-md rounded-3xl bg-[#FAF5EE] p-6 text-[#1E251A] shadow-2xl"
			onclick={(e) => e.stopPropagation()}
		>
			<div class="flex items-center justify-between">
				<h3 class="text-xl font-semibold tracking-[-0.02em] text-[#1E251A]">Size &amp; Fit Guide</h3>
				<button
					type="button"
					onclick={() => (sizeGuideOpen = false)}
					class="cursor-pointer rounded-full bg-[#E9E3D6]/70 px-2.5 py-1 text-xs font-semibold text-[#1E251A] hover:bg-[#E9E3D6]"
				>
					✕
				</button>
			</div>
			<p class="mt-2 text-xs text-[#4E5C46]">
				Relaxed everyday fit. If you prefer a closer silhouette, consider sizing down.
			</p>
			<div class="mt-4 overflow-hidden rounded-2xl bg-[#FFFFFF] text-xs shadow-[0_4px_16px_rgba(30,37,26,0.04)]">
				<table class="w-full text-left">
					<thead class="bg-[#E9E3D6]/60 text-[10px] uppercase tracking-wider text-[#4E5C46]">
						<tr>
							<th class="px-3 py-2">Size</th>
							<th class="px-3 py-2">Waist (in)</th>
							<th class="px-3 py-2">Length (in)</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-[#1E251A]/[0.06] tabular-nums">
						<tr><td class="px-3 py-2 font-medium">S</td><td class="px-3 py-2">28–30</td><td class="px-3 py-2">40</td></tr>
						<tr><td class="px-3 py-2 font-medium">M</td><td class="px-3 py-2">31–33</td><td class="px-3 py-2">41</td></tr>
						<tr><td class="px-3 py-2 font-medium">L</td><td class="px-3 py-2">34–36</td><td class="px-3 py-2">42</td></tr>
						<tr><td class="px-3 py-2 font-medium">XL</td><td class="px-3 py-2">37–39</td><td class="px-3 py-2">42.5</td></tr>
					</tbody>
				</table>
			</div>
		</div>
	</div>
{/if}

{#if lightboxOpen}
	<div
		role="dialog"
		aria-modal="true"
		aria-label="Product image lightbox"
		class="fixed inset-0 z-50 flex items-center justify-center bg-[#1E251A]/90 p-4 backdrop-blur-sm"
		onclick={() => (lightboxOpen = false)}
	>
		<button
			type="button"
			onclick={() => (lightboxOpen = false)}
			class="absolute top-5 right-5 cursor-pointer rounded-full bg-[#FAF5EE]/15 px-3.5 py-1.5 text-xs font-semibold text-[#FAF5EE] hover:bg-[#FAF5EE]/25"
		>
			Close ✕
		</button>
		<img
			src={activeImage}
			alt={displayHeading}
			class="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
			onclick={(e) => e.stopPropagation()}
		/>
	</div>
{/if}

<!-- Mobile Sticky Purchase Bar -->
<div class="fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] z-40 flex items-center gap-2 border-t border-[#1E251A]/[0.07] bg-[#FFFFFF]/95 px-3 py-2.5 backdrop-blur-xl sm:hidden">
	<div class="qty-pill flex h-10 shrink-0 items-center rounded-full border border-[#1E251A]/10 bg-[#FAF5EE] px-1">
		<button
			type="button"
			onclick={decrementQty}
			disabled={isOutOfStock}
			aria-label="Decrease quantity"
			class="qty-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-[#1E251A] disabled:cursor-not-allowed disabled:opacity-40"
		>
			−
		</button>
		{#key quantity}
			<input
				type="number"
				min="1"
				max="99"
				bind:value={quantity}
				disabled={isOutOfStock}
				aria-label="Quantity"
				class="qty-pop w-9 shrink-0 bg-transparent text-center text-xs font-semibold tabular-nums text-[#1E251A] outline-none disabled:opacity-50"
			/>
		{/key}
		<button
			type="button"
			onclick={incrementQty}
			disabled={isOutOfStock}
			aria-label="Increase quantity"
			class="qty-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-[#1E251A] disabled:cursor-not-allowed disabled:opacity-40"
		>
			+
		</button>
	</div>
	<button
		type="button"
		onclick={addToCart}
		disabled={isOutOfStock}
		class="cta-btn h-10 min-w-0 flex-1 whitespace-nowrap rounded-full text-xs font-semibold text-[#FAF5EE] {isOutOfStock
			? 'cursor-not-allowed bg-[#4E5C46]/35 opacity-60'
			: addedToast
				? 'cta-added-pop cursor-pointer bg-[#2E3B29]'
				: 'cursor-pointer bg-[#4E5C46]'}"
	>
		{isOutOfStock ? 'Sold Out' : addedToast ? 'Added ✓' : 'Add'}
	</button>
	<button
		type="button"
		onclick={buyNow}
		disabled={isOutOfStock}
		class="cta-btn h-10 min-w-0 flex-[1.2] whitespace-nowrap rounded-full text-xs font-semibold text-[#FAF5EE] {isOutOfStock
			? 'cursor-not-allowed bg-[#2E3B29]/35 opacity-60'
			: 'cta-shimmer cursor-pointer bg-[#2E3B29]'}"
	>
		{isOutOfStock ? 'Unavailable' : `Buy · ${totalPriceLabel}`}
	</button>
</div>

<style>
	.gallery-slide-in {
		animation: gallerySlide 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	@keyframes gallerySlide {
		from {
			opacity: 0.45;
			transform: translate3d(var(--slide-from, 28px), 0, 0);
		}
		to {
			opacity: 1;
			transform: translate3d(0, 0, 0);
		}
	}

	.variant-btn {
		transition:
			transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1),
			background-color 0.2s ease,
			border-color 0.2s ease,
			box-shadow 0.2s ease,
			color 0.2s ease;
	}

	.variant-btn:hover {
		transform: translateY(-2px);
		box-shadow: 0 6px 14px rgba(30, 37, 26, 0.1);
	}

	.variant-btn:active {
		transform: scale(0.94);
	}

	.variant-btn-active {
		animation: variantPop 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	@keyframes variantPop {
		0% {
			transform: scale(0.95);
		}
		60% {
			transform: scale(1.04);
		}
		100% {
			transform: scale(1);
		}
	}

	.variant-dot-pop {
		animation: dotPop 0.26s cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	@keyframes dotPop {
		from {
			transform: scale(0);
			opacity: 0;
		}
		to {
			transform: scale(1);
			opacity: 1;
		}
	}

	.variant-pulse-ring {
		position: relative;
	}

	.variant-pulse-ring::after {
		content: '';
		position: absolute;
		inset: -3px;
		border-radius: 9999px;
		border: 2px solid rgba(46, 59, 41, 0.35);
		pointer-events: none;
		animation: subtlePulseRing 2.6s ease-out infinite;
	}

	@keyframes subtlePulseRing {
		0% {
			transform: scale(0.98);
			opacity: 0.7;
		}
		70% {
			transform: scale(1.06);
			opacity: 0;
		}
		100% {
			transform: scale(1.06);
			opacity: 0;
		}
	}

	.qty-pill {
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease,
			background-color 0.2s ease;
	}

	.qty-pill:hover {
		box-shadow: 0 4px 12px rgba(30, 37, 26, 0.08);
	}

	.qty-btn {
		transition:
			transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1),
			background-color 0.18s ease,
			color 0.18s ease;
	}

	.qty-btn:not(:disabled):hover {
		transform: scale(1.08);
	}

	.qty-btn:not(:disabled):active {
		transform: scale(0.86);
	}

	.qty-pop {
		animation: qtyBump 0.22s cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	@keyframes qtyBump {
		0% {
			transform: scale(0.8);
			opacity: 0.6;
		}
		60% {
			transform: scale(1.18);
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	.cta-btn {
		position: relative;
		overflow: hidden;
		transition:
			transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1),
			background-color 0.2s ease,
			box-shadow 0.22s ease;
	}

	.cta-btn:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.cta-btn:not(:disabled):active {
		transform: scale(0.95);
	}

	.cta-added-pop {
		animation: ctaPop 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	@keyframes ctaPop {
		0% {
			transform: scale(0.94);
		}
		55% {
			transform: scale(1.05);
		}
		100% {
			transform: scale(1);
		}
	}

	.cta-shimmer::after {
		content: '';
		position: absolute;
		inset: 0;
		width: 45%;
		background: linear-gradient(
			115deg,
			transparent 0%,
			rgba(250, 245, 238, 0.24) 50%,
			transparent 100%
		);
		transform: translateX(-160%) skewX(-18deg);
		pointer-events: none;
		animation: shimmerSweep 3.8s ease-in-out infinite;
	}

	@keyframes shimmerSweep {
		0%, 62% {
			transform: translateX(-160%) skewX(-18deg);
		}
		100% {
			transform: translateX(320%) skewX(-18deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.gallery-slide-in,
		.variant-btn,
		.variant-btn-active,
		.variant-dot-pop,
		.variant-pulse-ring::after,
		.qty-pill,
		.qty-btn,
		.qty-pop,
		.cta-btn,
		.cta-added-pop,
		.cta-shimmer::after {
			animation: none !important;
			transition: none !important;
			transform: none !important;
		}
	}
</style>