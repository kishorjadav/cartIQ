<script>
  import Carousel from '$lib/components/Carousel.svelte';
  import RangeCard from '$lib/components/RangeCard.svelte';

  let { data } = $props();

	let showAll = $state(false);
	let bag = $state([]);
	let toast = $state('');
	let toastTimer;

	const allProducts = $derived(data.products ?? []);
	const visibleItems = $derived(showAll ? allProducts : allProducts.slice(0, 6));

	function pushToast(msg) {
		toast = msg;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => {
			toast = '';
		}, 2200);
	}

	function handleSelect(item) {
		pushToast(`Opened ${item.title} (${item.subtitle})`);
	}

	function handleQuickAdd(item) {
		bag = [...bag, item];
		pushToast(`Added ${item.title} · Bag: ${bag.length}`);
	}

	function handleToggleRange() {
		showAll = !showAll;
		pushToast(
			showAll ? `Showing ${allProducts.length} products` : 'Showing 6 core products'
		);
	
	}
</script>

<Carousel slides={data.carouselSlides}/>

<section class="min-h-screen w-full bg-[#F7F3EE] px-5 py-10 text-[#1C1E1B] md:px-10 lg:px-14">
	{#if toast}
		<div class="fixed right-5 top-5 z-50 rounded-full bg-[#1C1E1B] px-4 py-2 text-xs text-white shadow-lg">
			{toast}
		</div>
	{/if}

	<div class="mx-auto max-w-[1160px]">
		<div class="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
			<h1 class="max-w-md font-sans text-[2rem] font-medium leading-[1.04] tracking-[-0.03em] md:text-[2.5rem]">
				{showAll ? 'All in the range.' : "Six things. That's the range."}
			</h1>
			<p class="max-w-[260px] text-[11px] leading-[1.45] text-[#1C1E1B]/65 md:text-right">
				Hover a jar to see what's in it. Every product has its own colour, so you'll know it on the shelf.
			</p>
		</div>

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each visibleItems as item (item.id)}
				<RangeCard
					{item}
					onSelect={handleSelect}
					onQuickAdd={handleQuickAdd}
				/>
			{/each}
		</div>

		{#if allProducts.length > 6}
			<div class="mt-7 flex justify-center">
				<button
					type="button"
					onclick={handleToggleRange}
					class="group inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-black/10 bg-[#EFEAE3] px-4 py-2 text-[11px] font-medium text-[#1C1E1B] transition-colors duration-300 hover:bg-[#1C1E1B] hover:text-white"
				>
					<span>{showAll ? 'Show six core' : 'Shop everything'}</span>
					<span class="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1C1E1B] text-[10px] text-white transition-transform duration-300 group-hover:translate-x-0.5 group-hover:bg-white group-hover:text-[#1C1E1B]">
						→
					</span>
				</button>
			</div>
		{/if}
	</div>
</section>