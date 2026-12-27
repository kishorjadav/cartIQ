<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { cubicOut } from 'svelte/easing';
	import { flip } from 'svelte/animate';
	import { fade, fly, slide } from 'svelte/transition';
	import Header from '$lib/components/Header.svelte';
	import { region as regionStore } from '$lib/region.js';
	import { FALLBACK_PRODUCT_IMAGE, formatMoney } from '$lib/catalog/productCard.js';

	const STORAGE_KEY = 'tol_cart';
	const SAVED_KEY = 'tol_saved_items';
	const FREE_DELIVERY_MIN_INR = 600;
	const FREE_DELIVERY_MIN_USD = 25;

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
	let expandedKeys = $state({});
	let loaded = $state(false);
	let promoCode = $state('');
	let promoApplied = $state(false);
	let promoMessage = $state('');
	let orderNote = $state('');
	let checkoutDone = $state(false);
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
		items.length === 0 || qualifiesForFreeDelivery
			? 0
			: activeRegion === 'US'
				? 12
				: 99
	);
	const discountAmount = $derived(promoApplied ? Math.round(subtotal * 0.1) : 0);
	const grandTotal = $derived(Math.max(0, subtotal - discountAmount + shippingFee));

	function showToast(msg) {
		toast = msg;
		setTimeout(() => {
			if (toast === msg) toast = '';
		}, 2200);
	}

	function emitCartUpdated() {
		if (typeof window !== 'undefined') {
			window.dispatchEvent(new CustomEvent('tol:cart-updated'));
		}
	}

	function buildMergeKey(entry) {
		const customSig = JSON.stringify(entry?.customFields ?? {});
		return [
			String(entry?.id ?? entry?.slug ?? entry?.title ?? '').trim().toLowerCase(),
			String(entry?.variantId ?? '').trim().toLowerCase(),
			String(entry?.color ?? '').trim().toLowerCase(),
			String(entry?.size ?? '').trim().toLowerCase(),
			String(entry?.orderRef ?? '').trim().toLowerCase(),
			String(entry?.mediaNote ?? '').trim().toLowerCase(),
			customSig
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
				brand: entry.brand ?? 'Treasure Of Memories',
				category: entry.category ?? entry.category_name ?? null,
				href: entry.href ?? (entry.slug ? `/products/${entry.slug}` : '/home'),
				color: entry.color ?? null,
				size: entry.size ?? null,
				qty,
				unitPrice,
				image: entry.image || FALLBACK_PRODUCT_IMAGE,
				region: entry.region === 'US' ? 'US' : 'IN',
				orderRef: entry.orderRef ?? '',
				mediaNote: entry.mediaNote ?? '',
				customFields:
					entry.customFields && typeof entry.customFields === 'object' ? entry.customFields : {}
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
		const merged = consolidateItems(nextItems);
		items = merged;
		if (writeStorage) {
			try {
				localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
				emitCartUpdated();
			} catch {
				// ignore storage errors
			}
		}
	}

	function persistSaved(nextSaved) {
		savedItems = nextSaved;
		try {
			localStorage.setItem(SAVED_KEY, JSON.stringify(nextSaved));
		} catch {
			// ignore storage errors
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
		const next = items.filter((_, i) => i !== index);
		persistCart(next);
		showToast('Removed from bag');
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

	function completeOrder() {
		if (items.length === 0) return;
		checkoutDone = true;
		persistCart([]);
	}

	function getSwatchHex(colorName) {
		if (!colorName) return null;
		return COLOR_SWATCHES[String(colorName).trim().toLowerCase()] ?? null;
	}

	function formatCustomEntries(customFields) {
		if (!customFields || typeof customFields !== 'object') return [];
		return Object.entries(customFields).filter(([, val]) => String(val ?? '').trim() !== '');
	}
</script>

<Header spacer={true} cartCount={totalQty} />

{#if toast}
	<div
		in:fly={{ y: 16, duration: 200, easing: cubicOut }}
		out:fade={{ duration: 150 }}
		class="fixed right-5 bottom-24 z-50 rounded-full bg-[#1C1E1B] px-4 py-2 text-xs font-medium text-[#F7F3EE] shadow-xl md:bottom-6"
	>
		{toast}
	</div>
{/if}

<main class="mx-auto w-full max-w-[1340px] overflow-x-clip px-3.5 pt-5 pb-36 sm:px-6 md:px-10 md:pt-7 md:pb-16">
	<!-- Header -->
	<div class="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-black/10 pb-4">
		<div class="min-w-0">
			<div class="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#1C1E1B]/55">
				<span class="inline-block h-1.5 w-1.5 rounded-full bg-[#1C1E1B]"></span>
				<span>The Order Loft Bag</span>
			</div>
			<h1 class="mt-1 font-serif text-2xl tracking-tight text-[#1C1E1B] sm:text-3xl md:text-[2.45rem]">
				Your <span class="italic text-[#1C1E1B]/70">Cart</span>
			</h1>
		</div>

		<div class="flex shrink-0 items-center gap-2">
			<span class="rounded-full border border-black/12 bg-[#FAF6F1] px-3 py-1.5 text-xs font-semibold text-[#1C1E1B] tabular-nums">
				{items.length} {items.length === 1 ? 'item' : 'items'} · {totalQty} units
			</span>
			{#if items.length > 0}
				<button
					type="button"
					onclick={clearCart}
					class="cursor-pointer rounded-full border border-black/12 bg-white px-3 py-1.5 text-xs font-medium text-[#1C1E1B]/70 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700"
				>
					Clear
				</button>
			{/if}
		</div>
	</div>

	{#if checkoutDone}
		<div
			in:fly={{ y: 14, duration: 260, easing: cubicOut }}
			class="rounded-[32px] border border-black/10 bg-white p-8 text-center shadow-[0_16px_40px_-20px_rgba(28,30,27,0.14)] sm:p-12"
		>
			<span class="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-lg font-bold text-emerald-800">
				✓
			</span>
			<h2 class="mt-4 font-serif text-3xl text-[#1C1E1B]">Order draft saved</h2>
			<p class="mx-auto mt-2 max-w-md text-sm text-[#1C1E1B]/70">
				Your bag has been cleared for checkout. You can continue browsing editions or return to the catalog anytime.
			</p>
			<button
				type="button"
				onclick={() => goto('/home')}
				class="mt-6 cursor-pointer rounded-full bg-[#1C1E1B] px-6 py-3 text-xs font-semibold text-[#F7F3EE] transition hover:opacity-95"
			>
				Continue Shopping
			</button>
		</div>
	{:else if !loaded}
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.38fr)_minmax(320px,0.62fr)]">
			<div class="h-64 animate-pulse rounded-[28px] bg-white/70"></div>
			<div class="h-64 animate-pulse rounded-[28px] bg-white/70"></div>
		</div>
	{:else if items.length === 0}
		<div
			in:fade={{ duration: 180 }}
			class="rounded-[32px] border border-black/10 bg-white/95 p-10 text-center shadow-[0_12px_32px_-18px_rgba(28,30,27,0.12)]"
		>
			<p class="font-serif text-2xl text-[#1C1E1B]">Your cart is currently empty</p>
			<p class="mx-auto mt-2 max-w-md text-sm text-[#1C1E1B]/65">
				Select a color and size on any product page and hit <strong class="text-[#1C1E1B]">Buy Now</strong> to list it here.
			</p>
			<button
				type="button"
				onclick={() => goto('/home')}
				class="mt-6 cursor-pointer rounded-full bg-[#1C1E1B] px-6 py-3 text-xs font-semibold text-[#F7F3EE] transition hover:opacity-95"
			>
				Explore Catalog
			</button>
		</div>
	{:else}
		<!-- Free Delivery Progress -->
		<div class="mb-5 rounded-2xl border border-black/10 bg-[#FAF6F1] px-4 py-3 text-xs text-[#1C1E1B]">
			<div class="flex flex-wrap items-center justify-between gap-2">
				{#if qualifiesForFreeDelivery}
					<span class="font-semibold text-emerald-800">✓ Free Delivery unlocked</span>
				{:else}
					<span>
						Add <strong class="tabular-nums">{formatMoney(amountShortForFreeDelivery, activeRegion)}</strong> more for Free Delivery (over {formatMoney(freeDeliveryThreshold, activeRegion)})
					</span>
				{/if}
				<span class="font-medium text-[#1C1E1B]/60 tabular-nums">
					{Math.min(100, Math.round((subtotal / freeDeliveryThreshold) * 100))}%
				</span>
			</div>
			<div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
				<div
					class="h-full rounded-full bg-[#1C1E1B] transition-all duration-300"
					style="width: {Math.min(100, Math.round((subtotal / freeDeliveryThreshold) * 100))}%"
				></div>
			</div>
		</div>

		<div class="grid w-full grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.38fr)_minmax(320px,0.62fr)] lg:items-start lg:gap-8">
			<!-- Cart Line Items -->
			<section class="min-w-0 space-y-3 sm:space-y-3.5">
				{#each items as item, idx (item._key)}
					{@const lineTotal = item.unitPrice * item.qty}
					{@const swatch = getSwatchHex(item.color)}
					{@const isExpanded = Boolean(expandedKeys[item._key])}
					{@const customEntries = formatCustomEntries(item.customFields)}

					<article
						animate:flip={{ duration: 280, easing: cubicOut }}
						in:fly={{ y: 14, duration: 280, delay: Math.min(idx * 45, 240), easing: cubicOut }}
						out:fly={{ x: 24, duration: 200, easing: cubicOut }}
						class="cart-card min-w-0 overflow-hidden rounded-[24px] border border-black/10 bg-white p-3.5 shadow-[0_10px_28px_-20px_rgba(28,30,27,0.16)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-black/20 hover:shadow-[0_16px_34px_-20px_rgba(28,30,27,0.22)] sm:rounded-[28px] sm:p-4"
					>
						<div class="flex min-w-0 items-start gap-3.5 sm:gap-4">
							<a
								href={item.href || '/home'}
								class="group relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-black/10 bg-[#FAF6F1] sm:h-24 sm:w-24"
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
											class="block overflow-hidden capitalize text-ellipsis whitespace-nowrap font-serif text-lg leading-snug text-[#1C1E1B] no-underline transition hover:opacity-75 sm:text-[1.3rem]"
											title={item.title}
										>
											{item.title}
										</a>
										<p class="mt-0.5 text-xs text-[#1C1E1B]/65 tabular-nums">
											Price Per 1: <strong class="font-semibold text-[#1C1E1B]">{formatMoney(item.unitPrice, activeRegion)}</strong>
										</p>
									</div>

									<button
										type="button"
										onclick={() => removeItem(idx)}
										aria-label="Remove item"
										title="Remove item"
										class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#1C1E1B]/55 transition duration-150 hover:bg-red-50 hover:text-red-700 active:scale-90"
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
									{#if item.color}
										<span class="inline-flex items-center gap-1.5 rounded-full bg-[#FAF6F1] px-2.5 py-0.5 font-medium capitalize text-[#1C1E1B]">
											{#if swatch}
												<span class="h-2 w-2 rounded-full border border-black/25" style="background-color: {swatch}"></span>
											{/if}
											{item.color}
										</span>
									{/if}
									{#if item.size}
										<span class="rounded-full bg-[#FAF6F1] px-2.5 py-0.5 font-medium text-[#1C1E1B]">
											{item.size}
										</span>
									{/if}
									<button
										type="button"
										onclick={() => toggleDetails(item._key)}
										class="cursor-pointer rounded-full px-2 py-0.5 font-medium text-[#1C1E1B]/55 transition hover:bg-black/5 hover:text-[#1C1E1B]"
									>
										{isExpanded ? 'Hide details' : 'Details'}
									</button>
									<button
										type="button"
										onclick={() => moveToSaved(idx)}
										class="cursor-pointer rounded-full px-2 py-0.5 font-medium text-[#1C1E1B]/55 transition hover:bg-black/5 hover:text-[#1C1E1B]"
									>
										Save
									</button>
								</div>

								<div class="mt-3 flex items-center justify-between gap-3">
									<div class="flex h-8 items-center rounded-full border border-black/12 bg-[#FAF6F1] px-1">
										<button
											type="button"
											onclick={() => updateQty(idx, -1)}
											aria-label="Decrease quantity"
											class="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-xs font-semibold text-[#1C1E1B] transition hover:bg-black/5 active:scale-85"
										>
											−
										</button>
										{#key item.qty}
											<span
												in:fly={{ y: -6, duration: 160, easing: cubicOut }}
												class="w-8 text-center text-xs font-bold tabular-nums text-[#1C1E1B]"
											>
												{item.qty}
											</span>
										{/key}
										<button
											type="button"
											onclick={() => updateQty(idx, 1)}
											aria-label="Increase quantity"
											class="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-xs font-semibold text-[#1C1E1B] transition hover:bg-black/5 active:scale-85"
										>
											+
										</button>
									</div>

									{#key lineTotal}
										<p
											in:fade={{ duration: 160 }}
											class="shrink-0 text-lg font-bold text-[#1C1E1B] tabular-nums sm:text-xl"
										>
											{formatMoney(lineTotal, activeRegion)}
										</p>
									{/key}
								</div>
							</div>
						</div>

						{#if item.orderRef || item.mediaNote || customEntries.length > 0}
							<div
								transition:slide={{ duration: 200, easing: cubicOut }}
								class="mt-3 space-y-0.5 rounded-2xl bg-[#FAF6F1] px-3 py-2 text-[11px] text-[#1C1E1B]/75"
							>
								{#if item.orderRef}<p class="truncate"><strong class="text-[#1C1E1B]">Order:</strong> {item.orderRef}</p>{/if}
								{#if item.mediaNote}<p class="truncate"><strong class="text-[#1C1E1B]">Note:</strong> {item.mediaNote}</p>{/if}
								{#each customEntries as [key, val]}
									<p class="truncate"><strong class="text-[#1C1E1B]">{key}:</strong> {val}</p>
								{/each}
							</div>
						{/if}

						{#if isExpanded}
							<dl
								transition:slide={{ duration: 220, easing: cubicOut }}
								class="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-black/8 bg-[#FAF6F1]/80 p-3 text-[11px] sm:grid-cols-4"
							>
								<div class="min-w-0">
									<dt class="text-[10px] uppercase text-[#1C1E1B]/50">Brand</dt>
									<dd class="truncate font-semibold text-[#1C1E1B]">{item.brand}</dd>
								</div>
								<div class="min-w-0">
									<dt class="text-[10px] uppercase text-[#1C1E1B]/50">Region</dt>
									<dd class="font-semibold text-[#1C1E1B]">{item.region}</dd>
								</div>
								<div class="min-w-0">
									<dt class="text-[10px] uppercase text-[#1C1E1B]/50">SKU</dt>
									<dd class="truncate font-semibold text-[#1C1E1B]">{item.sku || 'Standard'}</dd>
								</div>
								<div class="min-w-0">
									<dt class="text-[10px] uppercase text-[#1C1E1B]/50">Variant</dt>
									<dd class="truncate font-semibold text-[#1C1E1B]">{item.variantId ?? 'Default'}</dd>
								</div>
							</dl>
						{/if}
					</article>
				{/each}
			</section>

			<!-- Order Summary -->
			<aside class="min-w-0 rounded-[28px] border border-black/10 bg-white p-5 shadow-[0_16px_38px_-20px_rgba(28,30,27,0.18)] sm:p-6 lg:sticky lg:top-24">
				<h2 class="font-serif text-2xl text-[#1C1E1B]">Order Summary</h2>

				<!-- Compact Item Breakdown -->
				<div class="mt-5 border-t border-black/10 pt-4">
					<div class="mb-2.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#1C1E1B]/60">
						<span>Items in Bag</span>
						<span class="tabular-nums">{items.length} items · {totalQty} units</span>
					</div>

					<ul class="max-h-52 space-y-2 overflow-y-auto pr-0.5 text-xs">
						{#each items as item (item._key)}
							{@const lineTotal = item.unitPrice * item.qty}
							<li class="flex items-start justify-between gap-2.5 rounded-xl bg-[#FAF6F1] px-3 py-2">
								<div class="flex min-w-0 items-start gap-2.5">
									<img
										src={item.image || FALLBACK_PRODUCT_IMAGE}
										alt={item.title}
										referrerpolicy="no-referrer"
										class="h-10 w-10 shrink-0 rounded-lg border border-black/10 object-cover"
									/>
									<div class="min-w-0">
										<p class="truncate capitalize font-serif text-sm leading-tight text-[#1C1E1B]" title={item.title}>
											{item.title}
										</p>
										<p class="mt-0.5 truncate text-[11px] text-[#1C1E1B]/60 tabular-nums">
											×{item.qty}
											{#if item.color} · <span class="capitalize">{item.color}</span>{/if}
											{#if item.size} · {item.size}{/if}
											· {formatMoney(item.unitPrice, activeRegion)} ea
										</p>
										{#if item.orderRef || item.mediaNote}
											<p class="mt-0.5 truncate text-[10px] text-[#1C1E1B]/55">
												{item.orderRef ? `Ref: ${item.orderRef}` : item.mediaNote}
											</p>
										{/if}
									</div>
								</div>

								<span class="shrink-0 font-semibold text-[#1C1E1B] tabular-nums">
									{formatMoney(lineTotal, activeRegion)}
								</span>
							</li>
						{/each}
					</ul>
				</div>

				<dl class="mt-5 space-y-2.5 border-t border-black/10 pt-4 text-xs">
					<div class="flex justify-between text-[#1C1E1B]/75">
						<dt>Subtotal ({totalQty})</dt>
						<dd class="font-semibold text-[#1C1E1B] tabular-nums">{formatMoney(subtotal, activeRegion)}</dd>
					</div>
					{#if discountAmount > 0}
						<div class="flex justify-between text-emerald-700">
							<dt>Promo discount</dt>
							<dd class="font-semibold tabular-nums">−{formatMoney(discountAmount, activeRegion)}</dd>
						</div>
					{/if}
					<div class="flex justify-between text-[#1C1E1B]/75">
						<dt>Shipping</dt>
						<dd class="font-semibold text-[#1C1E1B] tabular-nums">
							{#if qualifiesForFreeDelivery}
								<span class="text-emerald-800">Free Delivery</span>
							{:else}
								{formatMoney(shippingFee, activeRegion)}
							{/if}
						</dd>
					</div>
					<div class="flex justify-between border-t border-black/10 pt-3 text-base font-bold text-[#1C1E1B]">
						<dt>Total</dt>
						<dd class="tabular-nums">{formatMoney(grandTotal, activeRegion)}</dd>
					</div>
				</dl>

				<button
					type="button"
					onclick={completeOrder}
					class="mt-5 w-full cursor-pointer rounded-full bg-gradient-to-r from-[#1C1E1B] via-[#2D241E] to-[#4A382D] py-3.5 text-xs font-semibold tracking-wide text-[#F7F3EE] shadow-[0_12px_26px_-12px_rgba(28,30,27,0.65)] transition hover:brightness-110 active:scale-[0.99]"
				>
					Proceed to Checkout · {formatMoney(grandTotal, activeRegion)}
				</button>

				<div class="mt-3.5 grid grid-cols-2 gap-2 text-center text-[10px] font-medium text-[#1C1E1B]/70">
					<div class="rounded-xl bg-[#FAF6F1] py-2">24–48h Dispatch</div>
					<div class="rounded-xl bg-[#FAF6F1] py-2">Secure Bag</div>
				</div>
			</aside>
		</div>
	{/if}

	{#if savedItems.length > 0}
		<section class="mt-12 border-t border-black/10 pt-8">
			<h2 class="mb-4 font-serif text-2xl text-[#1C1E1B]">Saved for later ({savedItems.length})</h2>
			<div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
				{#each savedItems as saved, idx (saved._key ?? `${idx}-${saved.title}`)}
					<div
						animate:flip={{ duration: 240, easing: cubicOut }}
						in:fade={{ duration: 180 }}
						out:fade={{ duration: 150 }}
						class="flex items-center gap-3.5 rounded-2xl border border-black/10 bg-white p-3.5"
					>
						<img
							src={saved.image || FALLBACK_PRODUCT_IMAGE}
							alt={saved.title}
							referrerpolicy="no-referrer"
							class="h-16 w-16 shrink-0 rounded-xl object-cover"
						/>
						<div class="min-w-0 flex-1">
							<p class="truncate font-serif text-lg text-[#1C1E1B]">{saved.title}</p>
							<p class="truncate text-xs text-[#1C1E1B]/60 tabular-nums">
								{[saved.color, saved.size, formatMoney(saved.unitPrice, activeRegion)].filter(Boolean).join(' · ')}
							</p>
							<button
								type="button"
								onclick={() => moveBackToBag(idx)}
								class="mt-1.5 cursor-pointer text-xs font-semibold text-[#1C1E1B] underline underline-offset-4"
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

{#if items.length > 0 && !checkoutDone}
	<div
		in:fly={{ y: 24, duration: 220, easing: cubicOut }}
		out:fly={{ y: 24, duration: 180, easing: cubicOut }}
		class="fixed inset-x-0 bottom-[56px] z-40 flex items-center justify-between gap-3 border-t border-black/12 bg-[#FAF6F1]/95 px-4 py-2.5 backdrop-blur-xl lg:hidden"
		style="padding-bottom: max(0.625rem, env(safe-area-inset-bottom));"
	>
		<div class="min-w-0">
			<p class="text-[10px] font-semibold uppercase tracking-wider text-[#1C1E1B]/55">
				Total ({totalQty} {totalQty === 1 ? 'unit' : 'units'})
			</p>
			<p class="truncate text-base font-bold leading-tight text-[#1C1E1B] tabular-nums">
				{formatMoney(grandTotal, activeRegion)}
			</p>
		</div>
		<button
			type="button"
			onclick={completeOrder}
			class="shrink-0 cursor-pointer rounded-full bg-[#1C1E1B] px-5 py-2.5 text-xs font-semibold text-[#F7F3EE] shadow-md transition active:scale-95"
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