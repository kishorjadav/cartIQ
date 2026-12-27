<script>
	import { FALLBACK_PRODUCT_IMAGE } from '$lib/catalog/productCard.js';

	let {
		label = '',
		count = null,
		image = '',
		collage = [],
		badge = '',
		active = false,
		index = 0,
		onSelect = null
	} = $props();

	const hasCollage = $derived(Array.isArray(collage) && collage.length > 1);
	const heroSrc = $derived(
		image || (Array.isArray(collage) && collage[0]) || FALLBACK_PRODUCT_IMAGE
	);
</script>

<button
	type="button"
	role="tab"
	aria-selected={active}
	onclick={() => onSelect?.()}
	style:--stagger="{Math.min(index, 10) * 50}ms"
	class="arch-tile group relative flex w-[100px] shrink-0 cursor-pointer flex-col items-center text-center focus:outline-none active:scale-[0.95] sm:w-[112px] md:w-[122px]"
	class:is-active={active}
>
	<!-- Ambient glow behind active arch -->
	<div
		class="pointer-events-none absolute -inset-x-1 top-2 h-[104px] rounded-t-[999px] rounded-b-[20px] bg-[#C89D7C]/25 blur-xl transition-opacity duration-500 sm:h-[116px] md:h-[124px] {active
			? 'opacity-100'
			: 'opacity-0 group-hover:opacity-60'}"
		aria-hidden="true"
	></div>

	<!-- Outer editorial frame -->
	<div
		class="arch-frame relative h-[108px] w-full overflow-hidden rounded-t-[999px] rounded-b-[20px] p-[2px] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:h-[120px] md:h-[130px] {active
			? '-translate-y-1 bg-gradient-to-b from-[#1C1E1B] via-[#6E5849] to-[#D8C3B0] shadow-[0_16px_30px_-12px_rgba(28,30,27,0.45)]'
			: 'bg-gradient-to-b from-black/15 via-[#D9C7BC]/60 to-black/10 shadow-[0_6px_18px_-8px_rgba(28,30,27,0.2)] group-hover:-translate-y-1.5 group-hover:from-[#1C1E1B]/45 group-hover:via-[#A8856B]/50 group-hover:shadow-[0_18px_32px_-12px_rgba(28,30,27,0.32)]'}"
	>
		<!-- Inner pedestal -->
		<div
			class="relative h-full w-full overflow-hidden rounded-t-[999px] rounded-b-[18px] bg-gradient-to-b from-[#F5E4E8] via-[#EFE3DE] to-[#E3D5CC]"
		>
			{#if hasCollage}
				<div class="grid h-full w-full grid-cols-2 grid-rows-2 gap-[2px] bg-[#F7F3EE]/90 p-[2px]">
					{#each collage.slice(0, 4) as thumb, idx (idx)}
						<div class="relative overflow-hidden rounded-[8px] bg-[#EDE5DF]">
							<img
								src={thumb}
								alt=""
								loading="lazy"
								decoding="async"
								referrerpolicy="no-referrer"
								onerror={(e) => {
									const img = e.currentTarget;
									if (img.dataset.fallbackApplied !== '1') {
										img.dataset.fallbackApplied = '1';
										img.src = FALLBACK_PRODUCT_IMAGE;
									}
								}}
								class="h-full w-full scale-[1.18] object-cover object-[50%_20%] contrast-[1.04] saturate-[1.08] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.28]"
								style:transition-delay="{idx * 40}ms"
							/>
						</div>
					{/each}
				</div>
			{:else}
				<img
					src={heroSrc}
					alt={label}
					loading="lazy"
					decoding="async"
					referrerpolicy="no-referrer"
					onerror={(e) => {
						const img = e.currentTarget;
						if (img.dataset.fallbackApplied !== '1') {
							img.dataset.fallbackApplied = '1';
							img.src = FALLBACK_PRODUCT_IMAGE;
						}
					}}
					class="h-full w-full origin-top scale-[1.36] object-cover object-[50%_18%] contrast-[1.04] saturate-[1.07] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.44]"
				/>
			{/if}

			<!-- Inner rim highlight -->
			<div
				class="pointer-events-none absolute inset-0 rounded-t-[999px] rounded-b-[18px] ring-1 ring-inset ring-white/55"
				aria-hidden="true"
			></div>

			<!-- Bottom editorial vignette + optional pill -->
			{#if badge}
				<div class="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-[#1C1E1B]/75 via-[#1C1E1B]/25 to-transparent px-1.5 pt-6 pb-2">
					<span class="inline-flex items-center rounded-full border border-white/70 bg-[#FAF6F1]/95 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-[#1C1E1B] uppercase shadow-sm backdrop-blur-md transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5">
						{badge}
					</span>
				</div>
			{:else}
				<div class="pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-[#1C1E1B]/28 to-transparent"></div>
			{/if}

			<!-- Diagonal sheen sweep -->
			<div class="arch-sheen pointer-events-none absolute inset-0" aria-hidden="true"></div>
		</div>
	</div>

	<!-- Title & count -->
	<div class="mt-2.5 flex items-center justify-center gap-1.5">
		<span
			class="line-clamp-1 text-[11.5px] tracking-[-0.01em] capitalize transition-colors duration-300 sm:text-xs {active
				? 'font-semibold text-[#1C1E1B]'
				: 'font-medium text-[#1C1E1B]/75 group-hover:text-[#1C1E1B]'}"
		>
			{label}
		</span>
		{#if count !== null && count !== undefined}
			<span
				class="rounded-full px-1.5 py-[1px] text-[9.5px] font-semibold tabular-nums transition-all duration-300 {active
					? 'bg-[#1C1E1B] text-[#F7F3EE] shadow-xs'
					: 'bg-[#1C1E1B]/[0.07] text-[#1C1E1B]/65 group-hover:bg-[#1C1E1B]/15 group-hover:text-[#1C1E1B]'}"
			>
				{count}
			</span>
		{/if}
	</div>

	<!-- Sliding active indicator -->
	<span
		class="mt-1.5 h-[3px] rounded-full bg-gradient-to-r from-[#6E5849] via-[#1C1E1B] to-[#6E5849] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] {active
			? 'w-7 opacity-100'
			: 'w-0 opacity-0 group-hover:w-3 group-hover:opacity-45'}"
		aria-hidden="true"
	></span>
</button>

<style>
	.arch-tile {
		animation: archReveal 540ms cubic-bezier(0.22, 1, 0.36, 1) both;
		animation-delay: var(--stagger, 0ms);
	}

	.arch-sheen {
		background: linear-gradient(
			112deg,
			transparent 22%,
			rgba(255, 255, 255, 0.45) 48%,
			transparent 72%
		);
		transform: translateX(-135%);
		transition: transform 820ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	.arch-tile:hover .arch-sheen,
	.arch-tile:focus-visible .arch-sheen {
		transform: translateX(135%);
	}

	@keyframes archReveal {
		from {
			opacity: 0;
			transform: translateY(12px) scale(0.94);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.arch-tile,
		.arch-frame,
		.arch-sheen {
			animation: none !important;
			transition: none !important;
		}
	}
</style>