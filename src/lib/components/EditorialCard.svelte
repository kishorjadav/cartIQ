<script>
	let {
		item,
		onSelect = null,
		intervalMs = 3800,
		region = 'IN'
	} = $props();

	const FALLBACK_IMAGE =
		'/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png';

	const SCRATCH_UPLIFTS = [0.1, 0.15, 0.2];

	let isHovered = $state(false);
	let activeIndex = $state(0);
	let prevIndex = $state(-1);
	let isTransitioning = $state(false);
	let stageByIndex = $state({});
	let loadedByIndex = $state({});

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

	function toRenderableUrl(rawUrl, stage) {
		if (!rawUrl) return FALLBACK_IMAGE;
		const driveId = extractDriveId(rawUrl);
		if (!driveId) return rawUrl;

		if (stage === 0) return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`;
		if (stage === 1) return `https://drive.google.com/uc?export=view&id=${driveId}`;
		return rawUrl;
	}

	function parseJsonObject(val) {
		if (!val) return null;
		if (typeof val === 'object' && !Array.isArray(val)) return val;
		if (typeof val === 'string') {
			const trimmed = val.trim();
			if (!trimmed) return null;
			try {
				const parsed = JSON.parse(trimmed);
				return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
			} catch {
				return null;
			}
		}
		return null;
	}

	function normalizeList(val) {
		if (!val) return [];
		if (Array.isArray(val)) return val;
		if (typeof val === 'string') {
			const trimmed = val.trim();
			if (!trimmed) return [];
			if (trimmed.startsWith('[')) {
				try {
					const parsed = JSON.parse(trimmed);
					return Array.isArray(parsed) ? parsed : [];
				} catch {
					// fall through
				}
			}
			return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
		}
		return [];
	}

	function extractUrlString(entry) {
		if (!entry) return '';
		if (typeof entry === 'string') return entry.trim();
		if (typeof entry === 'object') {
			return String(entry.url || entry.image_url || entry.image || entry.src || '').trim();
		}
		return '';
	}

	function parseAmount(val) {
		if (val == null || val === '') return null;
		if (typeof val === 'number') return Number.isFinite(val) && val > 0 ? val : null;
		const cleaned = String(val).replace(/[^\d.]/g, '');
		if (!cleaned) return null;
		const num = Number(cleaned);
		return Number.isFinite(num) && num > 0 ? num : null;
	}

	function pickMapAmount(mapObj, activeRegion) {
		if (!mapObj) return null;
		const keys =
			activeRegion === 'US'
				? ['US', 'us', 'USD', 'usd', 'IN', 'in', 'INR', 'inr']
				: ['IN', 'in', 'INR', 'inr', 'US', 'us', 'USD', 'usd'];
		for (const key of keys) {
			if (key in mapObj) {
				const entry = mapObj[key];
				if (entry && typeof entry === 'object') {
					const nested = parseAmount(entry.amount ?? entry.price ?? entry.sale_price ?? entry.current);
					if (nested != null) return nested;
				}
				const amt = parseAmount(entry);
				if (amt != null) return amt;
			}
		}
		for (const val of Object.values(mapObj)) {
			const amt = parseAmount(val);
			if (amt != null) return amt;
		}
		return null;
	}

	function formatMoney(amount, activeRegion) {
		if (amount == null) return '';
		const isUS = activeRegion === 'US';
		return new Intl.NumberFormat(isUS ? 'en-US' : 'en-IN', {
			style: 'currency',
			currency: isUS ? 'USD' : 'INR',
			maximumFractionDigits: isUS ? 2 : 0
		}).format(isUS ? amount : Math.round(amount));
	}

	function pickUplift(seedInput) {
		const seed = String(seedInput ?? 'product');
		let hash = 0;
		for (let i = 0; i < seed.length; i++) {
			hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
		}
		return SCRATCH_UPLIFTS[hash % SCRATCH_UPLIFTS.length];
	}

	const pricing = $derived.by(() => {
		const activeRegion = region === 'US' ? 'US' : 'IN';
		const v =
			item?.defaultVariant ??
			item?.default_variant ??
			(Array.isArray(item?.variants) ? item.variants[0] : null) ??
			item?.pricing ??
			{};

		const pricesMap = parseJsonObject(item?.prices) ?? parseJsonObject(v?.prices) ?? null;
		const compareMap =
			parseJsonObject(item?.compare_at_prices ?? item?.compareAtPrices) ??
			parseJsonObject(v?.compare_at_prices ?? v?.compareAtPrices) ??
			null;

		const current = parseAmount(
			pickMapAmount(pricesMap, activeRegion) ??
				item?.discounted_price ??
				item?.discount_price ??
				item?.sale_price ??
				item?.price ??
				v?.price
		);

		const explicitOriginal = parseAmount(
			pickMapAmount(compareMap, activeRegion) ??
				item?.mrp ??
				item?.original_price ??
				item?.compare_at_price ??
				v?.compare_at_price
		);

		let scratchPrice = null;
		let discountPct = 0;

		if (current != null) {
			if (explicitOriginal != null && explicitOriginal > current) {
				scratchPrice = explicitOriginal;
			} else {
				const uplift = pickUplift(item?.id ?? item?.slug ?? item?.title);
				scratchPrice = Math.round((current * (1 + uplift)) / 10) * 10;
				if (scratchPrice <= current) scratchPrice = Math.round(current * (1 + uplift));
			}
			discountPct = Math.max(1, Math.round(((scratchPrice - current) / scratchPrice) * 100));
		}

		return {
			currentLabel:
				current != null
					? formatMoney(current, activeRegion)
					: String(item?.priceLabel ?? v?.priceLabel ?? '').trim(),
			scratchLabel: scratchPrice != null ? formatMoney(scratchPrice, activeRegion) : '',
			discountPct
		};
	});

	const fallbackCandidate = $derived(item?.fallbackImage || FALLBACK_IMAGE);

	const imageList = $derived.by(() => {
		const rawEntries = [
			item?.cutoutImage,
			item?.image,
			item?.image_url,
			item?.thumbnail_url,
			item?.secondary_image,
			item?.secondary_image_url,
			item?.hoverImage,
			...normalizeList(item?.secondaryImages),
			...normalizeList(item?.secondary_images),
			...normalizeList(item?.images),
			...normalizeList(item?.gallery),
			...normalizeList(item?.gallery_images),
			...normalizeList(item?.additional_images)
		];

		const seen = new Set();
		const result = [];
		for (const entry of rawEntries) {
			const url = extractUrlString(entry);
			if (!url) continue;
			const key = extractDriveId(url) || url;
			if (seen.has(key)) continue;
			seen.add(key);
			result.push(url);
		}

		return result.length > 0 ? result : [fallbackCandidate];
	});

	const hasMultiple = $derived(imageList.length > 1);

	const primaryActive = $derived(
		Array.isArray(item?.actives) && item.actives.length > 0 ? item.actives[0] : null
	);

	function imgAction(node, idx) {
		function syncState() {
			if (node.complete && node.naturalWidth > 0) {
				loadedByIndex = { ...loadedByIndex, [idx]: true };
			}
		}
		syncState();
		node.addEventListener('load', syncState);
		return {
			update() {
				syncState();
			},
			destroy() {
				node.removeEventListener('load', syncState);
			}
		};
	}

	$effect(() => {
		const len = imageList.length;
		if (activeIndex >= len) {
			activeIndex = 0;
			prevIndex = -1;
			isTransitioning = false;
		}
	});

	$effect(() => {
		if (!hasMultiple || isHovered) return;
		const len = imageList.length;
		let settleTimer;

		const id = setInterval(() => {
			const next = (activeIndex + 1) % len;
			prevIndex = activeIndex;
			activeIndex = next;
			isTransitioning = true;

			clearTimeout(settleTimer);
			settleTimer = setTimeout(() => {
				isTransitioning = false;
				prevIndex = -1;
			}, 1450);
		}, intervalMs);

		return () => {
			clearInterval(id);
			clearTimeout(settleTimer);
		};
	});

	function getSrc(rawUrl, idx) {
		const stage = stageByIndex[idx] ?? 0;
		if (stage >= 2) return fallbackCandidate;
		return toRenderableUrl(rawUrl, stage);
	}

	function handleLoad(idx) {
		loadedByIndex = { ...loadedByIndex, [idx]: true };
	}

	function handleError(rawUrl, idx) {
		const stage = stageByIndex[idx] ?? 0;
		const driveId = extractDriveId(rawUrl);
		if (driveId && stage === 0) {
			stageByIndex = { ...stageByIndex, [idx]: 1 };
			return;
		}
		if (stage < 2 && fallbackCandidate && getSrc(rawUrl, idx) !== fallbackCandidate) {
			stageByIndex = { ...stageByIndex, [idx]: 2 };
			return;
		}
		loadedByIndex = { ...loadedByIndex, [idx]: true };
	}
