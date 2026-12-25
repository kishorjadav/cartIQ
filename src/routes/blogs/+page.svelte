<script>
	import RangeCard from '$lib/components/RangeCard.svelte';
	import { region } from '$lib/region.js';
	import { goto } from '$app/navigation';

	const FALLBACK_IMAGE =
		'/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png';

	const PALETTES = [
		{
			bgLight: '#C5D8EA',
			bg: '#B5CBE0',
			bgDeep: '#A2BAD2',
			wordColor: 'rgba(63, 86, 108, 0.25)',
			wordHoverColor: 'rgba(63, 86, 108, 0.36)',
			theme: 'light'
		},
		{
			bgLight: '#E5BD42',
			bg: '#DCB134',
			bgDeep: '#CCA025',
			wordColor: 'rgba(92, 70, 14, 0.24)',
			wordHoverColor: 'rgba(92, 70, 14, 0.35)',
			theme: 'light'
		},
		{
			bgLight: '#ECC094',
			bg: '#E4B486',
			bgDeep: '#D5A272',
			wordColor: 'rgba(95, 62, 34, 0.25)',
			wordHoverColor: 'rgba(95, 62, 34, 0.36)',
			theme: 'light'
		},
		{
			bgLight: '#B6C9AE',
			bg: '#A6BC9D',
			bgDeep: '#93AA8A',
			wordColor: 'rgba(54, 71, 49, 0.26)',
			wordHoverColor: 'rgba(54, 71, 49, 0.37)',
			theme: 'light'
		},
		{
			bgLight: '#4A2C43',
			bg: '#361E31',
			bgDeep: '#241220',
			wordColor: 'rgba(255, 244, 250, 0.17)',
			wordHoverColor: 'rgba(255, 244, 250, 0.27)',
			theme: 'dark'
		},
		{
			bgLight: '#F0BAC8',
			bg: '#E8ACBC',
			bgDeep: '#D998AA',
			wordColor: 'rgba(104, 58, 73, 0.24)',
			wordHoverColor: 'rgba(104, 58, 73, 0.35)',
			theme: 'light'
		},
		{
			bgLight: '#EED8B4',
			bg: '#E3C89E',
			bgDeep: '#D1B182',
			wordColor: 'rgba(92, 68, 36, 0.24)',
			wordHoverColor: 'rgba(92, 68, 36, 0.35)',
			theme: 'light'
		},
		{
			bgLight: '#445349',
			bg: '#344138',
			bgDeep: '#232C26',
			wordColor: 'rgba(244, 248, 245, 0.17)',
			wordHoverColor: 'rgba(244, 248, 245, 0.27)',
			theme: 'dark'
		}
	];

	const SUB_CHIP_LIMIT = 6;

	let { data } = $props();

	let gridTopEl = $state(null);
	let scrollY = $state(0);
	let searchQuery = $state(data?.filters?.q ?? '');
	let subCategoryQuery = $state('');
	let showAllSubCategories = $state(false);
	let activeCategorySlug = $state(data?.filters?.sub || data?.filters?.main || '');
	let sortBy = $state(data?.filters?.sort || 'featured');
	let currentPage = $state(1);
	let pageSize = $state(10);
	let bag = $state([]);
	let toast = $state('');
	let toastTimer;

	const activeRegion = $derived($region === 'US' ? 'US' : data?.region === 'US' ? 'US' : 'IN');
	const categories = $derived(Array.isArray(data?.categories) ? data.categories : []);
	const rawProducts = $derived(Array.isArray(data?.products) ? data.products : []);

	const catById = $derived(new Map(categories.map((c) => [Number(c.id), c])));
	const topCategories = $derived(categories.filter((c) => c.parent_id == null));

	function getChildren(parentId) {
		const key = parentId == null ? null : Number(parentId);
		return categories.filter((c) => (c.parent_id == null ? null : Number(c.parent_id)) === key);
	}

	const activeCategory = $derived.by(() => {
		if (!activeCategorySlug) return null;
		const lower = activeCategorySlug.toLowerCase();
		return (
			categories.find(
				(c) => String(c.slug || '').toLowerCase() === lower || String(c.id) === activeCategorySlug
			) || null
		);
	});

	const browseParent = $derived.by(() => {
		if (!activeCategory) return null;
		const ownChildren = getChildren(activeCategory.id);
		if (ownChildren.length > 0) return activeCategory;
		if (activeCategory.parent_id != null) return catById.get(Number(activeCategory.parent_id)) || null;
		return null;
	});

	const breadcrumbTrail = $derived.by(() => {
		if (!browseParent) return [];
		const trail = [];
		let curr = browseParent;
		const seen = new Set();
		while (curr && !seen.has(Number(curr.id))) {
			seen.add(Number(curr.id));
			trail.unshift(curr);
			curr = curr.parent_id == null ? null : catById.get(Number(curr.parent_id)) || null;
		}
		return trail;
	});

	const allSubCategories = $derived(browseParent ? getChildren(browseParent.id) : []);

	const filteredSubCategories = $derived.by(() => {
		const q = subCategoryQuery.trim().toLowerCase();
		if (!q) return allSubCategories;
		return allSubCategories.filter((c) => String(c.name || '').toLowerCase().includes(q));
	});

	const visibleSubCategories = $derived.by(() => {
		if (showAllSubCategories || subCategoryQuery.trim()) return filteredSubCategories;
		return filteredSubCategories.slice(0, SUB_CHIP_LIMIT);
	});

	const hiddenSubCategoryCount = $derived(
		Math.max(0, filteredSubCategories.length - visibleSubCategories.length)
	);

	function getDescendantCategoryIds(catList, rootId) {
		const rootNum = Number(rootId);
		if (!Number.isFinite(rootNum)) return new Set();

		const byParent = new Map();
		for (const cat of catList) {
			const parentKey = cat.parent_id == null ? null : Number(cat.parent_id);
			if (!byParent.has(parentKey)) byParent.set(parentKey, []);
			byParent.get(parentKey).push(Number(cat.id));
		}

		const ids = new Set([rootNum]);
		const queue = [rootNum];
		while (queue.length > 0) {
			const current = queue.shift();
			for (const childId of byParent.get(current) ?? []) {
				if (!ids.has(childId)) {
					ids.add(childId);
					queue.push(childId);
				}
			}
		}
		return ids;
	}

	const activeCategoryIds = $derived(
		activeCategory ? getDescendantCategoryIds(categories, activeCategory.id) : null
	);

	function selectCategory(slug) {
		activeCategorySlug = slug;
		subCategoryQuery = '';
		showAllSubCategories = false;
		currentPage = 1;
	}

	function goBackCategory() {
		if (!browseParent || browseParent.parent_id == null) {
			selectCategory('');
			return;
		}
		const grandParent = catById.get(Number(browseParent.parent_id));
		selectCategory(grandParent?.slug || '');
	}

	function getOfferForRegion(row, code) {
		const offers = row?.offers && typeof row.offers === 'object' ? row.offers : {};
		if (code === 'US') {
			return (
				offers.US ??
				(row?.price_us != null
					? { price: row.price_us, currency: 'USD', amazon_url: row.amazon_url_us }
					: null)
			);
		}
		return (
			offers.IN ??
			(row?.price_in != null
				? { price: row.price_in, currency: 'INR', amazon_url: row.amazon_url_in }
				: null)
		);
	}

	function formatPrice(offer, code) {
		const num =
			offer?.price != null && Number.isFinite(Number(offer.price)) ? Number(offer.price) : null;
		if (num == null) return code === 'US' ? 'Check US' : 'Check IN';
		const symbol = offer?.currency === 'USD' || code === 'US' ? '$' : '₹';
		return `${symbol}${num.toLocaleString(code === 'US' ? 'en-US' : 'en-IN', {
			minimumFractionDigits: num % 1 === 0 ? 0 : 2,
			maximumFractionDigits: 2
		})}`;
	}

	function extractWord(title) {
		const clean =
			String(title || 'ITEM')
				.replace(/[^a-zA-Z0-9\s]/g, ' ')
				.trim()
				.split(/\s+/)[0] || 'ITEM';
		return clean.toUpperCase();
	}

	const mappedProducts = $derived.by(() =>
		rawProducts.map((row, idx) => {
			const palette = PALETTES[idx % PALETTES.length];
			const offer = getOfferForRegion(row, activeRegion);
			const numericPrice =
				offer?.price != null && Number.isFinite(Number(offer.price))
					? Number(offer.price)
					: null;
			const availStr = String(row.availability ?? '').toLowerCase();
			const inStock = !availStr.includes('out') && !availStr.includes('unavailable');

			const actives = Array.isArray(row.actives) ? row.actives : [];
			const subtitleParts = [row.brand, row.category_name, actives[0]].filter(Boolean);

			return {
				...row,
				word: extractWord(row.title),
				title: row.title || 'Untitled Product',
				subtitle: subtitleParts.join(' · ') || 'Botanical formula',
				price: formatPrice(offer, activeRegion),
				priceValue: numericPrice,
				offerUrl: offer?.amazon_url || row.amazon_url_in || row.amazon_url_us || null,
				inStock,
				theme: palette.theme,
				bgLight: palette.bgLight,
				bg: palette.bg,
				bgDeep: palette.bgDeep,
				wordColor: palette.wordColor,
				wordHoverColor: palette.wordHoverColor,
				image: row.image_url || row.images?.[0] || FALLBACK_IMAGE,
				fallbackImage: FALLBACK_IMAGE,
				hoverAssets: []
			};
		})
	);

	const filteredProducts = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		const activeSlugLower = activeCategorySlug.toLowerCase();

		const list = mappedProducts.filter((item) => {
			if (activeCategorySlug) {
				const matchesId =
					activeCategoryIds != null &&
					(activeCategoryIds.has(Number(item.category_id)) ||
						activeCategoryIds.has(Number(item.parent_category_id)));
				const matchesSlug =
					String(item.category_slug || '').toLowerCase() === activeSlugLower ||
					String(item.parent_category_slug || '').toLowerCase() === activeSlugLower;
				if (!matchesId && !matchesSlug) return false;
			}

			if (q) {
				const haystack = [
					item.title,
					item.brand,
					item.summary,
					item.category_name,
					item.parent_category_name,
					...(item.actives || []),
					...(item.concerns || []),
					...(item.skin_types || [])
				]
					.filter(Boolean)
					.join(' ')
					.toLowerCase();
				if (!haystack.includes(q)) return false;
			}

			return true;
		});

		const sorted = [...list];
		if (sortBy === 'alpha-asc') {
			sorted.sort((a, b) => a.title.localeCompare(b.title));
		} else if (sortBy === 'alpha-desc') {
			sorted.sort((a, b) => b.title.localeCompare(a.title));
		} else if (sortBy === 'price-asc') {
			sorted.sort(
				(a, b) =>
					(a.priceValue ?? Number.POSITIVE_INFINITY) -
					(b.priceValue ?? Number.POSITIVE_INFINITY)
			);
		} else if (sortBy === 'price-desc') {
			sorted.sort(
				(a, b) =>
					(b.priceValue ?? Number.NEGATIVE_INFINITY) -
					(a.priceValue ?? Number.NEGATIVE_INFINITY)
			);
		}

		return sorted;
	});

	const totalPages = $derived(Math.max(1, Math.ceil(filteredProducts.length / pageSize)));
	const safePage = $derived(Math.min(currentPage, totalPages));
	const pageStart = $derived((safePage - 1) * pageSize);
	const paginatedProducts = $derived(filteredProducts.slice(pageStart, pageStart + pageSize));

	const pageNumbers = $derived.by(() => {
		const pages = [];
		for (let p = 1; p <= totalPages; p += 1) pages.push(p);
		return pages;
	});

	const clampedScroll = $derived(Math.min(Math.max(scrollY, 0), 320));
	const bgWordY = $derived(clampedScroll * 0.05);
	const oatY = $derived(clampedScroll * -0.1);
	const oatRotate = $derived(clampedScroll * 0.02);

	function pushToast(msg) {
		toast = msg;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => {
			toast = '';
		}, 2400);
	}

	function handleSelect(item) {
		if (item.offerUrl) {
			window.open(item.offerUrl, '_blank', 'noopener,noreferrer');
		} else {
			pushToast(`${item.title} · ${item.price}`);
		}
	}

	function handleQuickAdd(item) {
		bag = [...bag, item];
		pushToast(`Saved ${item.title} · Bag: ${bag.length}`);
	}

	function goToPage(pageNum) {
		currentPage = Math.min(Math.max(pageNum, 1), totalPages);
		gridTopEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	function resetFilters() {
		searchQuery = '';
		subCategoryQuery = '';
		showAllSubCategories = false;
		activeCategorySlug = '';
		sortBy = 'featured';
		currentPage = 1;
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
		goto(`/blogs/${getProductSlug(item)}`);
	}
</script>

<svelte:window bind:scrollY />

<div class="min-h-screen w-full bg-[#F7F3EE] text-[#1C1E1B] mt-2.5 sm:mt-0">
	{#if toast}
		<div class="fixed bottom-5 right-5 z-50 rounded-full bg-[#1C1E1B] px-4 py-2 text-xs text-white shadow-lg">
			{toast}
		</div>
	{/if}

	<!-- Clearance for fixed header -->
	<div class="h-24" aria-hidden="true"></div>

	<!-- Full-Width Parallax Collection Banner -->
	<section class="collection-banner">
		<div
			class="collection-banner__watermark"
			style="transform: translate3d(0, {bgWordY}px, 0);"
			aria-hidden="true"
		>
			PRODUCTS
		</div>

		<div class="collection-banner__content">
			<div class="collection-banner__eyebrow">
				<span class="collection-banner__rule"></span>
				<span>
					{filteredProducts.length} {filteredProducts.length === 1 ? 'Product' : 'Products'} · {activeRegion}
				</span>
			</div>
			<h1 class="collection-banner__title">Products</h1>
		</div>

		<div
			class="collection-banner__oat"
			style="transform: translate3d(0, {oatY}px, 0) rotate({oatRotate}deg);"
			aria-hidden="true"
		>
			<svg viewBox="0 0 180 140" class="h-full w-full drop-shadow-[0_16px_20px_rgba(35,50,65,0.22)]">
				<g transform="rotate(-18 90 70)">
					<ellipse cx="58" cy="64" rx="28" ry="15" fill="#E3C79B" />
					<path d="M34 64 Q58 58 82 64" stroke="#B6905D" stroke-width="2" fill="none" />
					<ellipse cx="96" cy="48" rx="30" ry="16" transform="rotate(24 96 48)" fill="#EED7B2" />
					<path d="M72 42 Q96 50 120 54" stroke="#C09A67" stroke-width="2" fill="none" />
					<ellipse cx="116" cy="84" rx="28" ry="15" transform="rotate(-14 116 84)" fill="#D8B684" />
					<path d="M92 86 Q116 80 140 82" stroke="#A67E4A" stroke-width="2" fill="none" />
					<ellipse cx="74" cy="96" rx="26" ry="14" transform="rotate(14 74 96)" fill="#C9A26F" />
					<path d="M52 94 Q74 98 96 100" stroke="#9B723F" stroke-width="1.8" fill="none" />
				</g>
			</svg>
		</div>
	</section>

	<!-- Categories, Sub-Category Drilldown, Search, Sort, Grid & Pagination -->
	<section
		bind:this={gridTopEl}
		class="mx-auto max-w-[1380px] scroll-mt-28 px-5 pb-20 pt-8 md:px-10 md:pt-9"
	>
		<!-- Top Controls Row -->
		<div class="my-8 flex w-full flex-wrap items-center justify-between gap-3.5">
			<div class="m-0 flex flex-wrap items-center justify-start gap-2">
				{#if topCategories.length > 0}
					<button
						type="button"
						onclick={() => selectCategory('')}
						class="inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-full border px-3.5 text-[11px] font-medium transition {activeCategorySlug === ''
							? 'border-[#1C1E1B] bg-[#1C1E1B] text-white'
							: 'border-black/15 bg-white/85 text-[#1C1E1B] hover:bg-white'}"
					>
						All
					</button>
					{#each topCategories as cat (cat.id)}
						{@const isInActiveBranch =
							breadcrumbTrail.some((b) => Number(b.id) === Number(cat.id)) ||
							activeCategorySlug.toLowerCase() === String(cat.slug || '').toLowerCase()}
						<button
							type="button"
							onclick={() =>
								selectCategory(isInActiveBranch && activeCategory?.id === cat.id ? '' : cat.slug)}
							class="inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-full border px-3.5 text-[11px] font-medium transition {isInActiveBranch
								? 'border-[#1C1E1B] bg-[#1C1E1B] text-white'
								: 'border-black/15 bg-white/85 text-[#1C1E1B] hover:bg-white'}"
						>
							{cat.name}
						</button>
					{/each}
				{/if}

				{#if searchQuery.trim() || activeCategorySlug || sortBy !== 'featured'}
					<button
						type="button"
						onclick={resetFilters}
						class="inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-full border border-dashed border-black/25 bg-transparent px-3.5 text-[11px] font-medium text-[#1C1E1B]/70 transition hover:bg-white hover:text-[#1C1E1B]"
					>
						Reset
					</button>
				{/if}
			</div>

			<div class="m-0 flex flex-wrap items-center justify-end gap-2.5">
				<div class="relative inline-flex items-center">
					<input
						type="search"
						bind:value={searchQuery}
						oninput={() => (currentPage = 1)}
						placeholder="Filter by name, brand, active..."
						class="h-8 w-36 rounded-full border border-black/15 bg-white/90 pl-3.5 pr-[30px] text-[11px] text-[#1C1E1B] placeholder-[#1C1E1B]/45 outline-none focus:border-black/35 focus:bg-white"
					/>
					{#if searchQuery}
						<button
							type="button"
							onclick={() => {
								searchQuery = '';
								currentPage = 1;
							}}
							aria-label="Clear search"
							class="absolute right-2.5 cursor-pointer text-[10px] opacity-55 hover:opacity-100"
						>
							✕
						</button>
					{/if}
				</div>

				<div class="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-black/15 bg-white/90 px-3 text-[11px]">
					<label for="page-size-select" class="text-[#1C1E1B]/55">Show</label>
					<select
						id="page-size-select"
						bind:value={pageSize}
						onchange={() => (currentPage = 1)}
						class="cursor-pointer bg-transparent font-medium text-[#1C1E1B] outline-none"
					>
						<option value={5}>5</option>
						<option value={10}>10</option>
						<option value={15}>15</option>
						<option value={25}>25</option>
					</select>
				</div>

				<div class="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-black/15 bg-white/90 px-3 text-[11px]">
					<label for="sort-by-select" class="text-[#1C1E1B]/55">Sort</label>
					<select
						id="sort-by-select"
						bind:value={sortBy}
						onchange={() => (currentPage = 1)}
						class="cursor-pointer bg-transparent font-medium text-[#1C1E1B] outline-none"
					>
						<option value="featured">Featured</option>
						<option value="alpha-asc">Alphabetically, A-Z</option>
						<option value="alpha-desc">Alphabetically, Z-A</option>
						<option value="price-asc">Price, low to high</option>
						<option value="price-desc">Price, high to low</option> 
					</select>
				</div>
			</div>
		</div>

		<!-- Drill-down Sub-Category Tray -->
		{#if browseParent && allSubCategories.length > 0}
			<div class="mb-8 rounded-2xl border border-black/10 bg-white-200 px-5 py-4  backdrop-blur-sm">
				<div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div class="flex flex-wrap items-center gap-2.5 text-[11px]">
						<button
							type="button"
							onclick={goBackCategory}
							class="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black/15 bg-white px-3.5 py-1 font-medium text-[#1C1E1B] transition hover:bg-black/5"
						>
							<span>←</span>
							<span>Back</span>
						</button>

						<div class="flex flex-wrap items-center gap-1.5 text-[#1C1E1B]/60">
							{#each breadcrumbTrail as crumb, idx (crumb.id)}
								{#if idx > 0}
									<span class="opacity-40">/</span>
								{/if}
								<button
									type="button"
									onclick={() => selectCategory(crumb.slug)}
									class="cursor-pointer transition hover:text-[#1C1E1B] {idx === breadcrumbTrail.length - 1
										? 'font-semibold text-[#1C1E1B]'
										: ''}"
								>
									{crumb.name}
								</button>
							{/each}
						</div>
					</div>

					<div class="relative flex items-center">
						<input
							type="search"
							bind:value={subCategoryQuery}
							placeholder="Filter sub-categories..."
							class="w-full rounded-full border border-black/12 bg-white px-3.5 py-1.5 text-[11px] text-[#1C1E1B] placeholder-black/40 outline-none transition focus:border-black/30 sm:w-56"
						/>
					</div>
				</div>

				<div class="flex flex-wrap items-center gap-2">
					<button
						type="button"
						onclick={() => selectCategory(browseParent.slug)}
						class="inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-full border px-3.5 text-[11px] font-medium transition {activeCategory?.id === browseParent.id
							? 'border-[#1C1E1B] bg-[#1C1E1B] text-white'
							: 'border-black/15 bg-white/85 text-[#1C1E1B] hover:bg-white'}"
					>
						All {browseParent.name.toLowerCase()}
					</button>

					{#each visibleSubCategories as sub (sub.id)}
						{@const isSelected = activeCategory?.id === sub.id}
						{@const hasMoreChildren = getChildren(sub.id).length > 0}
						<button
							type="button"
							onclick={() => selectCategory(sub.slug)}
							class="inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-full border px-3.5 text-[11px] font-medium transition {isSelected
								? 'border-[#1C1E1B] bg-[#1C1E1B] text-white'
								: 'border-black/15 bg-white/85 text-[#1C1E1B] hover:bg-white'}"
						>
							{sub.name}{hasMoreChildren ? ' ›' : ''}
						</button>
					{/each}

					{#if hiddenSubCategoryCount > 0}
						<button
							type="button"
							onclick={() => (showAllSubCategories = true)}
							class="inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-full border border-dashed border-black/25 bg-transparent px-3.5 text-[11px] font-medium text-[#1C1E1B]/70 transition hover:bg-white hover:text-[#1C1E1B]"
						>
							+{hiddenSubCategoryCount} more
						</button>
					{:else if showAllSubCategories && filteredSubCategories.length > SUB_CHIP_LIMIT && !subCategoryQuery.trim()}
						<button
							type="button"
							onclick={() => (showAllSubCategories = false)}
							class="inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-full border border-dashed border-black/25 bg-transparent px-3.5 text-[11px] font-medium text-[#1C1E1B]/70 transition hover:bg-white hover:text-[#1C1E1B]"
						>
							Show less
						</button>
					{/if}
				</div>
			</div>
		{:else}
			<div class="mb-7"></div>
		{/if}

		<!-- Responsive 5-Column Product Grid -->
		{#if data?.connected === false}
			<div class="rounded-3xl border border-black/10 bg-white/60 px-6 py-14 text-center">
				<p class="text-sm font-medium">Database connection unavailable.</p>
				<p class="mt-1 text-xs opacity-65">Check `getSql()` and database environment configuration.</p>
			</div>
		{:else if paginatedProducts.length > 0}
			{#key `${safePage}-${pageSize}-${sortBy}-${activeCategorySlug}-${searchQuery}-${activeRegion}`}
				<div class="product-grid grid grid-cols-2 gap-5 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-5 md:gap-6">
					{#each paginatedProducts as item, i (item.id)}
						<div class="collection-item w-full min-w-0" style="--stagger: {i * 45}ms;">
							<RangeCard {item}  onQuickAdd={handleQuickAdd} onSelect={handleSelectProduct}/>
						</div>
					{/each}
				</div>
			{/key}

			<!-- Pagination Bar -->
			<nav
				aria-label="Pagination"
				class="mt-12 flex flex-col items-center justify-between gap-4 border-t border-black/10 pt-6 sm:flex-row"
			>
				<p class="text-[11px] tabular-nums text-[#1C1E1B]/60">
					Showing {pageStart + 1}–{Math.min(pageStart + pageSize, filteredProducts.length)} of {filteredProducts.length}
				</p>

				<div class="flex items-center gap-1.5">
					<button
						type="button"
						disabled={safePage <= 1}
						onclick={() => goToPage(safePage - 1)}
						class="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-black/12 bg-white/75 px-3.5 text-[11px] font-medium text-[#1C1E1B] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-35"
					>
						<span>←</span>
						<span>Previous</span>
					</button>

					{#each pageNumbers as pageNum (pageNum)}
						<button
							type="button"
							onclick={() => goToPage(pageNum)}
							aria-current={pageNum === safePage ? 'page' : undefined}
							class="h-9 w-9 cursor-pointer rounded-full text-[11px] font-medium tabular-nums transition {pageNum === safePage
								? 'bg-[#1C1E1B] text-white shadow-sm'
								: 'border border-black/12 bg-white/75 text-[#1C1E1B] hover:bg-white'}"
						>
							{pageNum}
						</button>
					{/each}

					<button
						type="button"
						disabled={safePage >= totalPages}
						onclick={() => goToPage(safePage + 1)}
						class="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-black/12 bg-white/75 px-3.5 text-[11px] font-medium text-[#1C1E1B] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-35"
					>
						<span>Next</span>
						<span>→</span>
					</button>
				</div>
			</nav>
		{:else}
			<div class="rounded-3xl border border-black/10 bg-white/50 px-6 py-16 text-center">
				<p class="text-sm font-medium">No products match your current filters.</p>
				<button
					type="button"
					onclick={resetFilters}
					class="mt-4 cursor-pointer rounded-full bg-[#1C1E1B] px-5 py-2 text-xs font-medium text-white transition hover:opacity-90"
				>
					Clear filters
				</button>
			</div>
		{/if}
	</section>
</div>

<style>
	.collection-banner {
		position: relative;
		display: flex;
		align-items: center;
		width: 100%;
		max-width: none;
		height: clamp(230px, 24vw, 310px);
		margin: 0;
		overflow: hidden;
		background: linear-gradient(125deg, #d3e2ef 0%, #bfd3e5 55%, #aec6dc 100%);
	}

	.collection-banner__watermark {
		position: absolute;
		inset: 0 -8% 0 -8%;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		pointer-events: none;
		user-select: none;
		white-space: nowrap;
		font-weight: 900;
		text-transform: uppercase;
		line-height: 0.9;
		letter-spacing: -0.04em;
		color: rgba(255, 255, 255, 0.45);
		font-size: clamp(5.5rem, 16vw, 13.5rem);
		will-change: transform;
	}

	.collection-banner__content {
		position: relative;
		z-index: 2;
		padding: 0 24px;
	}

	@media (min-width: 768px) {
		.collection-banner__content {
			padding: 0 48px;
		}
	}

	.collection-banner__eyebrow {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 6px;
		font-size: 9px;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.22em;
		color: rgba(28, 30, 27, 0.65);
	}

	.collection-banner__rule {
		display: inline-block;
		width: 16px;
		height: 1px;
		background: rgba(28, 30, 27, 0.45);
	}

	.collection-banner__title {
		margin: 0;
		font-size: clamp(3rem, 6vw, 5.25rem);
		font-weight: 600;
		line-height: 0.96;
		letter-spacing: -0.04em;
		color: #1c1e1b;
	}

	.collection-banner__oat {
		position: absolute;
		right: 12%;
		top: 12%;
		z-index: 3;
		width: clamp(96px, 12vw, 164px);
		pointer-events: none;
		will-change: transform;
	}

	@media (min-width: 1024px) {
	.product-grid {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
}

@media (min-width: 1280px) {
	.product-grid {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
}

@media (min-width: 1536px) {
	.product-grid {
		grid-template-columns: repeat(5, minmax(0, 1fr));
	}
}

	.collection-item {
		opacity: 0;
		transform: translate3d(0, 14px, 0);
		animation: cardReveal 560ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
		animation-delay: var(--stagger, 0ms);
	}

	@keyframes cardReveal {
		to {
			opacity: 1;
			transform: translate3d(0, 0, 0);
		}
	}
</style>