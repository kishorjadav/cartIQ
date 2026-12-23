<script>
	import RangeCard from './RangeCard.svelte';

	let {
		items = [],
		heading = "Six things. That's the range.",
		description = "Hover a jar to see what's in it. Every product has its own colour, so you'll know it on the shelf.",
		ctaLabel = 'Shop everything',
		onSelect = null,
		onQuickAdd = null,
		onShopAll = null
	} = $props();
</script>

<section class="min-h-screen w-full bg-[#F4EFEA] px-6 py-14 text-[#1C1E1B] md:px-12 lg:px-16">
	<div class="mx-auto max-w-6xl">
		<div class="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
			<h2 class="max-w-md font-sans text-4xl font-medium leading-[1.03] tracking-[-0.03em] md:text-5xl">
				{heading}
			</h2>
			<p class="max-w-xs text-xs leading-relaxed text-[#1C1E1B]/65 md:text-right">
				{description}
			</p>
		</div>

		<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
			{#each items as item (item.id)}
				<RangeCard {item} {onSelect} {onQuickAdd} />
			{/each}
		</div>

		{#if onShopAll}
			<div class="mt-8 flex justify-center">
				<button
					type="button"
					onclick={onShopAll}
					class="group inline-flex cursor-pointer items-center gap-3 rounded-full border border-black/15 bg-white/80 px-5 py-2.5 text-xs font-medium text-[#1C1E1B] shadow-sm transition hover:bg-[#1C1E1B] hover:text-white"
				>
					<span>{ctaLabel}</span>
					<span class="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1C1E1B] text-[10px] text-white transition-transform group-hover:translate-x-0.5 group-hover:bg-white group-hover:text-[#1C1E1B]">
						→
					</span>
				</button>
			</div>
		{/if}
	</div>
</section>