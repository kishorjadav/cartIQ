<script>
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Header from '$lib/components/Header.svelte';

	let { data } = $props();

	const PALETTES = [
		{
			surface: 'bg-[#EDE6DC]',
			text: 'text-[#1C1E1B]',
			muted: 'text-[#1C1E1B]/60',
			watermark: 'text-[#1C1E1B]/12',
			overlay: 'from-[#EDE6DC]/25 via-transparent to-[#EDE6DC]/85',
			ring: 'ring-[#1C1E1B]/25'
		},
		{
			surface: 'bg-[#EAE2D3]',
			text: 'text-[#1C1E1B]',
			muted: 'text-[#1C1E1B]/60',
			watermark: 'text-[#1C1E1B]/12',
			overlay: 'from-[#EAE2D3]/25 via-transparent to-[#EAE2D3]/85',
			ring: 'ring-[#1C1E1B]/25'
		},
		{
			surface: 'bg-[#261B21]',
			text: 'text-[#F7F3EE]',
			muted: 'text-[#F7F3EE]/65',
			watermark: 'text-white/12',
			overlay: 'from-[#261B21]/25 via-transparent to-[#261B21]/90',
			ring: 'ring-white/30'
		}
	];

	let selectedFilter = $state(page.url.searchParams.get('filter') || 'all');

	const categories = $derived(Array.isArray(data?.categories) ? data.categories : []);
	const products = $derived(Array.isArray(data?.products) ? data.products : []);
	const cartCount = $derived(Number(data?.cartCount ?? 0));

	const mainCategories = $derived(
		categories.filter((c) => c.parent_id == null || c.parent_id === '')
	);

	const subCategories = $derived(
		categories.filter((c) => c.parent_id != null && c.parent_id !== '')
	);

	const categoryMap = $derived(new Map(categories.map((c) => [String(c.id), c])));

	const filteredSubCategories = $derived.by(() => {
		if (selectedFilter === 'all') return subCategories;
		const byParent = subCategories.filter((c) => String(c.parent_id) === String(selectedFilter));
		if (byParent.length > 0) return byParent;
		return subCategories.filter((c) => String(c.id) === String(selectedFilter));
	});

	const productCountByCategory = $derived.by(() => {
		const counts = new Map();
		for (const p of products) {
			const key = String(p.category_id ?? '');
			if (!key) continue;
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}
		return counts;
	});

	const minPriceByCategory = $derived.by(() => {
		const mins = new Map();
		for (const p of products) {
			const key = String(p.category_id ?? '');
			const price = Number(p.price ?? p.min_price ?? NaN);
			if (!key || Number.isNaN(price)) continue;
			const current = mins.get(key);
			if (current == null || price < current) mins.set(key, price);
		}
		return mins;
	});

	function formatINR(value) {
		if (value == null || Number.isNaN(Number(value))) return '';
		return `₹${Number(value).toLocaleString('en-IN')}`;
	}

	function selectChip(id) {
		selectedFilter = String(id);
		const params = new URLSearchParams(page.url.searchParams);
		if (selectedFilter === 'all') params.delete('filter');
		else params.set('filter', selectedFilter);
		const qs = params.toString();
		goto(qs ? `/categories?${qs}` : '/categories', {
			replaceState: true,
			keepFocus: true,
			noScroll: true
		});
	}

	function openCategoryCatalog(sub) {
		const params = new URLSearchParams();
		params.set('category', String(sub.id));
		goto(`/home?${params.toString()}`);
	}
</script>

<svelte:head>
	<title>Categories — The Order Loft</title>
</svelte:head>

<Header spacer={true} {categories} {cartCount} />

