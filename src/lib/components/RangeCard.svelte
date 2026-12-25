<script>
	let {
		item,
		onSelect = null,
		onQuickAdd = null
	} = $props();

	let isHovered = $state(false);
	let imgFailed = $state(false);

	const isDark = $derived(item.theme === 'dark');
	const isFallbackActive = $derived(imgFailed || !item.image);
	const activeSrc = $derived(
		imgFailed ? item.fallbackImage || item.image : item.image
	);
	const assets = $derived(item.hoverAssets ?? []);

	const wordSizeClass = $derived(
		item.word.length <= 4
			? 'text-[31cqw] tracking-[-0.055em]'
			: item.word.length <= 5
				? 'text-[25.5cqw] tracking-[-0.055em]'
				: 'text-[19.5cqw] tracking-[-0.055em]'
	);

	function handleError() {
		if (!imgFailed && item.fallbackImage && item.fallbackImage !== item.image) {
			imgFailed = true;
		}
	}

	function handleOpenDetail(e) {
		e?.stopPropagation?.();
		onSelect?.(item);
	}
</script>

<div
	role="group"
	onmouseenter={() => (isHovered = true)}
	onmouseleave={() => (isHovered = false)}
	style:--bg-light={item.bgLight}
	style:--bg-mid={item.bg}
	style:--bg-deep={item.bgDeep}
	style:--word-color={item.wordColor ?? (isDark ? 'rgba(255,255,255,0.17)' : 'rgba(28,30,27,0.2)')}
	style:--word-hover={item.wordHoverColor ?? (isDark ? 'rgba(255,255,255,0.27)' : 'rgba(28,30,27,0.3)')}
	class="brume-card group relative aspect-[4/5.1] w-full overflow-hidden rounded-[20px] [container-type:inline-size] transition-[box-shadow,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] {isDark
		? 'text-[#F6F1F4]'
		: 'text-[#1C1E1B]'}"
	class:is-hovered={isHovered}
