<script>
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

	let { data } = $props();

	const product = $derived(data.product);
	const related = $derived(data.related ?? []);
	const region = $derived(data.region === 'US' ? 'US' : 'IN');

	const variants = $derived(Array.isArray(product?.variants) ? product.variants : []);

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

	let selectedColor = $state(variants[0] ? extractColor(variants[0]) : '');
	let selectedSize = $state(
		variants[0] ? extractSize(variants[0]) || product?.sizes?.[0] || '' : product?.sizes?.[0] ?? ''
	);
	let activeImageIndex = $state(0);
	let quantity = $state(1);
	let orderRef = $state('');
	let mediaNote = $state('');
	let customFieldValues = $state({});
	let cartCount = $state(0);
	let addedToast = $state(false);
	let descriptionExpanded = $state(false);
	let heroLoaded = $state(false);
	let heroImgEl = $state(null);

	$effect(() => {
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
		if (matchingVariants.length === 0) return null;
		const sizeTarget = String(selectedSize ?? '').toLowerCase();
		const exact = matchingVariants.find((v) => extractSize(v).toLowerCase() === sizeTarget);
		return exact ?? matchingVariants[0];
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

	const displayGallery = $derived.by(() => {
		const urls = [];

		if (activeVariant) {
			if (activeVariant.image_url) urls.push(String(activeVariant.image_url).trim());
			const vGallery = parseJsonObject(activeVariant.gallery) ?? activeVariant.gallery;
			if (Array.isArray(vGallery)) {
				for (const g of vGallery) {
					const u = typeof g === 'string' ? g : g?.url;
					if (u) urls.push(String(u).trim());
				}
			}
		}

		if (urls.length === 0 && Array.isArray(product?.gallery)) {
			for (const g of product.gallery) {
				const u = typeof g === 'string' ? g : g?.url;
				if (u) urls.push(String(u).trim());
			}
		}

		const unique = [...new Set(urls.filter(Boolean))];
		return unique.length > 0 ? unique : [FALLBACK_PRODUCT_IMAGE];
	});

	const activeImage = $derived(
		displayGallery[activeImageIndex] ?? displayGallery[0] ?? FALLBACK_PRODUCT_IMAGE
	);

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
		String(product.short_summary ?? product.summary ?? '').trim()
	);
	const rawDescription = $derived(String(product.description ?? '').trim());
	const isLoremDescription = $derived(/lorem ipsum/i.test(rawDescription));
	const highlights = $derived(
		normalizeHighlights(product.highlights ?? product.benefits ?? product.features)
	);
	const detailPairs = $derived.by(() => {
		const pairs = [];
		if (product.brand) pairs.push(['Brand', product.brand]);
		if (product.category_name) pairs.push(['Category', product.category_name]);
		if (product.subcategory_name) pairs.push(['Subcategory', product.subcategory_name]);
		if (activeVariant?.sku || product.sku) pairs.push(['SKU', activeVariant?.sku ?? product.sku]);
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
		activeImageIndex = 0;

		const target = String(color).toLowerCase();
		const colorVars = variants.filter((v) => extractColor(v).toLowerCase() === target);
		if (colorVars.length === 0) return;

		const currentSizeTarget = String(selectedSize ?? '').toLowerCase();
		const exactMatch = colorVars.find(
			(v) => extractSize(v).toLowerCase() === currentSizeTarget
		);

		if (!exactMatch) {
			const fallbackSize = extractSize(colorVars[0]);
			if (fallbackSize) selectedSize = fallbackSize;
		}
	}

	function selectSize(size) {
		selectedSize = size;
		activeImageIndex = 0;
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
		const unitPrice = activePricing?.current ?? Number(product.price ?? 0);
		const item = {
			id: product.id,
			variantId: activeVariant?.id ?? null,
			slug: product.slug,
			title: product.title ?? product.name,
			href: product.href,
			color: selectedColor || null,
			size: selectedSize || null,
			qty: quantity,
			unitPrice,
			image: activeImage,
			region,
			orderRef: orderRef.trim(),
			mediaNote: mediaNote.trim(),
			customFields: customFieldValues
		};

		try {
			const existing = JSON.parse(localStorage.getItem('tol_cart') ?? '[]');
			existing.push(item);
			localStorage.setItem('tol_cart', JSON.stringify(existing));
			cartCount = existing.reduce((sum, i) => sum + (i.qty || 1), 0);
		} catch {
			cartCount += quantity;
		}

		addedToast = true;
		setTimeout(() => (addedToast = false), 2200);
	}

	function buyNow() {
		addToCart();
		goto('/cart');
	}
</script>

<Header spacer={true} {cartCount} />

<main class="mx-auto max-w-[1320px] px-4 pt-5 pb-32 md:px-10 md:pb-16">
	<!-- Top Bar -->
	<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
		<div class="flex min-w-0 flex-wrap items-center gap-2.5">
			<button
				type="button"
				onclick={goBack}
				class="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-black/15 bg-white px-3.5 py-1.5 text-xs font-medium text-[#1C1E1B] shadow-xs transition hover:border-[#1C1E1B]/40 hover:bg-black/5"
			>
				<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
					<path d="m15 18-6-6 6-6" />
				</svg>
				<span>Back</span>
			</button>

			<nav aria-label="Breadcrumb" class="flex min-w-0 items-center gap-1.5 text-xs text-[#1C1E1B]/55">
				<a href="/home" class="shrink-0 no-underline hover:text-[#1C1E1B]">Home</a>
				<span>/</span>
				{#if product.category_name}
					<a
						href={`/home?category=${encodeURIComponent(product.category_id ?? '')}`}
						class="shrink-0 no-underline hover:text-[#1C1E1B]"
					>
						{product.category_name}
					</a>
					<span>/</span>
				{/if}
				<span class="max-w-[160px] truncate font-medium text-[#1C1E1B]">
					{product.title ?? product.name}
				</span>
			</nav>
		</div>
	</div>

	<div class="grid grid-cols-1 gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-12">
		<!-- Gallery Column -->
		<section class="flex min-w-0 flex-col gap-3 lg:sticky lg:top-24">
			<div class="relative aspect-[4/4.3] w-full overflow-hidden rounded-[28px] border border-black/10 bg-white shadow-[0_12px_36px_rgba(28,30,27,0.06)]">
				{#if !heroLoaded}
					<div class="absolute inset-0 animate-pulse bg-black/[0.05]" aria-hidden="true"></div>
				{/if}
				<img
					bind:this={heroImgEl}
					src={activeImage}
					alt={`${product.title ?? product.name}${selectedColor ? ` - ${selectedColor}` : ''}`}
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
					class="h-full w-full object-cover transition-opacity duration-500 ease-out {heroLoaded
						? 'opacity-100'
						: 'opacity-0'}"
				/>
				{#if activePricing?.discountPct > 0}
					<span class="absolute top-4 left-4 rounded-full bg-[#1C1E1B] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#F7F3EE]">
						{activePricing.discountPct}% OFF
					</span>
				{/if}
			</div>

			{#if displayGallery.length > 1}
				<div class="flex gap-2.5 overflow-x-auto pb-1">
					{#each displayGallery as img, i (`${i}-${img}`)}
						<button
							type="button"
							onclick={() => (activeImageIndex = i)}
							class="h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-2xl border transition {activeImageIndex === i
								? 'border-[#2563EB] ring-2 ring-[#2563EB]/25'
								: 'border-black/10 opacity-70 hover:opacity-100'}"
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

		<!-- Details Card -->
		<section class="relative z-10 min-w-0 rounded-[28px] border border-black/10 bg-white/90 p-5 shadow-[0_8px_28px_rgba(28,30,27,0.04)] sm:p-7">
			<div class="flex flex-wrap items-center justify-between gap-2">
				{#if product.sku || activeVariant?.sku}
					<span class="max-w-full truncate rounded-full bg-[#F7F3EE] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">
						{activeVariant?.sku ?? product.sku}
					</span>
				{/if}
				{#if activeVariant?.stock_qty != null}
					<span class="text-[11px] font-medium text-emerald-700">
						{activeVariant.stock_qty > 0 ? `${activeVariant.stock_qty} in stock` : 'Out of stock'}
					</span>
				{/if}
			</div>

			<h1 class="mt-3 line-clamp-2 break-words font-serif text-2xl leading-snug tracking-tight text-[#1C1E1B] sm:text-3xl">
				{product.title ?? product.name}
			</h1>

			<div class="mt-3 flex flex-wrap items-baseline gap-3">
				<span class="text-3xl font-semibold tracking-tight text-[#1C1E1B]">
					{activePricing?.currentLabel || formatMoney(product.price, region)}
				</span>
				{#if activePricing?.scratchLabel}
					<span class="text-sm text-[#1C1E1B]/45 line-through">
						{activePricing.scratchLabel}
					</span>
				{/if}
				{#if selectedColor || (sizeOptions.length > 0 && selectedSize)}
					<span class="text-[11px] text-[#1C1E1B]/55">
						{[selectedColor, sizeOptions.length > 0 ? selectedSize : ''].filter(Boolean).join(' · ')}
					</span>
				{/if}
			</div>

			{#if shortSummary}
				<p class="mt-3 break-words text-sm font-medium text-[#1C1E1B]/85">
					{shortSummary}
				</p>
			{/if}

			{#if rawDescription && !isLoremDescription}
				<div class="mt-3">
					<p class="break-words text-sm leading-relaxed text-[#1C1E1B]/75 {descriptionExpanded ? '' : 'line-clamp-3'}">
						{rawDescription}
					</p>
					{#if rawDescription.length > 180}
						<button
							type="button"
							onclick={() => (descriptionExpanded = !descriptionExpanded)}
							class="mt-1.5 cursor-pointer text-xs font-semibold text-[#2563EB] hover:underline"
						>
							{descriptionExpanded ? 'Show less' : 'Read more'}
						</button>
					{/if}
				</div>
			{:else if isLoremDescription}
				<p class="mt-3 text-xs text-[#1C1E1B]/50">
					Placeholder description in DB (Lorem Ipsum) — showing summary and highlights below.
				</p>
			{/if}

			<!-- Color Swatches -->
			{#if colorOptions.length > 0}
				<div class="mt-6 border-t border-black/10 pt-5">
					<div class="mb-2.5 flex items-center justify-between text-xs">
						<span class="font-semibold uppercase tracking-wider text-[#1C1E1B]/75">Color</span>
						<span class="font-medium capitalize text-[#1C1E1B]">{selectedColor}</span>
					</div>
					<div class="flex flex-wrap gap-2">
						{#each colorOptions as color, i (`${i}-${color}`)}
							{@const active = selectedColor.toLowerCase() === color.toLowerCase()}
							{@const swatch = getSwatchHex(color)}
							<button
								type="button"
								onclick={() => selectColor(color)}
								class="inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium capitalize transition {active
									? 'border-[#1C1E1B] bg-[#1C1E1B] text-[#F7F3EE] shadow-xs'
									: 'border-black/15 bg-[#F7F3EE]/60 text-[#1C1E1B] hover:border-[#1C1E1B]/45 hover:bg-white'}"
							>
								{#if swatch}
									<span
										class="h-3.5 w-3.5 rounded-full border border-black/20"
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
				<div class="mt-5 border-t border-black/10 pt-5">
					<div class="mb-2.5 flex items-center justify-between text-xs">
						<span class="font-semibold uppercase tracking-wider text-[#1C1E1B]/75">Size</span>
						<span class="font-medium text-[#1C1E1B]">{selectedSize}</span>
					</div>
					<div class="flex flex-wrap gap-2">
						{#each sizeOptions as size, i (`${i}-${size}`)}
							<button
								type="button"
								onclick={() => selectSize(size)}
								class="cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition {selectedSize === size
									? 'border-[#2563EB] bg-[#2563EB] text-white shadow-xs'
									: 'border-black/15 bg-[#F7F3EE]/60 text-[#1C1E1B] hover:border-[#1C1E1B]/45 hover:bg-white'}"
							>
								{size}
							</button>
						{/each}
					</div>
				</div>
			{/if}

			{#if buyerFields.length > 0 || isVideoLinked}
				<div class="mt-5 space-y-2.5 rounded-2xl border border-black/10 bg-[#F7F3EE]/75 p-4">
					<p class="text-xs font-semibold text-[#1C1E1B]">
						Custom Frame Details
					</p>
					{#each buyerFields as field, i (`${i}-${field.id}`)}
						{#if field.type === 'image' || field.type === 'photo'}
							<label class="block text-[11px] font-medium text-[#1C1E1B]/75">
								{field.label}
								<input
									type="file"
									accept="image/*"
									onchange={(e) => {
										const file = e.currentTarget.files?.[0];
										customFieldValues = { ...customFieldValues, [field.id]: file?.name ?? '' };
									}}
									class="mt-1 block w-full text-xs text-[#1C1E1B]"
								/>
							</label>
						{:else if field.type === 'video'}
							<input
								type="text"
								bind:value={customFieldValues[field.id]}
								placeholder="{field.label} (Google Drive / video link)"
								class="w-full rounded-xl border border-black/12 bg-white px-3 py-2 text-xs text-[#1C1E1B] outline-none focus:border-[#2563EB]"
							/>
						{:else}
							<input
								type="text"
								bind:value={customFieldValues[field.id]}
								placeholder={field.label}
								class="w-full rounded-xl border border-black/12 bg-white px-3 py-2 text-xs text-[#1C1E1B] outline-none focus:border-[#2563EB]"
							/>
						{/if}
					{/each}
					{#if isVideoLinked}
						<input
							type="text"
							bind:value={orderRef}
							placeholder="Marketplace Order ID (Amazon / Flipkart)"
							class="w-full rounded-xl border border-black/12 bg-white px-3 py-2 text-xs text-[#1C1E1B] outline-none focus:border-[#2563EB]"
						/>
						<input
							type="text"
							bind:value={mediaNote}
							placeholder="Photo / video drive link or WhatsApp note"
							class="w-full rounded-xl border border-black/12 bg-white px-3 py-2 text-xs text-[#1C1E1B] outline-none focus:border-[#2563EB]"
						/>
					{/if}
				</div>
			{/if}

			<!-- Desktop Action Row -->
			<div class="mt-6 hidden items-center gap-3 border-t border-black/10 pt-5 sm:flex">
				<div class="flex h-12 shrink-0 items-center rounded-full border border-black/15 bg-[#F7F3EE] px-1.5">
					<button
						type="button"
						onclick={decrementQty}
						aria-label="Decrease quantity"
						class="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-base font-semibold text-[#1C1E1B] transition hover:bg-black/5"
					>
						−
					</button>
					<input
						type="number"
						min="1"
						max="99"
						bind:value={quantity}
						aria-label="Quantity"
						class="w-10 shrink-0 bg-transparent text-center text-xs font-semibold tabular-nums text-[#1C1E1B] outline-none"
					/>
					<button
						type="button"
						onclick={incrementQty}
						aria-label="Increase quantity"
						class="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-base font-semibold text-[#1C1E1B] transition hover:bg-black/5"
					>
						+
					</button>
				</div>

				<button
					type="button"
					onclick={addToCart}
					class="h-12 min-w-0 flex-1 cursor-pointer rounded-full border border-[#1C1E1B] bg-white px-5 text-xs font-semibold text-[#1C1E1B] transition hover:bg-black/5"
				>
					{addedToast ? 'Added to Cart ✓' : 'Add to Cart'}
				</button>

				<button
					type="button"
					onclick={buyNow}
					class="h-12 min-w-0 flex-1 cursor-pointer rounded-full bg-[#1C1E1B] px-5 text-xs font-semibold text-[#F7F3EE] transition hover:bg-[#2563EB]"
				>
					Buy Now
				</button>
			</div>

			<!-- Highlights & Product Details -->
			{#if highlights.length > 0 || detailPairs.length > 0}
				<div class="mt-6 space-y-4 border-t border-black/10 pt-5">
					{#if highlights.length > 0}
						<div>
							<h2 class="text-xs font-semibold uppercase tracking-wider text-[#1C1E1B]/75">
								Highlights
							</h2>
							<ul class="mt-2 space-y-1.5 text-xs text-[#1C1E1B]/80">
								{#each highlights as line, i (`${i}-${line}`)}
									<li class="flex items-start gap-2">
										<span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1C1E1B]"></span>
										<span class="break-words">{line}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}

					{#if detailPairs.length > 0}
						<dl class="grid grid-cols-2 gap-x-4 gap-y-2 rounded-2xl bg-[#F7F3EE]/80 p-3.5 text-xs">
							{#each detailPairs as [label, value], i (`${i}-${label}`)}
								<div class="min-w-0">
									<dt class="text-[10px] uppercase tracking-wider text-[#1C1E1B]/50">{label}</dt>
									<dd class="truncate font-medium text-[#1C1E1B]">{value}</dd>
								</div>
							{/each}
						</dl>
					{/if}
				</div>
			{/if}
		</section>
	</div>

	{#if related.length > 0}
		<section class="mt-14 border-t border-black/10 pt-9">
			<h2 class="mb-5 font-serif text-2xl text-[#1C1E1B]">More in this collection</h2>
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

<!-- Mobile Sticky Purchase Bar -->
<div class="fixed inset-x-0 bottom-[56px] z-40 flex items-center gap-2 border-t border-black/10 bg-[#F7F3EE]/95 px-3 py-2.5 backdrop-blur-xl sm:hidden">
	<div class="flex h-10 shrink-0 items-center rounded-full border border-black/15 bg-white px-1">
		<button
			type="button"
			onclick={decrementQty}
			aria-label="Decrease quantity"
			class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-sm font-semibold text-[#1C1E1B]"
		>
			−
		</button>
		<input
			type="number"
			min="1"
			max="99"
			bind:value={quantity}
			aria-label="Quantity"
			class="w-9 shrink-0 bg-transparent text-center text-xs font-semibold tabular-nums text-[#1C1E1B] outline-none"
		/>
		<button
			type="button"
			onclick={incrementQty}
			aria-label="Increase quantity"
			class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-sm font-semibold text-[#1C1E1B]"
		>
			+
		</button>
	</div>
	<button
		type="button"
		onclick={addToCart}
		class="h-10 min-w-0 flex-1 cursor-pointer rounded-full border border-[#1C1E1B] bg-white text-xs font-semibold text-[#1C1E1B]"
	>
		{addedToast ? 'Added ✓' : 'Add'}
	</button>
	<button
		type="button"
		onclick={buyNow}
		class="h-10 min-w-0 flex-1 cursor-pointer rounded-full bg-[#1C1E1B] text-xs font-semibold text-[#F7F3EE]"
	>
		Buy Now
	</button>
</div>