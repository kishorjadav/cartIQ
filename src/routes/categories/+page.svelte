<script>
	import { goto } from '$app/navigation';
	import Header from '$lib/components/Header.svelte';
	import EditorialCard from '$lib/components/EditorialCard.svelte';
	import { region as regionStore } from '$lib/region.js';
	import { formatMoney } from '$lib/catalog/productCard.js';

	let { data } = $props();

	const activeRegion = $derived($regionStore === 'US' ? 'US' : 'IN');
	const rawProducts = $derived(Array.isArray(data?.products) ? data.products : []);
	const categories = $derived(Array.isArray(data?.categories) ? data.categories : []);

	const mainCategories = $derived(
		categories.filter((c) => c.parent_id == null || c.depth === 0)
	);

	let selectedCategory = $state(data?.activeCategory ?? 'all');
	let selectedColor = $state('');
	let priceTier = $state('all'); // 'all' | 'under600' | 'over600' | 'over1499'
	let onlyInStock = $state(false);
	let sortBy = $state('featured');
	let drawerOpen = $state(false);

	$effect(() => {
		selectedCategory = data?.activeCategory ?? 'all';
	});

	const COLOR_HEX = {
		black: '#1C1E1B',
		cream: '#F5EFE6',
		ivory: '#F7F2E7',
		beige: '#E6DCCB',
		brown: '#7C4A2D',
		walnut: '#5C3A21',
		tan: '#C49A6C',
		grey: '#6B7280',
		gray: '#6B7280',
		charcoal: '#374151',
		silver: '#CBD5E1',
		green: '#2F6F4E',
		olive: '#556B2F',
		navy: '#1E3A5F',
		blue: '#2B5B84',
		red: '#9E2A2B',
		maroon: '#6B1D2F',
		burgundy: '#6D2E3A',
		pink: '#D88C9A',
		rose: '#C97A84',
		gold: '#C59B27',
		brass: '#B59449',
		white: '#FFFFFF'
	};

	const FALLBACK_SWATCHES = ['#8C7A6B', '#5C6F68', '#7A5C58', '#6B687D', '#9A7B4F', '#4F6272'];

	function resolveSwatchHex(name) {
		const clean = String(name ?? '').trim().toLowerCase();
		if (/^#[0-9a-f]{3,8}$/i.test(clean)) return clean;
		if (COLOR_HEX[clean]) return COLOR_HEX[clean];

		let hash = 0;
		for (let i = 0; i < clean.length; i++) {
			hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
		}
		return FALLBACK_SWATCHES[hash % FALLBACK_SWATCHES.length];
	}

	function normalizeKey(v) {
		return String(v ?? '')
			.trim()
			.replace(/^\/+/, '')
			.toLowerCase();
	}

	function getDeptTheme(slugOrName) {
		const k = normalizeKey(slugOrName);
		if (k.includes('custom') || k.includes('frame') || k.includes('memory')) {
			return {
				surface: 'from-[#EFE2D3] via-[#E5D0B8] to-[#D6B898]',
				accent: '#8B4A2B',
				kind: 'frames'
			};
		}
		if (k.includes('toy') || k.includes('kid') || k.includes('play')) {
			return {
				surface: 'from-[#E2ECE5] via-[#CFE0D4] to-[#B7CEBE]',
				accent: '#2F6649',
				kind: 'toys'
			};
		}
		if (k.includes('fashion') || k.includes('mens') || k.includes('women') || k.includes('wear')) {
			return {
				surface: 'from-[#E3E6EC] via-[#CFD5E0] to-[#B7C0D1]',
				accent: '#26344B',
				kind: 'fashion'
			};
		}
		return {
			surface: 'from-[#EFEAE2] via-[#E3DBD0] to-[#D3C7B8]',
			accent: '#4A3F35',
			kind: 'default'
		};
	}

	const isAllSelected = $derived(normalizeKey(selectedCategory) === 'all');

	const activeCategoryObj = $derived.by(() => {
		const target = normalizeKey(selectedCategory);
		if (!target || target === 'all') return null;
		return (
			categories.find(
				(c) => normalizeKey(c.slug) === target || String(c.id).toLowerCase() === target
			) ?? null
		);
	});

	const activeMainCategory = $derived.by(() => {
		if (!activeCategoryObj) return null;
		if (activeCategoryObj.parent_id == null || activeCategoryObj.depth === 0) {
			return activeCategoryObj;
		}
		return (
			categories.find((c) => String(c.id) === String(activeCategoryObj.root_id)) ?? null
		);
	});

	const directSubCategories = $derived.by(() => {
		if (!activeMainCategory) return [];
		return categories.filter((c) => String(c.parent_id) === String(activeMainCategory.id));
	});

	const nestedCategories = $derived.by(() => {
		if (!activeCategoryObj) return [];
		if (activeCategoryObj.depth >= 1) {
			return categories.filter((c) => String(c.parent_id) === String(activeCategoryObj.id));
		}
		return [];
	});

	const breadcrumbTrail = $derived.by(() => {
		if (!activeCategoryObj) return [];
		const byId = new Map(categories.map((c) => [String(c.id), c]));
		const chain = [];
		let curr = activeCategoryObj;
		const guard = new Set();
		while (curr && !guard.has(String(curr.id))) {
			guard.add(String(curr.id));
			chain.unshift(curr);
			curr = curr.parent_id != null ? byId.get(String(curr.parent_id)) : null;
		}
		return chain;
	});

	function getDescendantIds(rootId) {
		const ids = new Set([String(rootId)]);
		let added = true;
		while (added) {
			added = false;
			for (const c of categories) {
				if (c.parent_id != null && ids.has(String(c.parent_id)) && !ids.has(String(c.id))) {
					ids.add(String(c.id));
					added = true;
				}
			}
		}
		return ids;
	}

	function selectCategory(slugOrAll) {
		const next = normalizeKey(slugOrAll) || 'all';
		selectedCategory = next;
		const url =
			next === 'all' ? '/categories' : `/categories?category=${encodeURIComponent(next)}`;
		goto(url, { replaceState: true, keepFocus: true, noScroll: true });
	}

	const categoryFilteredProducts = $derived.by(() => {
		let list = [...rawProducts];
		if (normalizeKey(selectedCategory) !== 'all') {
			if (activeCategoryObj) {
				const allowedIds = getDescendantIds(activeCategoryObj.id);
				list = list.filter((p) => {
					const ids =
						Array.isArray(p.category_ids) && p.category_ids.length > 0
							? p.category_ids
							: [p.category_id];
					return ids.some((id) => id != null && allowedIds.has(String(id)));
				});
			} else {
				const target = normalizeKey(selectedCategory);
				list = list.filter(
					(p) =>
						normalizeKey(p.category_slug) === target ||
						normalizeKey(p.category_name) === target
				);
			}
		}
		return list;
	});

	const availableSwatches = $derived.by(() => {
		const set = new Set();
		for (const p of categoryFilteredProducts) {
			for (const c of p.colors ?? []) {
				const clean = String(c).trim().toLowerCase();
				if (clean) set.add(clean);
			}
		}
		if (selectedColor) set.add(selectedColor.trim().toLowerCase());
		return [...set].sort().map((name) => [name, resolveSwatchHex(name)]);
	});

	const filtered = $derived.by(() => {
		let list = [...categoryFilteredProducts];

		if (selectedColor) {
			const target = selectedColor.trim().toLowerCase();
			list = list.filter((p) =>
				(p.colors ?? []).some((c) => {
					const clean = String(c).trim().toLowerCase();
					return clean === target || clean.includes(target);
				})
			);
		}

		if (onlyInStock) {
			list = list.filter((p) => Boolean(p.in_stock));
		}

		if (priceTier === 'under600') {
			list = list.filter((p) => Number(p.price ?? 0) <= 600);
		} else if (priceTier === 'over600') {
			list = list.filter((p) => Number(p.price ?? 0) > 600);
		} else if (priceTier === 'over1499') {
			list = list.filter((p) => Number(p.price ?? 0) >= 1499);
		}

		if (sortBy === 'price-asc') list.sort((a, b) => Number(a.price ?? 0) - Number(b.price ?? 0));
		if (sortBy === 'price-desc') list.sort((a, b) => Number(b.price ?? 0) - Number(a.price ?? 0));

		return list;
	});

	const hasActiveFilters = $derived(
		Boolean(selectedColor) ||
			priceTier !== 'all' ||
			onlyInStock ||
			normalizeKey(selectedCategory) !== 'all'
	);

	function resetFilters() {
		selectedColor = '';
		priceTier = 'all';
		onlyInStock = false;
		sortBy = 'featured';
		selectCategory('all');
	}
</script>

<Header spacer={true} />

<div class="min-h-screen bg-[#F7F3EE] text-[#1C1E1B]">
	<main class="mx-auto w-full max-w-[1360px] overflow-x-clip px-4 pt-6 pb-28 md:px-10 md:pb-16">
		<!-- Editorial Masthead -->
		<section class="rounded-[32px] border border-black/10 bg-[#FAF6F1] p-5 sm:p-7">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#1C1E1B]/55">
					<span class="inline-block h-1.5 w-1.5 rounded-full bg-[#1C1E1B]"></span>
					<span>The Order Loft</span>
					<span class="text-black/25">·</span>
					<span>Treasure Of Memories</span>
				</div>

				<div class="flex items-center gap-2">
					<span class="rounded-full border border-black/12 bg-white px-3 py-1 text-[11px] font-semibold text-[#1C1E1B]/80">
						{activeRegion === 'US' ? 'USD · US' : 'INR · India'}
					</span>
					<span class="rounded-full border border-black/12 bg-[#1C1E1B] px-3.5 py-1 text-[11px] font-semibold tabular-nums text-[#F7F3EE]">
						{filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'}
					</span>
				</div>
			</div>

			<nav aria-label="Breadcrumb" class="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-[#1C1E1B]/55">
				<a href="/home" class="no-underline hover:text-[#1C1E1B]">Home</a>
				<span>/</span>
				<button
					type="button"
					onclick={() => selectCategory('all')}
					class="cursor-pointer font-medium hover:text-[#1C1E1B] {breadcrumbTrail.length === 0 ? 'font-semibold text-[#1C1E1B]' : ''}"
				>
					Categories
				</button>
				{#each breadcrumbTrail as node, idx (node.id)}
					<span>/</span>
					<button
						type="button"
						onclick={() => selectCategory(node.slug)}
						class="cursor-pointer capitalize hover:text-[#1C1E1B] {idx === breadcrumbTrail.length - 1 ? 'font-semibold text-[#1C1E1B]' : ''}"
					>
						{node.name}
					</button>
				{/each}
			</nav>

			<div class="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-black/10 pb-5">
				<div class="min-w-0">
					<h1 class="font-serif text-3xl tracking-tight text-[#1C1E1B] sm:text-4xl md:text-[2.75rem] md:leading-[1.08]">
						{activeCategoryObj ? activeCategoryObj.name : 'Keepsakes'}
						<span class="italic font-normal text-[#1C1E1B]/60">&amp; Editions</span>
					</h1>
					<p class="mt-1.5 max-w-2xl text-sm text-[#1C1E1B]/65">
						Main departments come first. Select a department to drill into sub-categories and nested pieces.
					</p>
				</div>

				<p class="text-xs text-[#1C1E1B]/60">
					Free delivery over <span class="font-semibold tabular-nums text-[#1C1E1B]">{activeRegion === 'US' ? '$25' : '₹600'}</span>
				</p>
			</div>

			<!-- Main Departments Strip -->
			<div class="mt-5">
				<div class="mb-3 flex items-center justify-between">
					<h2 class="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#1C1E1B]/60">
						Main Departments
					</h2>
					<span class="text-[11px] text-[#1C1E1B]/45">
						{mainCategories.length} {mainCategories.length === 1 ? 'department' : 'departments'}
					</span>
				</div>

				<div class="flex gap-4 overflow-x-auto pb-2 sm:gap-5">
					<!-- All Arch -->
					<button
						type="button"
						onclick={() => selectCategory('all')}
						class="group flex w-28 shrink-0 cursor-pointer flex-col items-center gap-2 text-center sm:w-32"
					>
						<div
							class="relative flex h-34 w-28 flex-col items-center justify-between overflow-hidden rounded-t-full border p-3.5 transition duration-300 sm:h-38 sm:w-32 {isAllSelected
								? 'border-[#1C1E1B] bg-gradient-to-b from-[#2B2926] via-[#1E1C1A] to-[#121110] text-[#F7F3EE] shadow-lg ring-4 ring-[#1C1E1B]/12'
								: 'border-black/12 bg-gradient-to-b from-[#F3ECE2] via-[#E9DFD1] to-[#DDD0BF] text-[#1C1E1B] shadow-xs group-hover:-translate-y-1 group-hover:shadow-md'}"
						>
							<span class="text-[9px] font-bold uppercase tracking-[0.24em] opacity-70">
								Archive
							</span>
							<svg viewBox="0 0 64 64" class="h-13 w-13 transition duration-300 group-hover:scale-105" fill="none" aria-hidden="true">
								<rect x="9" y="10" width="20" height="28" rx="10" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.8" />
								<rect x="34" y="10" width="21" height="16" rx="4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.8" />
								<rect x="34" y="31" width="21" height="22" rx="4" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.8" />
								<circle cx="19" cy="48" r="6" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.8" />
							</svg>
							<span class="rounded-full bg-current/12 px-2.5 py-0.5 text-[10px] font-semibold tabular-nums">
								{rawProducts.length} items
							</span>
						</div>
						<span class="text-xs font-semibold tracking-tight {isAllSelected ? 'text-[#1C1E1B] underline decoration-2 underline-offset-4' : 'text-[#1C1E1B]/80'}">
							All Editions
						</span>
					</button>

					{#each mainCategories as main (main.id)}
						{@const isSelected = activeMainCategory && String(activeMainCategory.id) === String(main.id)}
						{@const theme = getDeptTheme(`${main.slug} ${main.name}`)}
						<button
							type="button"
							onclick={() => selectCategory(main.slug)}
							class="group flex w-28 shrink-0 cursor-pointer flex-col items-center gap-2 text-center sm:w-32"
						>
							<div
								class="relative h-34 w-28 overflow-hidden rounded-t-full border bg-gradient-to-b {theme.surface} transition duration-300 sm:h-38 sm:w-32 {isSelected
									? 'border-[#1C1E1B] shadow-lg ring-4 ring-[#1C1E1B]/15'
									: 'border-black/12 shadow-xs group-hover:-translate-y-1 group-hover:shadow-md'}"
							>
								{#if main.image_url}
									<img
										src={main.image_url}
										alt={main.name}
										referrerpolicy="no-referrer"
										class="h-full w-full object-cover transition duration-500 group-hover:scale-105"
									/>
								{:else}
									<div class="flex h-full w-full flex-col items-center justify-center px-3 pt-4" style="color:{theme.accent}">
										{#if theme.kind === 'frames'}
											<svg viewBox="0 0 64 64" class="h-14 w-14" fill="none" aria-hidden="true">
												<rect x="11" y="14" width="42" height="34" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2" />
												<rect x="17" y="20" width="30" height="22" rx="2" fill="#FAF6F1" stroke="currentColor" stroke-width="1.5" />
												<path d="M21 37l8-9 6 7 5-5 4 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
											</svg>
										{:else if theme.kind === 'toys'}
											<svg viewBox="0 0 64 64" class="h-14 w-14" fill="none" aria-hidden="true">
												<path d="M16 48V32a16 16 0 0 1 32 0v16" stroke="currentColor" stroke-width="6" stroke-linecap="round" />
												<circle cx="32" cy="17" r="6" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="2" />
												<rect x="13" y="45" width="38" height="7" rx="3.5" fill="currentColor" fill-opacity="0.2" />
											</svg>
										{:else if theme.kind === 'fashion'}
											<svg viewBox="0 0 64 64" class="h-14 w-14" fill="none" aria-hidden="true">
												<path d="M22 15l10 6 10-6 11 8-5 9-4-3v23H20V29l-4 3-5-9 11-8z" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
											</svg>
										{:else}
											<svg viewBox="0 0 64 64" class="h-14 w-14" fill="none" aria-hidden="true">
												<circle cx="32" cy="32" r="17" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2" />
												<path d="M32 15v34M15 32h34" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
											</svg>
										{/if}
									</div>
								{/if}

								<div
									class="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between px-3 py-2 text-[10px] font-semibold backdrop-blur-xs {isSelected
										? 'bg-[#1C1E1B]/90 text-[#F7F3EE]'
										: 'bg-gradient-to-t from-black/70 via-black/40 to-transparent text-white'}"
								>
									<span class="truncate capitalize">{main.name}</span>
									<span class="ml-1 shrink-0 rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] tabular-nums">
										{main.total_count ?? 0}
									</span>
								</div>
							</div>

							<span class="max-w-full truncate text-xs font-semibold capitalize {isSelected ? 'text-[#1C1E1B] underline decoration-2 underline-offset-4' : 'text-[#1C1E1B]/75'}">
								{main.name}
							</span>
						</button>
					{/each}
				</div>
			</div>

			<!-- Contextual Sub-Category & Nested Hierarchy Panel -->
			{#if directSubCategories.length > 0}
				<div class="mt-5 rounded-2xl border border-black/10 bg-white p-4">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div class="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1C1E1B]/55">
							<span>Hierarchy</span>
							<span>→</span>
							<span class="capitalize text-[#1C1E1B]">{activeMainCategory?.name}</span>
						</div>
						<button
							type="button"
							onclick={() => selectCategory(activeMainCategory.slug)}
							class="cursor-pointer text-[11px] font-semibold text-[#1C1E1B]/70 underline underline-offset-4 hover:text-[#1C1E1B]"
						>
							View all {activeMainCategory?.name}
						</button>
					</div>

					<div class="mt-3 flex flex-wrap gap-2">
						{#each directSubCategories as sub (sub.id)}
							{@const isSub =
								String(activeCategoryObj?.id) === String(sub.id) ||
								String(activeCategoryObj?.parent_id) === String(sub.id)}
							<button
								type="button"
								onclick={() => selectCategory(sub.slug)}
								class="inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium capitalize transition {isSub
									? 'border-[#1C1E1B] bg-[#1C1E1B] font-semibold text-[#F7F3EE]'
									: 'border-black/12 bg-[#FAF6F1] text-[#1C1E1B] hover:border-black/25 hover:bg-[#EFE7DC]'}"
							>
								<span>{sub.name}</span>
								<span
									class="rounded-full px-1.5 py-0.5 text-[10px] tabular-nums {isSub
										? 'bg-white/20 text-[#F7F3EE]'
										: 'bg-black/8 text-[#1C1E1B]/70'}"
								>
									{sub.total_count ?? 0}
								</span>
							</button>
						{/each}
					</div>

					{#if nestedCategories.length > 0}
						<div class="mt-3.5 flex flex-wrap items-center gap-2 border-t border-black/10 pt-3">
							<span class="mr-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1C1E1B]/45">
								Nested
							</span>
							{#each nestedCategories as leaf (leaf.id)}
								{@const isLeaf = String(activeCategoryObj?.id) === String(leaf.id)}
								<button
									type="button"
									onclick={() => selectCategory(leaf.slug)}
									class="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium capitalize transition {isLeaf
										? 'border-[#1C1E1B] bg-[#EFE7DC] font-semibold text-[#1C1E1B]'
										: 'border-black/10 bg-white text-[#1C1E1B]/75 hover:border-black/25 hover:text-[#1C1E1B]'}"
								>
									<span>{leaf.name}</span>
									<span class="text-[10px] tabular-nums opacity-70">({leaf.total_count ?? 0})</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}
		</section>

		<!-- Toolbar -->
		<div class="my-6 flex flex-wrap items-center justify-between gap-3">
			<div class="flex flex-wrap items-center gap-2">
				<button
					type="button"
					onclick={() => (drawerOpen = true)}
					class="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-1.5 text-xs font-semibold text-[#1C1E1B] shadow-2xs lg:hidden"
				>
					Filters
				</button>

				<label class="inline-flex cursor-pointer items-center gap-2 rounded-full border border-black/12 bg-white px-3.5 py-1.5 text-xs font-medium text-[#1C1E1B] transition hover:bg-[#FAF6F1]">
					<input type="checkbox" bind:checked={onlyInStock} class="accent-[#1C1E1B]" />
					In stock only
				</label>

				{#if hasActiveFilters}
					<button
						type="button"
						onclick={resetFilters}
						class="cursor-pointer rounded-full border border-black/10 bg-[#EFE7DC]/70 px-3.5 py-1.5 text-xs font-semibold text-[#1C1E1B] transition hover:bg-[#EFE7DC]"
					>
						Reset all
					</button>
				{/if}
			</div>

			<label class="flex items-center gap-2 text-xs text-[#1C1E1B]/70">
				<span class="font-medium">Sort</span>
				<select
					bind:value={sortBy}
					class="cursor-pointer rounded-full border border-black/15 bg-white px-4 py-1.5 text-xs font-semibold text-[#1C1E1B] outline-none transition focus:border-[#1C1E1B]"
				>
					<option value="featured">Featured</option>
					<option value="price-asc">Price: Low to High</option>
					<option value="price-desc">Price: High to Low</option>
				</select>
			</label>
		</div>

		<!-- Facets + Product Grid -->
		<div class="grid grid-cols-1 gap-7 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
			<aside class="hidden min-w-0 space-y-6 rounded-[28px] border border-black/10 bg-white p-5 shadow-2xs lg:sticky lg:top-24 lg:block">
				<div>
					<h2 class="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1C1E1B]/60">
						Price &amp; Delivery
					</h2>
					<div class="mt-3 flex flex-col gap-1.5 text-xs">
						{#each [
							['all', 'All prices'],
							['under600', `Up to ${formatMoney(600, activeRegion)}`],
							['over600', `Over ${formatMoney(600, activeRegion)} · Free Delivery`],
							['over1499', `${formatMoney(1499, activeRegion)}+ Editions`]
						] as [val, label]}
							<button
								type="button"
								onclick={() => (priceTier = val)}
								class="cursor-pointer rounded-xl px-3.5 py-2.5 text-left font-medium transition {priceTier === val
									? 'bg-[#1C1E1B] font-semibold text-[#F7F3EE]'
									: 'bg-[#FAF6F1] text-[#1C1E1B] hover:bg-[#EFE7DC]'}"
							>
								{label}
							</button>
						{/each}
					</div>
				</div>

				{#if availableSwatches.length > 0}
					<div class="border-t border-black/10 pt-5">
						<h2 class="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1C1E1B]/60">
							Color
						</h2>
						<div class="mt-3 flex flex-wrap gap-2">
							{#each availableSwatches as [name, hex]}
								<button
									type="button"
									onclick={() => (selectedColor = selectedColor === name ? '' : name)}
									class="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition {selectedColor === name
										? 'border-[#1C1E1B] bg-[#1C1E1B] text-[#F7F3EE]'
										: 'border-black/12 bg-[#FAF6F1] text-[#1C1E1B] hover:border-black/25'}"
								>
									<span class="h-2.5 w-2.5 rounded-full border border-black/20" style="background:{hex}"></span>
									{name}
								</button>
							{/each}
						</div>
					</div>
				{/if}
			</aside>

			<section class="min-w-0">
				{#if filtered.length === 0}
					<div class="rounded-[28px] border border-black/10 bg-white px-6 py-14 text-center">
						<p class="font-serif text-2xl text-[#1C1E1B]">No matching editions</p>
						<p class="mt-1.5 text-sm text-[#1C1E1B]/60">
							Try switching departments or clearing your active price and stock filters.
						</p>
						<button
							type="button"
							onclick={resetFilters}
							class="mt-5 cursor-pointer rounded-full bg-[#1C1E1B] px-6 py-2.5 text-xs font-semibold text-[#F7F3EE] transition hover:bg-black/85"
						>
							Clear filters
						</button>
					</div>
				{:else}
					<div class="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
						{#each filtered as item (item.id ?? item.slug)}
							<div class="min-w-0">
								<EditorialCard
									{item}
									region={activeRegion}
									onSelect={(chosen) => goto(chosen?.href || `/products/${chosen?.slug || chosen?.id}`)}
								/>
							</div>
						{/each}
					</div>
				{/if}
			</section>
		</div>
	</main>
</div>

{#if drawerOpen}
	<div class="fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-[2px] lg:hidden">
		<div class="w-full rounded-t-[28px] bg-[#FAF6F1] p-5 shadow-2xl">
			<div class="flex items-center justify-between border-b border-black/10 pb-3">
				<h2 class="font-serif text-xl text-[#1C1E1B]">Filters</h2>
				<button
					type="button"
					onclick={() => (drawerOpen = false)}
					class="cursor-pointer rounded-full bg-[#1C1E1B] px-4 py-1.5 text-xs font-semibold text-[#F7F3EE]"
				>
					Done
				</button>
			</div>

			<div class="mt-4 space-y-5">
				<div>
					<h3 class="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1C1E1B]/60">
						Price &amp; Delivery
					</h3>
					<div class="mt-2.5 grid grid-cols-2 gap-2 text-xs">
						{#each [
							['all', 'All prices'],
							['under600', `Up to ${formatMoney(600, activeRegion)}`],
							['over600', `Over ${formatMoney(600, activeRegion)}`],
							['over1499', `${formatMoney(1499, activeRegion)}+`]
						] as [val, label]}
							<button
								type="button"
								onclick={() => (priceTier = val)}
								class="cursor-pointer rounded-xl px-3 py-2.5 text-left font-medium {priceTier === val
									? 'bg-[#1C1E1B] font-semibold text-[#F7F3EE]'
									: 'bg-white text-[#1C1E1B]'}"
							>
								{label}
							</button>
						{/each}
					</div>
				</div>

				{#if availableSwatches.length > 0}
					<div>
						<h3 class="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1C1E1B]/60">
							Color
						</h3>
						<div class="mt-2.5 flex flex-wrap gap-2">
							{#each availableSwatches as [name, hex]}
								<button
									type="button"
									onclick={() => (selectedColor = selectedColor === name ? '' : name)}
									class="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium capitalize {selectedColor === name
										? 'border-[#1C1E1B] bg-[#1C1E1B] text-[#F7F3EE]'
										: 'border-black/12 bg-white text-[#1C1E1B]'}"
								>
									<span class="h-2.5 w-2.5 rounded-full border border-black/20" style="background:{hex}"></span>
									{name}
								</button>
							{/each}
						</div>
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}