>
	<button
		type="button"
		onclick={() => onSelect?.(item)}
		class="relative h-full w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-black/35"
		aria-label="{item.title} — {item.priceLabel ?? item.price}"
	>
		<!-- Full-bleed behind-product display word -->
		<span
			class="brume-word pointer-events-none absolute inset-x-[-10%] top-[43%] -translate-y-1/2 select-none whitespace-nowrap text-center font-sans font-black leading-[0.88] {wordSizeClass}"
		>
			{item.word}
		</span>

		<!-- Hover-only botanical / ingredient props (strictly hidden before hover) -->
		<div
			class="pointer-events-none absolute inset-0 z-10 overflow-hidden transition-opacity duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] {isHovered
				? 'opacity-100'
				: 'opacity-0'}"
			aria-hidden="true"
		>
			{#each assets as asset, idx (asset.id ?? idx)}
				{#if asset.kind === 'jasmine-flower'}
					<svg
						class="brume-prop absolute h-20 w-20 {asset.className ?? 'left-4 top-8'}"
						style="--tx-idle:-22px;--ty-idle:12px;--rot-idle:-26deg;--rot-hover:-10deg;"
						viewBox="0 0 120 120"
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
				{:else if asset.kind === 'cream-swirl'}
					<svg
						class="brume-prop absolute h-24 w-24 {asset.className ?? '-right-3 top-[46%]'}"
						style="--tx-idle:24px;--ty-idle:8px;--rot-idle:12deg;--rot-hover:2deg;"
						viewBox="0 0 120 120"
					>
						<circle cx="60" cy="62" r="42" fill="#F8F3E5" />
						<path
							d="M28 66 C30 38, 66 24, 86 48 C98 64, 82 92, 56 94 C36 96, 28 76, 44 62 C54 54, 72 60, 66 74"
							fill="none"
							stroke="#DFCEAE"
							stroke-width="5.5"
							stroke-linecap="round"
						/>
					</svg>
				{:else if asset.kind === 'oil-droplet'}
					<svg
						class="brume-prop absolute h-20 w-20 {asset.className ?? 'left-4 top-7'}"
						style="--tx-idle:-18px;--ty-idle:-14px;--rot-idle:-8deg;--rot-hover:0deg;"
						viewBox="0 0 120 120"
					>
						<defs>
							<radialGradient id="oil-{item.id}-{idx}" cx="35%" cy="30%" r="68%">
								<stop offset="0%" stop-color="#FFFCEB" />
								<stop offset="45%" stop-color="#F1CB5B" />
								<stop offset="85%" stop-color="#C48F1B" />
								<stop offset="100%" stop-color="#7B5307" />
							</radialGradient>
						</defs>
						<circle cx="60" cy="60" r="46" fill="url(#oil-{item.id}-{idx})" />
						<ellipse cx="42" cy="35" rx="16" ry="8.5" transform="rotate(-28 42 35)" fill="#FFFFFF" opacity="0.82" />
					</svg>
				{:else if asset.kind === 'fennel-sprig'}
					<svg
						class="brume-prop absolute h-20 w-20 {asset.className ?? 'right-2 top-[35%]'}"
						style="--tx-idle:20px;--ty-idle:-12px;--rot-idle:28deg;--rot-hover:8deg;"
						viewBox="0 0 100 100"
						fill="none"
					>
						<path
							d="M22 80 Q50 54 78 20 M34 66 L24 44 M46 54 L40 28 M58 42 L58 18 M50 50 L78 48 M62 36 L86 32"
							stroke="#5E7B33"
							stroke-width="3.6"
							stroke-linecap="round"
						/>
					</svg>
				{:else if asset.kind === 'oat-cluster'}
					<svg
						class="brume-prop absolute h-20 w-20 {asset.className ?? 'left-4 top-8'}"
						style="--tx-idle:-18px;--ty-idle:-10px;--rot-idle:-10deg;--rot-hover:0deg;"
						viewBox="0 0 120 120"
					>
						<ellipse cx="46" cy="54" rx="23" ry="12" transform="rotate(-24 46 54)" fill="#DFC397" />
						<ellipse cx="72" cy="48" rx="21" ry="11" transform="rotate(18 72 48)" fill="#E9D2AC" />
						<ellipse cx="60" cy="72" rx="25" ry="13" transform="rotate(-8 60 72)" fill="#C6A473" />
					</svg>
				{:else if asset.kind === 'rose-petal'}
					<svg
						class="brume-prop absolute h-24 w-24 {asset.className ?? 'left-3 top-8'}"
						style="--tx-idle:-20px;--ty-idle:-12px;--rot-idle:-28deg;--rot-hover:-10deg;"
						viewBox="0 0 120 120"
					>
						<path d="M60 14 C94 24 108 62 86 96 C66 114 34 104 24 74 C16 48 32 20 60 14 Z" fill="#F8DFE6" />
						<path d="M60 22 C76 40 78 68 62 94" stroke="#DFA7B8" stroke-width="2.4" fill="none" opacity="0.65" />
						<circle cx="72" cy="46" r="3.5" fill="#FFFFFF" opacity="0.85" />
					</svg>
				{:else if asset.kind === 'mist-splash'}
					<svg
						class="brume-prop absolute h-24 w-24 {asset.className ?? '-right-2 top-[46%]'}"
						style="--tx-idle:22px;--ty-idle:8px;--rot-idle:8deg;--rot-hover:0deg;"
						viewBox="0 0 120 120"
					>
						<path d="M22 72 Q54 44 96 58 Q74 88 32 86 Z" fill="#FFFFFF" opacity="0.62" />
						<circle cx="88" cy="36" r="6" fill="#FFFFFF" opacity="0.7" />
						<circle cx="102" cy="52" r="4" fill="#FFFFFF" opacity="0.6" />
						<circle cx="78" cy="92" r="4.5" fill="#FFFFFF" opacity="0.55" />
					</svg>
				{:else if asset.kind === 'almond-pair'}
					<svg
						class="brume-prop absolute h-24 w-24 {asset.className ?? 'left-3 top-8'}"
						style="--tx-idle:-18px;--ty-idle:-10px;--rot-idle:-22deg;--rot-hover:-6deg;"
						viewBox="0 0 120 120"
					>
						<ellipse cx="40" cy="60" rx="18" ry="30" transform="rotate(-16 40 60)" fill="#B56A33" />
						<ellipse cx="74" cy="60" rx="18" ry="30" transform="rotate(14 74 60)" fill="#C67B40" />
						<path d="M64 46 L76 62 L66 76" fill="#F2DEC0" />
					</svg>
				{:else if asset.kind === 'milk-splash'}
					<svg
						class="brume-prop absolute h-24 w-24 {asset.className ?? '-right-2 top-[46%]'}"
						style="--tx-idle:22px;--ty-idle:10px;--rot-idle:10deg;--rot-hover:0deg;"
						viewBox="0 0 120 120"
					>
						<path d="M24 72 C34 88 86 88 96 68 L104 42 L82 58 L64 34 L50 58 L20 46 Z" fill="#FAF7F2" opacity="0.92" />
						<circle cx="94" cy="28" r="4" fill="#FFFFFF" opacity="0.8" />
						<circle cx="26" cy="30" r="3.5" fill="#FFFFFF" opacity="0.7" />
					</svg>
				{:else if asset.kind === 'rosehip-neroli'}
					<svg
						class="brume-prop absolute h-24 w-24 {asset.className ?? 'left-4 top-8'}"
						style="--tx-idle:-18px;--ty-idle:-12px;--rot-idle:-14deg;--rot-hover:-2deg;"
						viewBox="0 0 120 120"
					>
						<path d="M26 92 Q62 58 94 28" stroke="#628038" stroke-width="3.6" stroke-linecap="round" fill="none" />
						<ellipse cx="44" cy="56" rx="12" ry="16" transform="rotate(-22 44 56)" fill="#DC5138" />
						<ellipse cx="70" cy="44" rx="11" ry="15" transform="rotate(14 70 44)" fill="#C63D26" />
						<g transform="translate(76 74)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-14" rx="5.5" ry="13" fill="#FAF7F2" transform="rotate({deg})" />
							{/each}
							<circle r="3.5" fill="#D5A63B" />
						</g>
					</svg>
				{:else if asset.src}
					<img
						src={asset.src}
						alt=""
						class="brume-prop absolute h-20 w-20 object-contain {asset.className ?? 'left-4 top-8'}"
						style="--tx-idle:-16px;--ty-idle:-12px;--rot-idle:-10deg;--rot-hover:0deg;"
					/>
				{/if}
			{/each}
		</div>

		<!-- Centered Product Cutout -->
		<div class="relative z-20 flex h-full w-full items-center justify-center px-4 pb-12 pt-5">
			<div
				class="pointer-events-none absolute bottom-[50px] h-5 rounded-full bg-black/15 blur-md transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] {isHovered
					? 'w-44 opacity-70'
					: 'w-32 opacity-35'}"
			></div>

			

			<img
				src={activeSrc}
				alt={item.title}
				onerror={handleError}
				class="relative z-10 object-contain transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] {isFallbackActive
					? 'max-h-[62%] w-[84%] rounded-xl drop-shadow-lg'
					: 'max-h-[76%] w-[78%] drop-shadow-[0_18px_24px_rgba(0,0,0,0.18)]'} {isHovered
					? '-translate-y-2 scale-[1.035]'
					: 'translate-y-0 scale-100'} {isDark ? '' : 'mix-blend-multiply'}"
			/>
		</div>

		<!-- Bottom Row: Title/Subtitle Left, Price Right -->
		<div class="pointer-events-none absolute inset-x-4 bottom-3.5 z-30 flex items-end justify-between gap-2">
			<div class="min-w-0">
				<div class="truncate text-[11.5px] font-semibold leading-tight tracking-[-0.01em]">{item.title}</div>
				<div class="truncate text-[9.5px] opacity-65">{item.subtitle}</div>
			</div>
			<div class="shrink-0 text-[10.5px] font-medium tabular-nums opacity-80">
				{item.priceLabel ?? item.price}
			</div>
		</div>
	</button>

	<!-- Hover-Only Circular Detail Arrow (→) Button -->
	<button
		type="button"
		onclick={handleOpenDetail}
		aria-label="View {item.title} details"
		class="absolute bottom-12 right-3.5 z-30 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full shadow-md transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-105 active:scale-95 {isHovered
			? 'translate-y-0 opacity-100'
			: 'pointer-events-none translate-y-1.5 opacity-0'} {isDark
			? 'bg-white text-[#1C1E1B]'
			: 'bg-[#1C1E1B] text-white'}"
	>
		<svg viewBox="0 0 16 16" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
			<path d="M3.2 8h9.6M8.9 4.1 12.8 8l-3.9 3.9" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	</button>
