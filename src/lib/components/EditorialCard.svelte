<script>
	let {
		item,
		onSelect = null
	} = $props();

	const FALLBACK_IMAGE =
		'/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png';

	let isHovered = $state(false);
	let errorStage = $state(0); // 0: primary, 1: drive uc fallback, 2: fallbackImage
	let sheenX = $state(50);
	let sheenY = $state(45);
	let autoFit = $state(null); // 'contain' | 'cover'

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

		if (stage === 0) {
			return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`;
		}
		if (stage === 1) {
			return `https://drive.google.com/uc?export=view&id=${driveId}`;
		}
		return rawUrl;
	}

	const rawCandidate = $derived(item?.cutoutImage || item?.image || item?.image_url || '');
	const fallbackCandidate = $derived(item?.fallbackImage || FALLBACK_IMAGE);

	const activeSrc = $derived.by(() => {
		if (errorStage >= 2) return fallbackCandidate;
		return toRenderableUrl(rawCandidate, errorStage);
	});

	const primaryActive = $derived(
		Array.isArray(item?.actives) && item.actives.length > 0 ? item.actives[0] : null
	);

	const fitMode = $derived.by(() => {
		if (item?.fit === 'cover' || item?.fit === 'contain') return item.fit;
		if (item?.hasWhiteBg === true) return 'contain';
		if (item?.hasWhiteBg === false) return 'cover';
		if (autoFit) return autoFit;

		const brand = String(item?.brand ?? '').toLowerCase();
		const title = String(item?.title ?? '').toLowerCase();
		if (brand.includes('deconstruct')) return 'cover';
		if (title.includes('light fluid')) return 'cover';
		return 'contain';
	});

	function handleLoad(e) {
		if (item?.fit || typeof item?.hasWhiteBg === 'boolean') return;
		const img = e.currentTarget;
		if (!img?.naturalWidth || !img?.naturalHeight) return;
		const ratio = img.naturalWidth / img.naturalHeight;
		autoFit = ratio > 1.38 ? 'contain' : autoFit;
	}

	function handleError() {
		const driveId = extractDriveId(rawCandidate);
		if (driveId && errorStage === 0) {
			errorStage = 1;
			return;
		}
		if (errorStage < 2 && fallbackCandidate && activeSrc !== fallbackCandidate) {
			errorStage = 2;
			autoFit = 'cover';
		}
	}

	function handlePointerMove(e) {
		const rect = e.currentTarget.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		sheenX = ((e.clientX - rect.left) / rect.width) * 100;
		sheenY = ((e.clientY - rect.top) / rect.height) * 100;
	}

	function handlePointerEnter(e) {
		isHovered = true;
		handlePointerMove(e);
	}

	function handlePointerLeave() {
		isHovered = false;
		sheenX = 50;
		sheenY = 45;
	}
</script>

<article
	onpointerenter={handlePointerEnter}
	onpointermove={handlePointerMove}
	onpointerleave={handlePointerLeave}
	style:--sheen-x="{sheenX}%"
	style:--sheen-y="{sheenY}%"
	class="editorial-card group relative flex w-full min-w-0 flex-col overflow-hidden rounded-[20px] border border-black/10 bg-[#FAF8F4] text-[#1C1E1B]"
	class:is-hovered={isHovered}
