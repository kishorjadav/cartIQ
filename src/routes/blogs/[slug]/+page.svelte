<script>
	import { goto } from '$app/navigation';
	import RangeCard from '$lib/components/RangeCard.svelte';
	import { region } from '$lib/region.js';

	const FALLBACK_IMAGE =
		'/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png';

	const PALETTES = [
		{ bgLight: '#F3D2B3', bgMid: '#E9C09B', bgDeep: '#DBA97D', word: 'rgba(130, 88, 52, 0.24)', dark: false },
		{ bgLight: '#D3E2EF', bgMid: '#BFD3E5', bgDeep: '#AEC6DC', word: 'rgba(63, 86, 108, 0.24)', dark: false },
		{ bgLight: '#E5BD42', bgMid: '#DCB134', bgDeep: '#CCA025', word: 'rgba(92, 70, 14, 0.23)', dark: false },
		{ bgLight: '#C5D5BE', bgMid: '#B1C4A9', bgDeep: '#9BB092', word: 'rgba(54, 71, 49, 0.24)', dark: false },
		{ bgLight: '#4A2C43', bgMid: '#361E31', bgDeep: '#241220', word: 'rgba(255, 244, 250, 0.16)', dark: true }
	];

	const CARD_THEMES = [
		{ theme: 'light', bgLight: '#D5E4F2', bg: '#BFD3E5', bgDeep: '#A6C0D8', word: 'rgba(63, 86, 108, 0.24)' },
		{ theme: 'light', bgLight: '#F3CB58', bg: '#E5BD42', bgDeep: '#CFA328', word: 'rgba(92, 70, 14, 0.24)' },
		{ theme: 'light', bgLight: '#F6D3B4', bg: '#E9C09B', bgDeep: '#D7A87F', word: 'rgba(130, 88, 52, 0.24)' },
		{ theme: 'light', bgLight: '#C5D6BE', bg: '#A8C0A0', bgDeep: '#8FA986', word: 'rgba(54, 71, 49, 0.25)' },
		{ theme: 'dark', bgLight: '#3D2238', bg: '#2B1527', bgDeep: '#1D0D1A', word: 'rgba(255, 244, 250, 0.16)' },
		{ theme: 'light', bgLight: '#F8CED9', bg: '#F0B6C6', bgDeep: '#E19DB0', word: 'rgba(122, 62, 82, 0.22)' }
	];

	let { data } = $props();

	const activeRegion = $derived($region === 'US' ? 'US' : data?.region === 'US' ? 'US' : 'IN');
	const product = $derived(data?.product ?? null);
	const related = $derived(Array.isArray(data?.related) ? data.related : []);

	let activeImageIdx = $state(0);
	let quantity = $state(1);
	let bagCount = $state(0);
	let toast = $state('');
	let toastTimer;

	let openSections = $state({
		howToUse: true,
		ingredients: false
	});

	const gallery = $derived.by(() => {
		const imgs = Array.isArray(product?.images) ? product.images.filter(Boolean) : [];
		const list = product?.image_url ? [product.image_url, ...imgs] : imgs;
		const unique = [...new Set(list)];
		return unique.length > 0 ? unique : [FALLBACK_IMAGE];
	});

	const activeImage = $derived(gallery[activeImageIdx] ?? gallery[0] ?? FALLBACK_IMAGE);

	const palette = $derived.by(() => {
		const seed = Number(product?.id) || 0;
		return PALETTES[Math.abs(seed) % PALETTES.length];
	});

	const watermarkWord = $derived.by(() => {
		const title = String(product?.title || 'BRUME');
		const first = title.replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/)[0] || 'BRUME';
		return first.toUpperCase();
	});

	const descriptionList = $derived.by(() => {
		const raw = String(product?.description || '').trim();
		if (!raw) return [];
		const lines = raw
			.split(/\r?\n+/)
			.flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z0-9])/))
			.map((part) => part.replace(/^[\s•\-*]+/, '').trim())
			.filter(Boolean);
		return lines.length > 0 ? lines : [raw];
	});

	const benefitsList = $derived.by(() => {
		const raw = product?.benefits;
		if (Array.isArray(raw)) return raw.map((v) => String(v).trim()).filter(Boolean);
		if (typeof raw === 'string' && raw.trim()) {
			try {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
			} catch {
				// fallback below
			}
			return raw
				.split(/\r?\n|•|✓/)
				.map((v) => v.trim())
				.filter(Boolean);
		}
		return [];
	});

	const activeOffer = $derived.by(() => {
		if (!product) return null;
		const offersMap =
			product.offers_map && typeof product.offers_map === 'object'
				? product.offers_map
				: product.offers && typeof product.offers === 'object'
					? product.offers
					: {};
		const offer = data?.offer && typeof data.offer === 'object' ? data.offer : null;

		if (activeRegion === 'US') {
			return (
				offer ??
				offersMap.US ??
				(product.price_us != null
					? { price: product.price_us, currency: 'USD', amazon_url: product.amazon_url_us }
					: null)
			);
		}
		return (
			offer ??
			offersMap.IN ??
			(product.price_in != null
				? { price: product.price_in, currency: 'INR', amazon_url: product.amazon_url_in }
				: null)
		);
	});

	function safeExternalUrl(url) {
		if (typeof url !== 'string') return '';
		const trimmed = url.trim();
		return /^https?:\/\//i.test(trimmed) ? trimmed : '';
	}

	const buyUrl = $derived.by(() => {
		const offer = data?.offer;
		return safeExternalUrl(
			offer?.amazon_url ??
				offer?.url ??
				offer?.buy_url ??
				activeOffer?.amazon_url ??
				activeOffer?.url ??
				activeOffer?.buy_url ??
				(activeRegion === 'US'
					? product?.amazon_url_us ?? product?.buy_url_us
					: product?.amazon_url_in ?? product?.buy_url_in) ??
				product?.buy_url ??
				product?.external_url
		);
	});

	const storeLabel = $derived.by(() => {
		if (!buyUrl) return activeRegion === 'US' ? 'Amazon US' : 'Amazon IN';
		try {
			const host = new URL(buyUrl).hostname.replace(/^www\./, '');
			if (host.includes('amazon.')) return activeRegion === 'US' ? 'Amazon US' : 'Amazon IN';
			if (host.includes('flipkart.')) return 'Flipkart';
			return host;
		} catch {
			return 'Store';
		}
	});

	const formattedPrice = $derived.by(() => {
		const num =
			activeOffer?.price != null && Number.isFinite(Number(activeOffer.price))
				? Number(activeOffer.price)
				: null;
		if (num == null) return activeRegion === 'US' ? 'Check US' : 'Check IN';
		const symbol = activeOffer?.currency === 'USD' || activeRegion === 'US' ? '$' : '₹';
		return `${symbol}${num.toLocaleString(activeRegion === 'US' ? 'en-US' : 'en-IN', {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2
		})}`;
	});

	const howToUseText = $derived.by(() => {
		if (product?.how_to_use) return product.how_to_use;
		return 'Warm a pea-sized amount between your palms. Press into the backs of the hands, then work into knuckles and cuticles. Reapply after washing.';
	});

	const ingredientsText = $derived.by(() => {
		if (Array.isArray(product?.actives) && product.actives.length > 0) {
			return `Key actives: ${product.actives.join(', ')}. ${product?.ingredients || 'Aqua, Glycerin, Caprylic/Capric Triglyceride, Cetearyl Alcohol, Tocopherol.'}`;
		}
		return (
			product?.ingredients ||
			'Aqua (Water), Glycerin, Caprylic/Capric Triglyceride, Butyrospermum Parkii (Shea) Butter, Jasminum Officinale (Jasmine) Flower Extract, Tocopherol.'
		);
	});

	function getCardTheme(_item, idx) {
		return CARD_THEMES[idx % CARD_THEMES.length];
	}

	function showToast(msg) {
		toast = msg;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => {
			toast = '';
		}, 2400);
	}

	function handleAddToBag() {
		if (!product) return;
		bagCount += quantity;
		showToast(`Added ${quantity} × ${product.title} to bag`);
	}

	function handleBuyNow() {
		if (buyUrl) {
			window.open(buyUrl, '_blank', 'noopener,noreferrer');
			return;
		}
		handleAddToBag();
	}

	function getProductSlug(item) {
		if (item?.slug) return encodeURIComponent(String(item.slug));
		const base = String(item?.title || item?.id || 'product')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '');
		return encodeURIComponent(base || String(item.id));
	}

	function handleSelectProduct(item) {
		activeImageIdx = 0;
		quantity = 1;
		goto(`/blogs/${getProductSlug(item)}`);
	}
