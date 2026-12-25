<script>
	import { goto } from '$app/navigation';
	import { region } from '$lib/region.js';
	import EditorialCard from '$lib/components/EditorialCard.svelte';

	const FALLBACK_IMAGE =
		'/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png';

	const BATCH_SIZE = 10;
	const SUB_CHIP_LIMIT = 6;

	const SORT_OPTIONS = [
		{ value: 'featured', label: 'Featured' },
		{ value: 'alpha-asc', label: 'Alphabetically, A–Z' },
		{ value: 'alpha-desc', label: 'Alphabetically, Z–A' },
		{ value: 'price-asc', label: 'Price: Low to high' },
		{ value: 'price-desc', label: 'Price: High to low' }
	];

	let { data } = $props();

	let sentinelEl = $state(null);
	let scrollY = $state(0);
	let isLoadingBatch = false;

	let searchQuery = $state(data?.filters?.q ?? '');
	let subCategoryQuery = $state('');
	let showAllSubCategories = $state(false);
	let activeCategorySlug = $state(data?.filters?.sub || data?.filters?.main || '');
	let sortBy = $state(data?.filters?.sort || 'featured');
	let loadedCount = $state(BATCH_SIZE);
	let mobileSheetOpen = $state(false);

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
		return activeCategory.parent_id != null
			? catById.get(Number(activeCategory.parent_id)) || null
			: null;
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

	const activeFilterCount = $derived(
		(activeCategorySlug ? 1 : 0) + (searchQuery.trim() ? 1 : 0) + (sortBy !== 'featured' ? 1 : 0)
	);

	const activeSortLabel = $derived(
		SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? 'Featured'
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

	const mappedProducts = $derived.by(() =>
		rawProducts.map((row) => {
			const offer = getOfferForRegion(row, activeRegion);
			const numericPrice =
				offer?.price != null && Number.isFinite(Number(offer.price))
					? Number(offer.price)
					: null;
			const actives = Array.isArray(row.actives) ? row.actives : [];
			const subtitleParts = [row.brand, row.category_name, actives[0]].filter(Boolean);

			return {
				...row,
				title: row.title || 'Untitled Product',
				subtitle: subtitleParts.join(' · ') || 'Botanical formula',
				price: formatPrice(offer, activeRegion),
				priceValue: numericPrice,
				image: row.image_url || row.images?.[0] || FALLBACK_IMAGE,
				fallbackImage: FALLBACK_IMAGE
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
		if (sortBy === 'alpha-asc') sorted.sort((a, b) => a.title.localeCompare(b.title));
		else if (sortBy === 'alpha-desc') sorted.sort((a, b) => b.title.localeCompare(a.title));
		else if (sortBy === 'price-asc') {
			sorted.sort(
				(a, b) =>
					(a.priceValue ?? Number.POSITIVE_INFINITY) - (b.priceValue ?? Number.POSITIVE_INFINITY)
			);
		} else if (sortBy === 'price-desc') {
			sorted.sort(
				(a, b) =>
					(b.priceValue ?? Number.NEGATIVE_INFINITY) - (a.priceValue ?? Number.NEGATIVE_INFINITY)
			);
		}

		return sorted;
	});

	const visibleProducts = $derived(filteredProducts.slice(0, loadedCount));
	const hasMore = $derived(loadedCount < filteredProducts.length);

	function resetBatch() {
		isLoadingBatch = false;
		loadedCount = BATCH_SIZE;
	}

	function loadNextBatch() {
		if (!hasMore || isLoadingBatch) return;
		isLoadingBatch = true;
		loadedCount = Math.min(filteredProducts.length, loadedCount + BATCH_SIZE);
		queueMicrotask(() => {
			isLoadingBatch = false;
		});
	}

	function selectCategory(slug) {
		activeCategorySlug = slug;
		subCategoryQuery = '';
		showAllSubCategories = false;
		resetBatch();
	}

	function goBackCategory() {
		if (!browseParent || browseParent.parent_id == null) {
			selectCategory('');
			return;
		}
		const grandParent = catById.get(Number(browseParent.parent_id));
		selectCategory(grandParent?.slug || '');
	}

	function resetFilters() {
		searchQuery = '';
		subCategoryQuery = '';
		showAllSubCategories = false;
		activeCategorySlug = '';
		sortBy = 'featured';
		resetBatch();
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

	$effect(() => {
		const target = sentinelEl;
		if (!target || !hasMore || typeof IntersectionObserver === 'undefined') return;

		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					loadNextBatch();
				}
			},
			{ rootMargin: '0px 0px 280px 0px', threshold: 0.01 }
		);

		observer.observe(target);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (!mobileSheetOpen || typeof window === 'undefined') return;
		const onKeyDown = (e) => {
			if (e.key === 'Escape') mobileSheetOpen = false;
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	const clampedScroll = $derived(Math.min(Math.max(scrollY, 0), 320));
	const bgWordY = $derived(clampedScroll * 0.05);
	const oatY = $derived(clampedScroll * -0.1);
	const oatRotate = $derived(clampedScroll * 0.02);
</script>

<svelte:window bind:scrollY />

<div class="mt-2.5 min-h-screen w-full bg-[#F7F3EE] text-[#1C1E1B] sm:mt-0">
	<div class="h-24" aria-hidden="true"></div>

	<!-- Parallax Banner -->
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
				<span>{filteredProducts.length} Products · {activeRegion}</span>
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

	<!-- Toolbar, Sub-Categories & Grid -->
	<section class="mx-auto max-w-[1380px] scroll-mt-28 px-4 pb-20 pt-6 md:px-10 md:pt-9">
		<!-- Mobile Controls: Horizontal Department Rail + Search & Sheet Trigger -->
		<div class="mb-6 space-y-3 md:hidden">
			{#if topCategories.length > 0}
				<div class="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1">
					<button
						type="button"
						onclick={() => selectCategory('')}
						class="inline-flex h-9 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full border px-4 text-xs font-medium transition {activeCategorySlug === ''
							? 'border-[#1C1E1B] bg-[#1C1E1B] text-white'
							: 'border-black/15 bg-white/90 text-[#1C1E1B]'}"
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
							class="inline-flex h-9 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full border px-4 text-xs font-medium transition {isInActiveBranch
								? 'border-[#1C1E1B] bg-[#1C1E1B] text-white'
								: 'border-black/15 bg-white/90 text-[#1C1E1B]'}"
						>
							{cat.name}
						</button>
					{/each}
				</div>
			{/if}

			<div class="flex items-center gap-2">
				<div class="relative min-w-0 flex-1">
					<input
						type="search"
						bind:value={searchQuery}
						oninput={resetBatch}
						aria-label="Filter products by name, brand, or active"
						placeholder="Search products, brands..."
						class="h-10 w-full rounded-full border border-black/15 bg-white/95 pl-4 pr-9 text-xs text-[#1C1E1B] placeholder-[#1C1E1B]/45 outline-none focus:border-black/35"
					/>
					{#if searchQuery}
						<button
							type="button"
							onclick={() => {
								searchQuery = '';
								resetBatch();
							}}
							aria-label="Clear search"
							class="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-xs text-[#1C1E1B]/60"
						>
							✕
						</button>
					{/if}
				</div>

				<button
					type="button"
					onclick={() => (mobileSheetOpen = true)}
					class="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[#1C1E1B] bg-[#1C1E1B] px-4 text-xs font-medium text-white"
				>
					<span>Filters</span>
					{#if activeFilterCount > 0}
						<span class="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#1C1E1B]">
							{activeFilterCount}
						</span>
					{/if}
				</button>
			</div>

			{#if activeCategory || sortBy !== 'featured'}
				<div class="flex items-center justify-between gap-2 text-[11px] text-[#1C1E1B]/70">
					<div class="flex min-w-0 items-center gap-1.5 overflow-x-auto whitespace-nowrap">
						{#if activeCategory}
							<button
								type="button"
								onclick={() => (mobileSheetOpen = true)}
								class="rounded-full bg-black/5 px-2.5 py-1 font-medium text-[#1C1E1B]"
							>
								{activeCategory.name}
							</button>
						{/if}
						{#if sortBy !== 'featured'}
							<button
								type="button"
								onclick={() => (mobileSheetOpen = true)}
								class="rounded-full bg-black/5 px-2.5 py-1 text-[#1C1E1B]/80"
							>
								{activeSortLabel}
							</button>
						{/if}
					</div>
					<button
						type="button"
						onclick={resetFilters}
						class="shrink-0 cursor-pointer font-medium underline underline-offset-4"
					>
						Reset
					</button>
				</div>
			{/if}
		</div>

		<!-- Desktop Toolbar -->
		<div class="my-8 hidden w-full flex-wrap items-center justify-between gap-3.5 md:flex">
			<div class="flex flex-wrap items-center gap-2">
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

			<div class="flex flex-wrap items-center justify-end gap-2.5">
				<div class="relative inline-flex items-center">
					<input
						type="search"
						bind:value={searchQuery}
						oninput={resetBatch}
						aria-label="Filter products by name, brand, or active"
						placeholder="Filter by name, brand, active..."
						class="h-8 w-48 rounded-full border border-black/15 bg-white/90 pl-3.5 pr-[30px] text-[11px] text-[#1C1E1B] placeholder-[#1C1E1B]/45 outline-none focus:border-black/35 focus:bg-white"
					/>
					{#if searchQuery}
						<button
							type="button"
							onclick={() => {
								searchQuery = '';
								resetBatch();
							}}
							aria-label="Clear search"
							class="absolute right-2.5 cursor-pointer text-[10px] opacity-55 hover:opacity-100"
						>
							✕
						</button>
					{/if}
				</div>

				<div class="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-black/15 bg-white/90 px-3 text-[11px]">
					<label for="sort-by-select" class="text-[#1C1E1B]/55">Sort</label>
					<select
						id="sort-by-select"
						bind:value={sortBy}
						onchange={resetBatch}
						class="cursor-pointer bg-transparent font-medium text-[#1C1E1B] outline-none"
					>
						{#each SORT_OPTIONS as opt}
							<option value={opt.value}>{opt.label}</option>
						{/each}
					</select>
				</div>
			</div>
		</div>

		<!-- Desktop Sub-Category Panel -->
		{#if browseParent && allSubCategories.length > 0}
			<div class="mb-8 hidden rounded-2xl border border-black/10 bg-white/75 px-5 py-4 backdrop-blur-sm md:block">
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
								{#if idx > 0}<span class="opacity-40">/</span>{/if}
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

					<input
						type="search"
						bind:value={subCategoryQuery}
						aria-label="Filter sub-categories"
						placeholder="Filter sub-categories..."
						class="w-full rounded-full border border-black/12 bg-white px-3.5 py-1.5 text-[11px] text-[#1C1E1B] placeholder-black/40 outline-none transition focus:border-black/30 sm:w-56"
					/>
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
			<div class="mb-7 hidden md:block"></div>
		{/if}

		{#if data?.connected === false}
			<div class="rounded-3xl border border-black/10 bg-white/60 px-6 py-14 text-center">
				<p class="text-sm font-medium">Database connection unavailable.</p>
				<p class="mt-1 text-xs opacity-65">Check `getSql()` and database environment configuration.</p>
			</div>
		{:else if visibleProducts.length > 0}
			<div class="product-grid grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-4 md:gap-6">
				{#each visibleProducts as item, i (item.id)}
					<div class="collection-item w-full min-w-0" style="--stagger: {Math.min(i % BATCH_SIZE, 10) * 40}ms;">
						<EditorialCard {item} onSelect={handleSelectProduct} />
					</div>
				{/each}
			</div>

			<div class="mt-12 flex flex-col items-center justify-center border-t border-black/10 pt-8">
				<p class="text-[11px] tabular-nums text-[#1C1E1B]/60">
					Showing {visibleProducts.length} of {filteredProducts.length}
				</p>
				{#if hasMore}
					<div bind:this={sentinelEl} class="h-12 w-full" aria-hidden="true"></div>
				{/if}
			</div>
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

	<!-- Mobile Bottom Sheet -->
	{#if mobileSheetOpen}
		<div
			class="fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-[2px] md:hidden"
			role="dialog"
			aria-modal="true"
			aria-label="Filter products"
		>
			<button
				type="button"
				class="absolute inset-0 h-full w-full cursor-default"
				aria-label="Close filters"
				onclick={() => (mobileSheetOpen = false)}
			></button>

			<div class="relative z-10 flex max-h-[85vh] w-full flex-col rounded-t-3xl bg-[#F7F3EE] text-[#1C1E1B] shadow-2xl">
				<div class="flex items-center justify-between border-b border-black/10 px-5 py-4">
					<div>
						<div class="mx-auto mb-2 h-1 w-10 rounded-full bg-black/20"></div>
						<h2 class="text-sm font-semibold">Filters</h2>
					</div>
					<button
						type="button"
						onclick={() => (mobileSheetOpen = false)}
						class="cursor-pointer rounded-full border border-black/15 bg-white px-3 py-1 text-xs font-medium"
					>
						Done
					</button>
				</div>

				<div class="flex-1 space-y-6 overflow-y-auto px-5 py-5">
					<!-- Sub-Category Drill-Down -->
					{#if browseParent && allSubCategories.length > 0}
						<div>
							<div class="mb-3 flex items-center justify-between gap-2">
								<div class="flex items-center gap-2 text-xs">
									<button
										type="button"
										onclick={goBackCategory}
										class="cursor-pointer rounded-full border border-black/15 bg-white px-3 py-1 font-medium"
									>
										← Back
									</button>
									<span class="font-semibold">{browseParent.name}</span>
								</div>
							</div>

							<input
								type="search"
								bind:value={subCategoryQuery}
								aria-label="Filter sub-categories"
								placeholder="Filter sub-categories..."
								class="mb-3 h-10 w-full rounded-full border border-black/15 bg-white px-4 text-xs outline-none focus:border-black/35"
							/>

							<div class="flex flex-wrap gap-2">
								<button
									type="button"
									onclick={() => selectCategory(browseParent.slug)}
									class="inline-flex h-9 cursor-pointer items-center rounded-full border px-3.5 text-xs font-medium {activeCategory?.id === browseParent.id
										? 'border-[#1C1E1B] bg-[#1C1E1B] text-white'
										: 'border-black/15 bg-white text-[#1C1E1B]'}"
								>
									All {browseParent.name.toLowerCase()}
								</button>

								{#each visibleSubCategories as sub (sub.id)}
									{@const isSelected = activeCategory?.id === sub.id}
									{@const hasMoreChildren = getChildren(sub.id).length > 0}
									<button
										type="button"
										onclick={() => selectCategory(sub.slug)}
										class="inline-flex h-9 cursor-pointer items-center rounded-full border px-3.5 text-xs font-medium {isSelected
											? 'border-[#1C1E1B] bg-[#1C1E1B] text-white'
											: 'border-black/15 bg-white text-[#1C1E1B]'}"
									>
										{sub.name}{hasMoreChildren ? ' ›' : ''}
									</button>
								{/each}

								{#if hiddenSubCategoryCount > 0}
									<button
										type="button"
										onclick={() => (showAllSubCategories = true)}
										class="inline-flex h-9 cursor-pointer items-center rounded-full border border-dashed border-black/25 px-3.5 text-xs font-medium text-[#1C1E1B]/75"
									>
										+{hiddenSubCategoryCount} more
									</button>
								{:else if showAllSubCategories && filteredSubCategories.length > SUB_CHIP_LIMIT && !subCategoryQuery.trim()}
									<button
										type="button"
										onclick={() => (showAllSubCategories = false)}
										class="inline-flex h-9 cursor-pointer items-center rounded-full border border-dashed border-black/25 px-3.5 text-xs font-medium text-[#1C1E1B]/75"
									>
										Show less
									</button>
								{/if}
							</div>
						</div>
					{:else}
						<p class="text-xs text-[#1C1E1B]/60">
							Select a department above to browse its sub-categories.
						</p>
					{/if}
				</div>

				<div class="flex items-center gap-3 border-t border-black/10 bg-white/80 px-5 py-4">
					<button
						type="button"
						onclick={resetFilters}
						class="h-11 flex-1 cursor-pointer rounded-full border border-black/15 bg-white text-xs font-semibold text-[#1C1E1B]"
					>
						Reset all
					</button>
					<button
						type="button"
						onclick={() => (mobileSheetOpen = false)}
						class="h-11 flex-[2] cursor-pointer rounded-full bg-[#1C1E1B] text-xs font-semibold text-white"
					>
						Show {filteredProducts.length} products
					</button>
				</div>
			</div>
		</div>
	{/if}
</div>


<style>
	.no-scrollbar::-webkit-scrollbar {
		display: none;
	}
	.no-scrollbar {
		-ms-overflow-style: none;
		scrollbar-width: none;
	}
	.collection-banner {
		position: relative;
		display: flex;
		align-items: center;
		width: 100%;
		height: clamp(230px, 24vw, 310px);
		overflow: hidden;
		background: linear-gradient(125deg, #d3e2ef 0%, #bfd3e5 55%, #aec6dc 100%);
	}

	.collection-banner__watermark {
		position: absolute;
		inset: 0 -8%;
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

	@media (prefers-reduced-motion: reduce) {
		.collection-item {
			opacity: 1;
			transform: none;
			animation: none;
		}

		.collection-banner__watermark,
		.collection-banner__oat {
			transform: none !important;
		}
	}
</style>