>
	<button
		type="button"
		onclick={() => onSelect?.(item)}
		class="flex w-full min-w-0 cursor-pointer flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-black/35"
		aria-label="Open {item?.title ?? 'product'} — {item?.priceLabel ?? item?.price ?? ''}"
	>
		<!-- Uniform Editorial Header -->
		<div class="flex h-10 shrink-0 items-center justify-between gap-2 px-3.5">
			<span class="truncate text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#1C1E1B]/55 transition-colors duration-500 group-hover:text-[#1C1E1B]/85">
				{item?.brand || item?.category_name || 'Editorial'}
			</span>
			{#if primaryActive}
				<span
					class="max-w-[48%] shrink-0 truncate rounded-full border border-black/10 bg-[#F2EFE9] px-2 py-0.5 text-[9px] font-medium text-[#1C1E1B]/70 transition-colors duration-500 group-hover:border-black/20 group-hover:bg-white"
				>
					{primaryActive}
				</span>
			{/if}
		</div>

		<!-- Fixed-Ratio Stage -->
		<div
			class="stage relative aspect-[4/4.2] w-full overflow-hidden border-y border-black/8 {fitMode === 'contain'
				? 'bg-white'
				: 'bg-[#F2EFE9]'}"
		>
			<div class="stage-glow pointer-events-none absolute inset-0 z-10" aria-hidden="true"></div>
			<div class="stage-sweep pointer-events-none absolute inset-0 z-10" aria-hidden="true"></div>

			<img
				src={activeSrc}
				alt={item?.title ?? 'Product'}
				loading="lazy"
				decoding="async"
				referrerpolicy="no-referrer"
				onload={handleLoad}
				onerror={handleError}
				class="stage-img block h-full w-full {fitMode === 'contain'
					? 'object-contain p-3'
					: 'object-cover'}"
			/>
		</div>

		<!-- Bottom Meta Row -->
		<div class="flex h-[58px] shrink-0 items-center justify-between gap-2.5 px-3.5">
			<div class="min-w-0 flex-1">
				<h3 class="truncate text-[12px] font-semibold leading-snug tracking-[-0.015em] text-[#1C1E1B] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5">
					{item?.title ?? 'Untitled Product'}
				</h3>
				<p class="truncate text-[10px] text-[#1C1E1B]/60">
					{item?.subtitle || item?.category_name || 'Daily formulation'}
				</p>
			</div>

			<div class="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-right text-[11px] font-semibold tabular-nums text-[#1C1E1B]">
				<span>{item?.priceLabel ?? item?.price ?? ''}</span>
				<svg
					viewBox="0 0 16 16"
					class="h-3.5 w-3.5 opacity-45 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-100"
					fill="none"
					stroke="currentColor"
					stroke-width="1.8"
					aria-hidden="true"
				>
					<path d="M3.2 8h9.6M8.9 4.1 12.8 8l-3.9 3.9" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
			</div>
		</div>
	</button>
</article>

<style>
	.editorial-card {
		--ease: cubic-bezier(0.22, 1, 0.36, 1);
		transform: translate3d(0, 0, 0);
		transition:
			transform 620ms var(--ease),
			box-shadow 620ms var(--ease),
			border-color 450ms var(--ease);
	}

	.editorial-card.is-hovered {
		transform: translate3d(0, -5px, 0);
		border-color: rgba(28, 30, 27, 0.22);
		box-shadow: 0 24px 44px -20px rgba(28, 30, 27, 0.22);
	}

	.stage {
		transition: border-color 450ms var(--ease);
	}

	.editorial-card.is-hovered .stage {
		border-color: rgba(28, 30, 27, 0.14);
	}

	.stage-glow {
		opacity: 0;
		background: radial-gradient(
			220px circle at var(--sheen-x) var(--sheen-y),
			rgba(255, 255, 255, 0.55),
			rgba(255, 255, 255, 0) 70%
		);
		transition: opacity 420ms var(--ease);
	}

	.editorial-card.is-hovered .stage-glow {
		opacity: 1;
	}

	.stage-sweep {
		transform: translate3d(-135%, 0, 0) skewX(-18deg);
		background: linear-gradient(
			90deg,
			rgba(255, 255, 255, 0) 0%,
			rgba(255, 255, 255, 0.32) 50%,
			rgba(255, 255, 255, 0) 100%
		);
		opacity: 0;
		transition:
			transform 820ms var(--ease),
			opacity 320ms var(--ease);
	}

	.editorial-card.is-hovered .stage-sweep {
		opacity: 1;
		transform: translate3d(185%, 0, 0) skewX(-18deg);
	}

	.stage-img {
		transform: translate3d(0, 0, 0) scale(1);
		transition: transform 650ms var(--ease);
		will-change: transform;
	}

	.editorial-card.is-hovered .stage-img {
		transform: scale(1.045);
	}

	@media (prefers-reduced-motion: reduce) {
		.editorial-card,
		.stage,
		.stage-glow,
		.stage-sweep,
		.stage-img {
			transition: none !important;
			animation: none !important;
		}
	}
</style>