</div>

<style>
	.brume-card {
		background:
			radial-gradient(ellipse 82% 72% at 50% 42%, var(--bg-light) 0%, var(--bg-mid) 62%, var(--bg-deep) 100%);
	}

	.brume-card.is-hovered {
		box-shadow: 0 18px 34px -14px rgba(28, 30, 27, 0.22);
	}

	.brume-word {
		color: var(--word-color);
		transition:
			color 650ms cubic-bezier(0.16, 1, 0.3, 1),
			transform 750ms cubic-bezier(0.16, 1, 0.3, 1),
			letter-spacing 750ms cubic-bezier(0.16, 1, 0.3, 1);
	}

	.brume-card.is-hovered .brume-word {
		color: var(--word-hover);
		transform: translateY(-50%) scale(1.03);
		letter-spacing: -0.025em;
	}

	.brume-prop {
		transform: translate3d(var(--tx-idle, 0px), var(--ty-idle, 0px), 0)
			rotate(var(--rot-idle, 0deg))
			scale(0.84);
		transition:
			transform 700ms cubic-bezier(0.16, 1, 0.3, 1),
			filter 700ms cubic-bezier(0.16, 1, 0.3, 1);
		filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.16));
	}

	.brume-card.is-hovered .brume-prop {
		transform: translate3d(0px, 0px, 0)
			rotate(var(--rot-hover, 0deg))
			scale(1);
	}
</style>