<main class="mx-auto max-w-[1440px] px-4 pt-6 pb-24 md:px-10 md:pb-14">
	<div class="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-black/10 pb-5">
		<div>
			<p class="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1C1E1B]/55">
				Treasure of Memories
			</p>
			<h1 class="mt-1 font-serif text-3xl tracking-tight text-[#1C1E1B] md:text-4xl">
				Catalog Showcase
			</h1>
		</div>
		<p class="text-xs font-medium text-[#1C1E1B]/60">
			{filteredSubCategories.length} sub-categories
		</p>
	</div>

	<!-- Filter Pills -->
	<div class="mb-7 flex flex-wrap items-center gap-2">
		<button
			type="button"
			onclick={() => selectChip('all')}
			class="cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition {selectedFilter ===
			'all'
				? 'bg-[#1C1E1B] text-[#F7F3EE]'
				: 'border border-black/12 bg-white text-[#1C1E1B]/75 hover:border-black/30 hover:text-[#1C1E1B]'}"
		>
			All
		</button>

		{#each mainCategories as main (main.id)}
			{@const active = selectedFilter === String(main.id)}
			<button
				type="button"
				onclick={() => selectChip(main.id)}
				class="cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition {active
					? 'bg-[#1C1E1B] font-semibold text-[#F7F3EE]'
					: 'border border-black/12 bg-white text-[#1C1E1B]/75 hover:border-black/30 hover:text-[#1C1E1B]'}"
			>
				{main.name}
			</button>
		{/each}

		{#each subCategories as sub (sub.id)}
			{@const parent = categoryMap.get(String(sub.parent_id))}
			{@const active = selectedFilter === String(sub.id)}
			<button
				type="button"
				onclick={() => selectChip(sub.id)}
				class="flex cursor-pointer flex-col items-center rounded-2xl px-3.5 py-1 text-center transition {active
					? 'bg-[#1C1E1B] text-[#F7F3EE]'
					: 'border border-black/12 bg-white text-[#1C1E1B]/80 hover:border-black/30'}"
			>
				<span class="text-[11px] font-semibold leading-tight">{sub.name}</span>
				{#if parent}
					<span class="text-[9px] leading-tight {active ? 'text-[#F7F3EE]/70' : 'text-[#1C1E1B]/50'}">
						{parent.name}
					</span>
				{/if}
			</button>
		{/each}
	</div>

	<!-- Editorial Sub-Category Cards -->
	{#if filteredSubCategories.length === 0}
		<div class="rounded-3xl border border-black/10 bg-white/70 p-10 text-center">
			<p class="text-sm font-medium text-[#1C1E1B]/70">No sub-categories found for this filter.</p>
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
			{#each filteredSubCategories as sub, i (sub.id)}
				{@const palette = PALETTES[i % PALETTES.length]}
				{@const parent = categoryMap.get(String(sub.parent_id))}
				{@const imageUrl = sub.image_url || sub.thumbnail_url || sub.banner_url || ''}
				{@const watermark = (sub.short_label || sub.name || '').toUpperCase()}
				{@const count = productCountByCategory.get(String(sub.id)) ?? sub.product_count ?? 0}
				{@const startingPrice = minPriceByCategory.get(String(sub.id)) ?? sub.starting_price}
				{@const rightMeta = startingPrice ? formatINR(startingPrice) : count > 0 ? `${count} items` : ''}

				<button
					type="button"
					onclick={() => openCategoryCatalog(sub)}
					class="group relative flex aspect-[1.12/1] w-full cursor-pointer flex-col justify-end overflow-hidden rounded-3xl border border-black/10 p-6 text-left transition duration-300 hover:-translate-y-0.5 hover:border-black/25 {palette.surface}"
				>
					{#if imageUrl}
						<img
							src={imageUrl}
							alt={sub.name}
							loading="lazy"
							class="absolute inset-0 h-full w-full object-cover opacity-85 transition duration-500 group-hover:scale-105"
						/>
					{/if}

					<div
						class="pointer-events-none absolute inset-0 bg-gradient-to-b {palette.overlay}"
						aria-hidden="true"
					></div>

					<span
						class="pointer-events-none relative z-10 my-auto block w-full truncate text-center font-sans text-4xl font-black tracking-[0.06em] uppercase select-none sm:text-5xl {palette.watermark}"
						aria-hidden="true"
					>
						{watermark}
					</span>

					<div class="relative z-10 flex items-end justify-between gap-3 pt-4">
						<div class="min-w-0">
							<p class="truncate text-sm font-semibold leading-snug {palette.text}">
								{sub.name}
							</p>
							<p class="truncate text-xs leading-snug {palette.muted}">
								{sub.subtitle || (parent ? `${parent.name} collection` : 'Sub-category')}
							</p>
						</div>

						{#if rightMeta}
							<span class="shrink-0 text-xs font-medium tabular-nums {palette.text}">
								{rightMeta}
							</span>
						{/if}
					</div>
				</button>
			{/each}
		</div>
	{/if}
</main>