</script>

<article
	onpointerenter={() => (isHovered = true)}
	onpointerleave={() => (isHovered = false)}
	class="editorial-card group relative flex w-full min-w-0 flex-col overflow-hidden rounded-[20px] border border-[#1E251A]/[0.12] bg-[#FFFFFF] text-[#1C1E1B] ring-1 ring-[#E9E3D6]/80 sm:rounded-[22px]"
	class:is-hovered={isHovered}
>
	<button
		type="button"
		onclick={() => onSelect?.(item)}
		class="flex w-full min-w-0 cursor-pointer flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2E3B29]/35"
		aria-label="Open {item?.title ?? 'product'}{pricing.currentLabel ? ` — ${pricing.currentLabel}` : ''}"
	>
		<!-- Uniform Editorial Header -->
		<div class="flex h-9 shrink-0 items-center justify-between gap-1.5 px-3 sm:h-10 sm:gap-2 sm:px-3.5">
			<span class="min-w-0 truncate text-[9px] font-semibold uppercase tracking-[0.1em] text-[#4E5C46] transition-colors duration-500 group-hover:text-[#1E251A] sm:text-[9.5px] sm:tracking-[0.18em]">
				{item?.brand || item?.category_name || 'Editorial'}
			</span>
			{#if primaryActive}
				<span
					class="max-w-[46%] shrink-0 truncate rounded-full bg-[#FAF5EE] px-2 py-0.5 text-[8.5px] font-medium text-[#2E3B29] transition-colors duration-500 group-hover:bg-[#E9E3D6] sm:px-2.5 sm:text-[9px]"
				>
					{primaryActive}
				</span>
			{:else if pricing.discountPct > 0}
				<span class="shrink-0 rounded-full bg-[#2E3B29] px-2 py-0.5 text-[8.5px] font-semibold tracking-wide text-[#FAF5EE] sm:px-2.5 sm:text-[9px]">
					{pricing.discountPct}% OFF
				</span>
			{/if}
		</div>

		<!-- Fixed-Ratio Stage -->
		<div class="stage relative aspect-[4/4.2] w-full overflow-hidden border-y border-[#1E251A]/[0.07] bg-[#FAF5EE]">
			{#if !loadedByIndex[activeIndex]}
				<div class="lazy-shimmer pointer-events-none absolute inset-0 z-[1]" aria-hidden="true"></div>
			{/if}

			{#each imageList as rawUrl, idx (`${idx}-${rawUrl}`)}
				{@const isCurrent = idx === activeIndex}
				{@const isLeaving = idx === prevIndex && isTransitioning}
				{@const isLoaded = Boolean(loadedByIndex[idx])}
				<img
					use:imgAction={idx}
					src={getSrc(rawUrl, idx)}
					alt={item?.title ?? 'Product'}
					loading={idx === 0 ? 'eager' : 'lazy'}
					decoding="async"
					referrerpolicy="no-referrer"
					onload={() => handleLoad(idx)}
					onerror={() => handleError(rawUrl, idx)}
					class="stage-img absolute inset-0 block h-full w-full object-cover object-center transition-opacity duration-500 ease-out {isCurrent
						? isTransitioning
							? isLoaded
								? 'slide-enter z-10 opacity-100'
								: 'z-10 opacity-0'
							: isLoaded
								? 'slide-rest z-10 opacity-100'
								: 'z-10 opacity-0'
						: isLeaving
							? 'slide-exit z-[5] opacity-0'
							: 'pointer-events-none z-0 opacity-0'}"
				/>
			{/each}

			{#if hasMultiple}
				<div class="pointer-events-none absolute inset-x-0 bottom-2.5 z-30 flex items-center justify-center gap-1" aria-hidden="true">
					{#each imageList as _, idx (idx)}
						<span
							class="h-1 rounded-full transition-all duration-500 {idx === activeIndex
								? 'w-4 bg-[#2E3B29]'
								: 'w-1 bg-[#1E251A]/25'}"
						></span>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Bottom Meta Row: Full-width title/subtitle + price/CTA row -->
		<div class="flex shrink-0 flex-col gap-2 px-3 py-2.5 sm:px-3.5 sm:py-3">
			<div class="min-w-0">
				<h3 class="line-clamp-2 text-[12.5px] font-semibold capitalize leading-snug tracking-[-0.015em] text-[#1E251A] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 sm:text-[13.5px]">
					{item?.title ?? 'Untitled Product'}
				</h3>
				<p class="mt-0.5 truncate text-[10.5px] text-[#4E5C46] sm:text-[11px]">
					{item?.subtitle || item?.category_name || 'Daily formulation'}
				</p>
			</div>

			<div class="flex items-end justify-between gap-2 border-t border-[#1E251A]/[0.06] pt-2 tabular-nums">
				{#if pricing.currentLabel}
					<div class="flex min-w-0 flex-col leading-none">
						<div class="flex flex-wrap items-baseline gap-1.5">
							<span class="text-[13px] font-semibold tracking-tight text-[#1E251A] sm:text-[14px]">
								{pricing.currentLabel}
							</span>
							{#if pricing.scratchLabel}
								<span class="text-[10px] font-normal text-[#4E5C46]/65 line-through">
									{pricing.scratchLabel}
								</span>
							{/if}
						</div>
						{#if pricing.discountPct > 0}
							<span class="mt-1 text-[9px] font-semibold tracking-wide text-[#2E3B29]">
								Save {pricing.discountPct}%
							</span>
						{/if}
					</div>
				{:else}
					<span></span>
				{/if}

				<span
					class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2E3B29] text-[#FAF5EE] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:scale-105 group-hover:bg-[#4E5C46]"
					aria-hidden="true"
				>
					<svg viewBox="0 0 16 16" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M3.2 8h9.6M8.9 4.1 12.8 8l-3.9 3.9" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
				</span>
			</div>
		</div>
	</button>
</article>

<style>
	.editorial-card {
		--ease: cubic-bezier(0.22, 1, 0.36, 1);
		--motion-ease: cubic-bezier(0.16, 1, 0.3, 1);
		transform: translate3d(0, 0, 0);
		box-shadow:
			0 10px 24px -12px rgba(30, 37, 26, 0.14),
			0 2px 6px -1px rgba(30, 37, 26, 0.06);
		transition:
			transform 620ms var(--ease),
			box-shadow 620ms var(--ease),
			border-color 450ms var(--ease);
	}

	.editorial-card.is-hovered {
		transform: translate3d(0, -5px, 0);
		border-color: rgba(46, 59, 41, 0.28);
		box-shadow:
			0 24px 44px -18px rgba(30, 37, 26, 0.24),
			0 6px 14px -4px rgba(30, 37, 26, 0.08);
	}

	.stage {
		transition: border-color 450ms var(--ease);
	}

	.editorial-card.is-hovered .stage {
		border-color: rgba(30, 37, 26, 0.14);
	}

	.lazy-shimmer {
		background: linear-gradient(
			110deg,
			rgba(233, 227, 214, 0.35) 20%,
			rgba(255, 255, 255, 0.72) 50%,
			rgba(233, 227, 214, 0.35) 80%
		);
		background-size: 200% 100%;
		animation: shimmerSlide 1.4s ease-in-out infinite;
	}

	@keyframes shimmerSlide {
		0% {
			background-position: 200% 0;
		}
		100% {
			background-position: -200% 0;
		}
	}

	.stage-img {
		will-change: transform, opacity;
	}

	.slide-rest {
		transform: translate3d(0, 0, 0) scale(1.015);
		transition: transform 900ms var(--ease);
	}

	.editorial-card.is-hovered .slide-rest {
		transform: translate3d(0, 0, 0) scale(1.06);
	}

	.slide-enter {
		animation: kenBurnsIn 1450ms var(--motion-ease) forwards;
	}

	.slide-exit {
		animation: kenBurnsOut 1200ms var(--motion-ease) forwards;
	}

	@keyframes kenBurnsIn {
		0% {
			opacity: 0;
			transform: translate3d(4%, 0, 0) scale(1.085);
		}
		100% {
			opacity: 1;
			transform: translate3d(0, 0, 0) scale(1.02);
		}
	}

	@keyframes kenBurnsOut {
		0% {
			opacity: 1;
			transform: translate3d(0, 0, 0) scale(1.02);
		}
		100% {
			opacity: 0;
			transform: translate3d(-3%, 0, 0) scale(1);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.editorial-card,
		.stage,
		.lazy-shimmer,
		.stage-img,
		.slide-rest,
		.slide-enter,
		.slide-exit {
			transition: none !important;
			animation: none !important;
		}
	}
</style>