</script>

<svelte:head>
	<title>{product?.title ? `${product.title} · Products` : 'Product Detail'}</title>
</svelte:head>

<div class="min-h-screen w-full bg-[#F7F3EE] text-[#1C1E1B]">
	{#if toast}
		<div class="fixed bottom-5 right-5 z-50 rounded-full bg-[#1C1E1B] px-4 py-2 text-xs text-white shadow-lg">
			{toast}
		</div>
	{/if}

	<!-- Clearance for fixed header -->
	<div class="h-20 md:h-24" aria-hidden="true"></div>

	{#if data?.connected === false}
		<div class="mx-auto max-w-[1100px] px-6 py-20 text-center">
			<div class="rounded-3xl border border-black/10 bg-white/75 p-12">
				<p class="text-sm font-medium">Database connection unavailable.</p>
			</div>
		</div>
	{:else if product}
		<!-- Exact 50% / 50% Split Editorial Hero -->
		<section class="grid w-full grid-cols-1 border-b border-black/10 lg:grid-cols-2">
			<!-- Left 50%: Full-bleed Tinted Product Stage -->
			<div
				class="detail-stage relative flex min-h-[460px] items-center justify-center overflow-hidden px-6 py-14 sm:min-h-[560px] lg:sticky lg:top-24 lg:h-[calc(100vh-6rem)] lg:min-h-0"
				style:--bg-light={palette.bgLight}
				style:--bg-mid={palette.bgMid}
				style:--bg-deep={palette.bgDeep}
				style:--word-color={palette.word}
			>
				<!-- Massive Watermark -->
				<div
					class="pointer-events-none absolute inset-x-[-6%] top-1/2 -translate-y-1/2 select-none whitespace-nowrap text-center font-sans text-[clamp(5rem,13vw,11.5rem)] font-black leading-[0.86] tracking-[-0.05em]"
					style:color="var(--word-color)"
					aria-hidden="true"
				>
					{watermarkWord}
				</div>

				<!-- Subtle Botanical Accent (top-left) -->
				<svg
					class="pointer-events-none absolute left-6 top-8 h-24 w-24 opacity-90 drop-shadow-md sm:left-10 sm:top-10 sm:h-28 sm:w-28"
					viewBox="0 0 120 120"
					aria-hidden="true"
				>
					<path d="M58 72 L52 104" stroke="#5E7D32" stroke-width="4" stroke-linecap="round" />
					<ellipse cx="48" cy="88" rx="11" ry="6" transform="rotate(-35 48 88)" fill="#6E8F3D" />
					<g transform="translate(60 54)">
						{#each [0, 72, 144, 216, 288] as deg}
							<ellipse cx="0" cy="-24" rx="11" ry="25" fill="#FCFBF8" transform="rotate({deg})" />
						{/each}
						<circle r="6" fill="#D4AE38" />
					</g>
				</svg>

				<!-- Subtle Cream Swirl Accent (bottom-right) -->
				<svg
					class="pointer-events-none absolute bottom-10 right-8 h-28 w-28 opacity-95 drop-shadow-lg sm:bottom-14 sm:right-14 sm:h-36 sm:w-36"
					viewBox="0 0 140 140"
					aria-hidden="true"
				>
					<circle cx="70" cy="72" r="50" fill="#F8F3E5" />
					<path
						d="M32 76 C36 42, 78 26, 102 54 C118 74, 98 108, 66 110 C42 112, 34 88, 52 72 C64 62, 86 70, 78 86"
						fill="none"
						stroke="#DFCEAE"
						stroke-width="6.5"
						stroke-linecap="round"
					/>
				</svg>

				<!-- Center Cutout -->
				<div class="relative z-10 flex w-full max-w-[440px] flex-col items-center">
					<img
						src={activeImage}
						alt={product.title}
						class="max-h-[400px] w-auto object-contain drop-shadow-[0_24px_34px_rgba(0,0,0,0.22)] transition-transform duration-500 hover:scale-[1.03] sm:max-h-[480px] {palette.dark ? '' : 'mix-blend-multiply'}"
					/>

					{#if gallery.length > 1}
						<div class="mt-7 flex items-center gap-2.5">
							{#each gallery as img, idx (img)}
								<button
									type="button"
									onclick={() => (activeImageIdx = idx)}
									aria-label="View image {idx + 1}"
									class="h-12 w-12 cursor-pointer overflow-hidden rounded-xl border transition {idx === activeImageIdx
										? 'scale-105 border-[#1C1E1B] ring-2 ring-[#1C1E1B]/25'
										: 'border-black/15 bg-white/60 opacity-75 hover:opacity-100'}"
								>
									<img src={img} alt="" class="h-full w-full object-cover" />
								</button>
							{/each}
						</div>
					{/if}
				</div>
			</div>

			<!-- Right 50%: Editorial Buy Box + Description & Benefits -->
			<div class="flex flex-col justify-center border-t border-black/10 px-6 py-10 sm:px-10 lg:border-l lg:border-t-0 lg:px-14 lg:py-14">
				<!-- Breadcrumbs -->
				<nav
					aria-label="Breadcrumb"
					class="mb-4 flex flex-wrap items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#1C1E1B]/55"
				>
					<a href="/blogs" class="hover:text-[#1C1E1B]">Products</a>
					{#if product.parent_category_name}
						<span>/</span>
						<a
							href={`/blogs?main=${encodeURIComponent(product.parent_category_slug || '')}`}
							class="hover:text-[#1C1E1B]"
						>
							{product.parent_category_name}
						</a>
					{/if}
					{#if product.category_name}
						<span>/</span>
						<a
							href={`/blogs?sub=${encodeURIComponent(product.category_slug || '')}`}
							class="hover:text-[#1C1E1B]"
						>
							{product.category_name}
						</a>
					{/if}
				</nav>

				<h1 class="text-3xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[42px]">
					{product.title}
				</h1>

				<!-- Rating / Brand row -->
				<div class="mt-2.5 flex items-center gap-2 text-[11px] text-[#1C1E1B]/65">
					<span class="tracking-tight text-[#1C1E1B]">★★★★★</span>
					<span>4.9 · {product.brand || 'Botanical Formula'}</span>
				</div>

				<!-- Price + Region -->
				<div class="mt-5 flex items-baseline justify-between border-b border-black/10 pb-4">
					<div class="flex items-center gap-2.5">
						<span class="text-2xl font-semibold tabular-nums tracking-tight">{formattedPrice}</span>
						<span class="rounded-full bg-[#BFD3E5] px-2.5 py-0.5 text-[10px] font-medium text-[#1C1E1B]">
							{activeRegion}
						</span>
					</div>
					<span class="text-[10px] uppercase tracking-[0.14em] text-[#1C1E1B]/50">
						Taxes included
					</span>
				</div>

				<!-- Summary -->
				{#if product.summary}
					<p class="mt-4 text-[13px] leading-relaxed text-[#1C1E1B]/78">
						{product.summary}
					</p>
				{/if}

				<!-- Quantity + Add to bag -->
				<div class="mt-5 flex flex-col gap-2.5">
					<!-- <div class="flex items-center gap-2.5">
						<div class="inline-flex h-11 items-center rounded-full border border-black/15 bg-white/90 px-2 text-xs">
							<button
								type="button"
								onclick={() => (quantity = Math.max(1, quantity - 1))}
								aria-label="Decrease quantity"
								class="h-8 w-7 cursor-pointer text-[#1C1E1B]/70 hover:text-[#1C1E1B]"
							>
								−
							</button>
							<span class="w-8 text-center font-medium tabular-nums">{quantity}</span>
							<button
								type="button"
								onclick={() => (quantity += 1)}
								aria-label="Increase quantity"
								class="h-8 w-7 cursor-pointer text-[#1C1E1B]/70 hover:text-[#1C1E1B]"
							>
								+
							</button>
						</div>

						<button
							type="button"
							onclick={handleAddToBag}
							class="flex h-11 flex-1 cursor-pointer items-center justify-between rounded-full bg-[#1C1E1B] pl-6 pr-1.5 text-xs font-medium text-white transition hover:opacity-92"
						>
							<span>Add to bag{bagCount > 0 ? ` · ${bagCount}` : ''}</span>
							<span class="flex h-8 w-8 items-center justify-center rounded-full bg-[#BFD3E5] text-[#1C1E1B]">
								→
							</span>
						</button>
					</div> -->

					<!-- Database-driven Store CTA + Specs Anchor -->
					<div class="flex flex-wrap items-center gap-2.5 pt-0.5">
						{#if buyUrl}
							<a
								href={buyUrl}
								target="_blank"
								rel="noopener noreferrer sponsored"
								class="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-[#1C1E1B] px-6 text-xs font-semibold text-white no-underline transition hover:opacity-92"
							>
								Shop on {storeLabel} ↗
							</a>
						{:else}
							<button
								type="button"
								disabled
								class="inline-flex h-11 flex-1 cursor-not-allowed items-center justify-center rounded-full border border-black/15 bg-white/60 px-6 text-xs font-semibold text-[#1C1E1B]/45"
							>
								Unavailable ({activeRegion})
							</button>
						{/if}

						
					</div>
				</div>

				<!-- Trust Micro-Cards -->
				<!-- <div class="mt-5 grid grid-cols-3 gap-2">
					<div class="rounded-2xl border border-black/10 bg-white/75 px-3 py-2.5 text-[10px] leading-snug">
						<div class="font-semibold text-[#1C1E1B]">Fast Dispatch</div>
						<div class="mt-0.5 text-[#1C1E1B]/60">Ships in 24–48 hrs</div>
					</div>
					<div class="rounded-2xl border border-black/10 bg-white/75 px-3 py-2.5 text-[10px] leading-snug">
						<div class="font-semibold text-[#1C1E1B]">Easy Returns</div>
						<div class="mt-0.5 text-[#1C1E1B]/60">30-day guarantee</div>
					</div>
					<div class="rounded-2xl border border-black/10 bg-white/75 px-3 py-2.5 text-[10px] leading-snug">
						<div class="font-semibold text-[#1C1E1B]">Botanical</div>
						<div class="mt-0.5 text-[#1C1E1B]/60">Dermatologist tested</div>
					</div>
				</div> -->

				<!-- Description & Benefits (Right Section Only) -->
				<div id="details" class="mt-6 space-y-4">
					{#if descriptionList.length > 0}
						<div class="rounded-2xl border border-black/10  p-5">
							<h2 class="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1C1E1B]/60">
								Description
							</h2>
							<ul class="mt-3 divide-y divide-black/10 text-xs leading-relaxed text-[#1C1E1B]/85">
								{#each descriptionList as point, idx (idx)}
									<li class="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
										<span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1C1E1B]/65" aria-hidden="true"></span>
										<span>{point}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}

					{#if benefitsList.length > 0}
						<div class="rounded-2xl border border-black/10  p-5 text-[#1C1E1B]">
							<div class="flex items-center justify-between">
								<h2 class="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1C1E1B]/60">
									Benefits
								</h2>
								<span class="rounded-full bg-[#BFD3E5]/65 px-2 py-0.5 text-[10px] font-medium text-[#1C1E1B]/80">
									{benefitsList.length}
								</span>
							</div>
							<ul class="mt-3 divide-y divide-black/10 text-xs leading-relaxed text-[#1C1E1B]/85">
								{#each benefitsList as benefit, idx (idx)}
									<li class="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
										<span
											class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#BFD3E5]/75 text-[10px] font-semibold text-[#1C1E1B]"
											aria-hidden="true"
										>
											✓
										</span>
										<span>{benefit}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</div>

				<!-- Accordions -->
				<div class="mt-6 divide-y divide-black/10 border-t border-black/10">
					<div class="py-3.5">
						<button
							type="button"
							onclick={() => (openSections.howToUse = !openSections.howToUse)}
							class="flex w-full cursor-pointer items-center justify-between text-left text-xs font-semibold"
						>
							<span>How to use</span>
							<span class="text-sm font-normal text-[#1C1E1B]/60">
								{openSections.howToUse ? '−' : '+'}
							</span>
						</button>
						{#if openSections.howToUse}
							<p class="mt-2.5 text-xs leading-relaxed text-[#1C1E1B]/72">
								{howToUseText}
							</p>
						{/if}
					</div>

					<div class="py-3.5">
						<button
							type="button"
							onclick={() => (openSections.ingredients = !openSections.ingredients)}
							class="flex w-full cursor-pointer items-center justify-between text-left text-xs font-semibold"
						>
							<span>Full ingredients</span>
							<span class="text-sm font-normal text-[#1C1E1B]/60">
								{openSections.ingredients ? '−' : '+'}
							</span>
						</button>
						{#if openSections.ingredients}
							<p class="mt-2.5 text-xs leading-relaxed text-[#1C1E1B]/72">
								{ingredientsText}
							</p>
						{/if}
					</div>
				</div>
			</div>
		</section>

		<!-- Related Products -->
		{#if related.length > 0}
			<section class="mx-auto max-w-[1380px] px-5 py-16 md:px-10">
				<div class="mb-7 flex items-center justify-between">
					<h2 class="text-lg font-semibold tracking-tight">
						More in {product.category_name || 'Collection'}
					</h2>
					<a href="/blogs" class="text-xs font-medium text-[#1C1E1B]/70 hover:text-[#1C1E1B]">
						View all →
					</a>
				</div>

				<div class="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 md:gap-6">
					{#each related as item, idx (item.id)}
						{@const cardTheme = getCardTheme(item, idx)}
						<div class="min-w-0">
							<RangeCard
								item={{
									...item,
									word: String(item.title || 'ITEM')
										.replace(/[^a-zA-Z0-9\s]/g, ' ')
										.trim()
										.split(/\s+/)[0]
										.toUpperCase(),
									title: item.title || 'Untitled Product',
									subtitle: item.brand || 'Botanical formula',
									price:
										activeRegion === 'US'
											? item.price_us != null
												? `$${Number(item.price_us).toFixed(2)}`
												: 'Check US'
											: item.price_in != null
												? `₹${Number(item.price_in).toFixed(2)}`
												: 'Check IN',
									theme: cardTheme.theme,
									bgLight: cardTheme.bgLight,
									bg: cardTheme.bg,
									bgDeep: cardTheme.bgDeep,
									wordColor: cardTheme.word,
									image: item.image_url || item.images?.[0] || FALLBACK_IMAGE,
									fallbackImage: FALLBACK_IMAGE
								}}
								onSelect={handleSelectProduct}
								onQuickAdd={() => handleAddToBag()}
							/>
						</div>
					{/each}
				</div>
			</section>
		{/if}
	{:else}
		<div class="mx-auto max-w-[900px] px-6 py-20 text-center">
			<div class="rounded-3xl border border-black/10 bg-white/75 p-12">
				<p class="text-sm font-medium">Product not found.</p>
				<a href="/blogs" class="mt-4 inline-block rounded-full bg-[#1C1E1B] px-5 py-2 text-xs text-white">
					Back to Products
				</a>
			</div>
		</div>
	{/if}
</div>

<style>
	.detail-stage {
		background: radial-gradient(
			ellipse 82% 74% at 50% 45%,
			var(--bg-light) 0%,
			var(--bg-mid) 62%,
			var(--bg-deep) 100%
		);
	}
</style>