<script>
	import { goto } from '$app/navigation';
	import { region } from '$lib/region.js';
	import EditorialCard from '$lib/components/EditorialCard.svelte';

	const FALLBACK_IMAGE =
		'/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png';

	const PALETTES = [
		{ bgLight: '#F3D2B3', bgMid: '#E9C09B', bgDeep: '#DBA97D', word: 'rgba(130, 88, 52, 0.24)', dark: false },
		{ bgLight: '#D3E2EF', bgMid: '#BFD3E5', bgDeep: '#AEC6DC', word: 'rgba(63, 86, 108, 0.24)', dark: false },
		{ bgLight: '#E5BD42', bgMid: '#DCB134', bgDeep: '#CCA025', word: 'rgba(92, 70, 14, 0.23)', dark: false },
		{ bgLight: '#C5D5BE', bgMid: '#B1C4A9', bgDeep: '#9BB092', word: 'rgba(54, 71, 49, 0.24)', dark: false },
		{ bgLight: '#4A2C43', bgMid: '#361E31', bgDeep: '#241220', word: 'rgba(255, 244, 250, 0.16)', dark: true }
	];

	let { data } = $props();

	const activeRegion = $derived($region === 'US' ? 'US' : data?.region === 'US' ? 'US' : 'IN');
	const product = $derived(data?.product ?? null);
	const related = $derived(Array.isArray(data?.related) ? data.related : []);

	let activeImageIdx = $state(0);
	let heroErrorStage = $state(0); // 0: primary, 1: drive uc fallback, 2: FALLBACK_IMAGE
	let lastProductKey = $state('');
	let openSections = $state({
		howToUse: true,
		ingredients: true
	});

	$effect(() => {
		const key = String(product?.id ?? product?.slug ?? '');
		if (key !== lastProductKey) {
			lastProductKey = key;
			activeImageIdx = 0;
			heroErrorStage = 0;
		}
	});

	function extractDriveId(url) {
		if (!url || typeof url !== 'string') return null;
		const trimmed = url.trim();
		const patterns = [
			/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
			/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
			/drive\.google\.com\/uc\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/,
			/drive\.google\.com\/thumbnail\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/,
			/docs\.google\.com\/uc\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/
		];
		for (const re of patterns) {
			const match = trimmed.match(re);
			if (match?.[1]) return match[1];
		}
		return null;
	}

	function toRenderableUrl(rawUrl, stage = 0) {
		if (!rawUrl) return FALLBACK_IMAGE;
		const driveId = extractDriveId(rawUrl);
		if (!driveId) return rawUrl;

		if (stage === 0) return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`;
		if (stage === 1) return `https://drive.google.com/uc?export=view&id=${driveId}`;
		return rawUrl;
	}

	const gallery = $derived.by(() => {
		const imgs = Array.isArray(product?.images) ? product.images.filter(Boolean) : [];
		const list = product?.image_url ? [product.image_url, ...imgs] : imgs;
		const unique = [...new Set(list)];
		return unique.length > 0 ? unique : [FALLBACK_IMAGE];
	});

	const rawHeroUrl = $derived(gallery[activeImageIdx] ?? gallery[0] ?? FALLBACK_IMAGE);
	const activeImage = $derived(
		heroErrorStage >= 2 ? FALLBACK_IMAGE : toRenderableUrl(rawHeroUrl, heroErrorStage)
	);

	function handleHeroError() {
		const driveId = extractDriveId(rawHeroUrl);
		if (driveId && heroErrorStage === 0) {
			heroErrorStage = 1;
			return;
		}
		if (heroErrorStage < 2) {
			heroErrorStage = 2;
		}
	}

	function selectGalleryImage(idx) {
		activeImageIdx = idx;
		heroErrorStage = 0;
	}

	function handleBack() {
		if (typeof window !== 'undefined' && window.history.length > 1) {
			window.history.back();
			return;
		}
		goto('/blogs');
	}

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

	function parsePriceNumber(value) {
		if (value == null || value === '') return null;
		if (typeof value === 'number') return Number.isFinite(value) ? value : null;
		const cleaned = String(value).replace(/[^0-9.-]+/g, '');
		if (!cleaned) return null;
		const num = Number(cleaned);
		return Number.isFinite(num) ? num : null;
	}

	function getRowOffer(row, code) {
		if (!row || typeof row !== 'object') return null;
		const map =
			row.offers_map && typeof row.offers_map === 'object'
				? row.offers_map
				: row.offers && typeof row.offers === 'object'
					? row.offers
					: {};

		if (code === 'US') {
			return (
				map.US ??
				(row.price_us != null || row.usd_price != null
					? {
							price: row.price_us ?? row.usd_price,
							currency: 'USD',
							amazon_url: row.amazon_url_us ?? row.buy_url_us
						}
					: null)
			);
		}

		return (
			map.IN ??
			(row.price_in != null || row.inr_price != null || row.price != null
				? {
						price: row.price_in ?? row.inr_price ?? row.price,
						currency: 'INR',
						amazon_url: row.amazon_url_in ?? row.buy_url_in
					}
				: null)
		);
	}

	const activeOffer = $derived.by(() => {
		if (!product) return null;
		const offer = data?.offer && typeof data.offer === 'object' ? data.offer : null;
		return offer ?? getRowOffer(product, activeRegion);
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

	function formatPriceValue(price, code) {
		const num = parsePriceNumber(price);
		if (num == null) return code === 'US' ? 'Check US' : 'Check IN';
		const symbol = code === 'US' ? '$' : '₹';
		return `${symbol}${num.toLocaleString(code === 'US' ? 'en-US' : 'en-IN', {
			minimumFractionDigits: num % 1 === 0 ? 0 : 2,
			maximumFractionDigits: 2
		})}`;
	}

	const formattedPrice = $derived.by(() => {
		const currency = activeOffer?.currency === 'USD' || activeRegion === 'US' ? 'US' : 'IN';
		return formatPriceValue(activeOffer?.price, currency);
	});

	const howToUseText = $derived(
		product?.how_to_use ||
			'Warm a pea-sized amount between your palms. Press into the backs of the hands, then work into knuckles and cuticles. Reapply after washing.'
	);

	const ingredientsText = $derived.by(() => {
		if (Array.isArray(product?.actives) && product.actives.length > 0) {
			return `Key actives: ${product.actives.join(', ')}. ${product?.ingredients || 'Aqua, Glycerin, Caprylic/Capric Triglyceride, Cetearyl Alcohol, Tocopherol.'}`;
		}
		return (
			product?.ingredients ||
			'Aqua (Water), Glycerin, Caprylic/Capric Triglyceride, Butyrospermum Parkii (Shea) Butter, Jasminum Officinale (Jasmine) Flower Extract, Tocopherol.'
		);
	});

	const otherRelatedCategory = $derived.by(() => {
		const currentCat = String(product?.category_name || product?.parent_category_name || '')
			.trim()
			.toLowerCase();

		const candidates = related
			.map((item) => ({
				name: String(item?.category_name || item?.parent_category_name || '').trim(),
				slug: String(item?.category_slug || item?.parent_category_slug || '').trim()
			}))
			.filter((entry) => entry.name && entry.name.toLowerCase() !== currentCat);

		const unique = [];
		const seen = new Set();
		for (const entry of candidates) {
			const key = entry.name.toLowerCase();
			if (!seen.has(key)) {
				seen.add(key);
				unique.push(entry);
			}
		}

		if (unique.length === 0) {
			return { name: 'Collection', slug: '' };
		}

		const seed = Math.abs(Number(product?.id) || 0);
		return unique[seed % unique.length];
	});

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
		heroErrorStage = 0;
		goto(`/blogs/${getProductSlug(item)}`);
	}

	function mapRelatedCard(item) {
		const offer = getRowOffer(item, activeRegion);
		const currency = offer?.currency === 'USD' || activeRegion === 'US' ? 'US' : 'IN';
		const price = formatPriceValue(offer?.price, currency);
		const rawImage = item.image_url || item.images?.[0] || FALLBACK_IMAGE;

		return {
			...item,
			title: item.title || 'Untitled Product',
			subtitle: item.brand || item.category_name || 'Botanical formula',
			price,
			image: toRenderableUrl(rawImage, 0),
			fallbackImage: FALLBACK_IMAGE
		};
	}
</script>

<svelte:head>
	<title>{product?.title ? `${product.title} · Products` : 'Product Detail'}</title>
</svelte:head>

<div class="min-h-screen w-full bg-[#F7F3EE] pb-24 text-[#1C1E1B] lg:pb-0 mt-7 sm:mt-0">
	<!-- Clearance for fixed header -->
	<div class="h-20 md:h-24" aria-hidden="true"></div>

	{#if data?.connected === false}
		<div class="mx-auto max-w-[1100px] px-6 py-20 text-center">
			<div class="rounded-3xl border border-black/10 bg-white/75 p-12">
				<p class="text-sm font-medium">Database connection unavailable.</p>
			</div>
		</div>
	{:else if product}
		<!-- 50% / 50% Split Editorial Hero -->
		<section class="grid w-full grid-cols-1 border-b border-black/10 lg:grid-cols-2">
			<!-- Left 50%: Tinted Product Stage -->
			<div
				class="detail-stage relative flex min-h-[420px] flex-col items-center justify-center overflow-hidden px-6 py-12 sm:min-h-[540px] lg:sticky lg:top-24 lg:h-[calc(100vh-6rem)] lg:min-h-0"
				style:--bg-light={palette.bgLight}
				style:--bg-mid={palette.bgMid}
				style:--bg-deep={palette.bgDeep}
				style:--word-color={palette.word}
			>
				<button
					type="button"
					onclick={handleBack}
					class="absolute left-5 top-5 z-30  inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black/15 bg-[#FAF8F4]/90 px-3.5 py-1.5 text-xs font-semibold text-[#1C1E1B] backdrop-blur-sm transition hover:border-black/35 hover:bg-white"
				>
					<span aria-hidden="true">←</span>
					<span>Back</span>
				</button>

				<div
					class="pointer-events-none absolute inset-x-[-6%] top-1/2 z-0 -translate-y-1/2 select-none whitespace-nowrap text-center font-sans text-[clamp(5rem,13vw,11.5rem)] font-black leading-[0.86] tracking-[-0.05em]"
					style:color="var(--word-color)"
					aria-hidden="true"
				>
					{watermarkWord}
				</div>

				<svg
					class="pointer-events-none absolute left-6 top-16 z-0 h-24 w-24 opacity-80 drop-shadow-md sm:left-10 sm:top-16 sm:h-28 sm:w-28"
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

				<svg
					class="pointer-events-none absolute bottom-3 right-3 z-0 h-24 w-24 opacity-75 drop-shadow-md sm:bottom-5 sm:right-5 sm:h-28 sm:w-28"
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

				<div class="relative z-10 flex w-full max-w-[440px] flex-col items-center">
					<img
						src={activeImage}
						alt={product.title}
						referrerpolicy="no-referrer"
						onerror={handleHeroError}
						class="max-h-[380px] w-auto rounded-2xl object-contain drop-shadow-[0_24px_34px_rgba(0,0,0,0.2)] transition-transform duration-500 hover:scale-[1.02] sm:max-h-[460px] {palette.dark ? '' : 'mix-blend-multiply'}"
					/>

					{#if gallery.length > 1}
						<div class="relative z-20 mt-6 flex flex-wrap items-center justify-center gap-2.5">
							{#each gallery as img, idx (img)}
								<button
									type="button"
									onclick={() => selectGalleryImage(idx)}
									aria-label="View image {idx + 1}"
									class="h-12 w-12 cursor-pointer overflow-hidden rounded-xl border transition {idx === activeImageIdx
										? 'scale-105 border-[#1C1E1B] ring-2 ring-[#1C1E1B]/30'
										: 'border-black/15 bg-[#FAF8F4]/80 opacity-80 hover:opacity-100'}"
								>
									<img
										src={toRenderableUrl(img, 0)}
										alt=""
										referrerpolicy="no-referrer"
										onerror={(e) => {
											const el = e.currentTarget;
											if (el.dataset.fallbackApplied) return;
											el.dataset.fallbackApplied = '1';
											el.src = FALLBACK_IMAGE;
										}}
										class="h-full w-full object-cover"
									/>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			</div>

			<!-- Right 50%: Editorial Buy Box + Description & Benefits -->
			<div class="flex flex-col justify-center border-t border-black/10 px-6 py-9 sm:px-10 lg:border-l lg:border-t-0 lg:px-14 lg:py-12">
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

				<div class="mt-2.5 flex items-center gap-2 text-[11px] text-[#1C1E1B]/65">
					<span class="tracking-tight text-[#1C1E1B]">★★★★★</span>
					<span>4.9 · {product.brand || 'Botanical Formula'}</span>
				</div>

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

				{#if product.summary}
					<p class="mt-4 text-[13px] leading-relaxed text-[#1C1E1B]/78">
						{product.summary}
					</p>
				{/if}

				<div class="mt-5 flex flex-wrap items-center gap-2.5 pt-0.5">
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

				<div id="details" class="mt-6 space-y-4">
					{#if descriptionList.length > 0}
						<div class="rounded-2xl border border-black/10 p-5">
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
						<div class="rounded-2xl border border-black/10 p-5 text-[#1C1E1B]">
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
						More in {otherRelatedCategory.name}
					</h2>
					<a
						href={otherRelatedCategory.slug
							? `/blogs?sub=${encodeURIComponent(otherRelatedCategory.slug)}`
							: '/blogs'}
						class="text-xs font-medium text-[#1C1E1B]/70 hover:text-[#1C1E1B]"
					>
						View all →
					</a>
				</div>

				<div class="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 md:gap-6">
					{#each related as item (item.id)}
						<div class="min-w-0">
							<EditorialCard item={mapRelatedCard(item)} onSelect={handleSelectProduct} />
						</div>
					{/each}
				</div>
			</section>
		{/if}

		<!-- Mobile Floating Buy Bar -->
		<div class="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-[#FAF8F4]/95 px-4 py-3 backdrop-blur-md lg:hidden">
			<div class="mx-auto flex max-w-xl items-center justify-between gap-3">
				<div class="min-w-0">
					<p class="truncate text-[10px] font-medium uppercase tracking-[0.14em] text-[#1C1E1B]/55">
						{activeRegion} · Taxes included
					</p>
					<p class="text-base font-semibold tabular-nums text-[#1C1E1B]">
						{formattedPrice}
					</p>
				</div>

				{#if buyUrl}
					<a
						href={buyUrl}
						target="_blank"
						rel="noopener noreferrer sponsored"
						class="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-[#1C1E1B] px-5 text-xs font-semibold text-white no-underline transition hover:opacity-92"
					>
						Shop on {storeLabel} ↗
					</a>
				{:else}
					<button
						type="button"
						disabled
						class="inline-flex h-11 shrink-0 cursor-not-allowed items-center justify-center rounded-full border border-black/15 bg-white/60 px-5 text-xs font-semibold text-[#1C1E1B]/45"
					>
						Unavailable
					</button>
				{/if}
			</div>
		</div>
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