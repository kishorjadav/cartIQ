<script>
	import { page } from '$app/state';
	import { region } from '$lib/region.js';
	import GlassProductCard from '$lib/components/GlassProductCard.svelte';

	const PAGE_SIZE = 12;

	let { data } = $props();

	let selectedMainCategory = $state('all');
	let selectedSubCategory = $state('all');
	let localSearch = $state('');
	let savedIds = $state(new Set());
	let currentPage = $state(1);

	let urlQuery = $derived(page.url.searchParams.get('q') ?? '');
	let searchQuery = $derived(localSearch || urlQuery);

	let activeRegion = $derived($region === 'US' ? 'US' : 'IN');
	let currency = $derived(activeRegion === 'IN' ? '₹' : '$');
	let products = $derived(Array.isArray(data?.products) ? data.products : []);
	let rawCategories = $derived(Array.isArray(data?.categories) ? data.categories : []);

	let heroFeatured = $derived(products[0] ?? null);
	let spotlightProduct = $derived(products[1] ?? products[0] ?? null);

	let categoryTree = $derived.by(() => {
		const byId = new Map();
		const roots = [];

		function normalizeNode(cat) {
			const id = String(cat.id ?? cat.slug ?? cat.name);
			const existing = byId.get(id);
			if (existing) return existing;

			const nested = Array.isArray(cat.children)
				? cat.children
				: Array.isArray(cat.subcategories)
					? cat.subcategories
					: [];

			const node = {
				...cat,
				_key: id,
				_slug: String(cat.slug ?? cat.name ?? '').toLowerCase(),
				_subs: nested.map((child) => normalizeNode(child))
			};

			byId.set(id, node);
			return node;
		}

		for (const cat of rawCategories) {
			normalizeNode(cat);
		}

		for (const cat of rawCategories) {
			const id = String(cat.id ?? cat.slug ?? cat.name);
			const node = byId.get(id);
			const parentId = cat.parent_id ?? cat.parentId ?? null;

			if (parentId != null && byId.has(String(parentId))) {
				const parent = byId.get(String(parentId));
				if (!parent._subs.some((s) => s._key === id)) {
					parent._subs.push(node);
				}
			} else if (parentId == null) {
				if (!roots.some((r) => r._key === id)) {
					roots.push(node);
				}
			}
		}

		return roots;
	});

	function findNodeByKey(nodes, key) {
		const needle = String(key).toLowerCase();
		for (const node of nodes) {
			if (node._key.toLowerCase() === needle || node._slug === needle) {
				return node;
			}
			const found = findNodeByKey(node._subs ?? [], key);
			if (found) return found;
		}
		return null;
	}

	let activeMainNode = $derived.by(() => {
		if (selectedMainCategory === 'all') return null;
		return (
			categoryTree.find(
				(c) =>
					c._key.toLowerCase() === selectedMainCategory.toLowerCase() ||
					c._slug === selectedMainCategory.toLowerCase()
			) ?? null
		);
	});

	let subCategories = $derived.by(() => {
		if (!activeMainNode) return [];
		return (activeMainNode._subs ?? []).map((sub) => ({
			...sub,
			_key: String(sub.id ?? sub.slug ?? sub.name),
			_slug: String(sub.slug ?? sub.name ?? '').toLowerCase()
		}));
	});

	function collectDescendantKeys(node, out = new Set()) {
		if (!node) return out;
		if (node._key) out.add(String(node._key).toLowerCase());
		if (node._slug) out.add(String(node._slug).toLowerCase());
		for (const child of node._subs ?? []) {
			collectDescendantKeys(child, out);
		}
		return out;
	}

	function productMatchesNode(product, node) {
		if (!node) return true;
		const allowedKeys = collectDescendantKeys(node);

		const candidates = [
			product.category_id,
			product.category_slug,
			product.parent_category_id,
			product.parent_category_slug,
			product.subcategory_id,
			product.subcategory_slug,
			product.sub_category_id,
			product.sub_category_slug
		]
			.filter((v) => v != null)
			.map((v) => String(v).toLowerCase());

		if (candidates.some((c) => allowedKeys.has(c))) return true;

		if (Array.isArray(product.categories)) {
			if (
				product.categories.some((c) =>
					allowedKeys.has(String(c?.id ?? c?.slug ?? c).toLowerCase())
				)
			) {
				return true;
			}
		}

		if (Array.isArray(product.subcategories)) {
			if (
				product.subcategories.some((s) =>
					allowedKeys.has(String(s?.id ?? s?.slug ?? s).toLowerCase())
				)
			) {
				return true;
			}
		}

		return false;
	}

	let filteredProducts = $derived(
		products.filter((p) => {
			if (selectedMainCategory !== 'all') {
				const mainOk = activeMainNode
					? productMatchesNode(p, activeMainNode)
					: [p.category_id, p.category_slug].some(
							(v) =>
								v != null &&
								String(v).toLowerCase() === selectedMainCategory.toLowerCase()
						);
				if (!mainOk) return false;
			}

			if (selectedSubCategory !== 'all') {
				const subNode =
					subCategories.find(
						(s) =>
							s._key.toLowerCase() === selectedSubCategory.toLowerCase() ||
							s._slug === selectedSubCategory.toLowerCase()
					) ?? findNodeByKey(categoryTree, selectedSubCategory);

				const subOk = subNode
					? productMatchesNode(p, subNode)
					: [p.subcategory_id, p.subcategory_slug, p.category_id, p.category_slug].some(
							(v) =>
								v != null &&
								String(v).toLowerCase() === selectedSubCategory.toLowerCase()
						);
				if (!subOk) return false;
			}

			const q = searchQuery.trim().toLowerCase();
			if (!q) return true;

			const haystack = `${p.title || ''} ${p.brand || ''} ${p.summary || ''} ${p.category_name || ''} ${p.parent_category_name || ''} ${p.subcategory_name || ''} ${(p.actives || []).join(' ')}`.toLowerCase();
			return haystack.includes(q);
		})
	);

	let totalPages = $derived(Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE)));

	$effect(() => {
		// Reset to page 1 whenever filters or query change, and clamp if out of bounds
		selectedMainCategory;
		selectedSubCategory;
		searchQuery;
		currentPage = 1;
	});

	$effect(() => {
		if (currentPage > totalPages) {
			currentPage = totalPages;
		}
	});

	let paginatedProducts = $derived.by(() => {
		const start = (currentPage - 1) * PAGE_SIZE;
		return filteredProducts.slice(start, start + PAGE_SIZE);
	});

	let pageNumbers = $derived.by(() => {
		if (totalPages <= 7) {
			return Array.from({ length: totalPages }, (_, i) => i + 1);
		}
		const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
		return [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
	});

	function goToPage(pageNum, scrollToCatalog = true) {
		const clamped = Math.min(Math.max(1, pageNum), totalPages);
		currentPage = clamped;
		if (scrollToCatalog && typeof document !== 'undefined') {
			document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	}

	function selectMain(key) {
		selectedMainCategory = key;
		selectedSubCategory = 'all';
		currentPage = 1;
	}

	function selectSub(key) {
		selectedSubCategory = key;
		currentPage = 1;
	}

	function toggleSave(id) {
		const next = new Set(savedIds);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		savedIds = next;
	}

	function resetFilters() {
		selectedMainCategory = 'all';
		selectedSubCategory = 'all';
		localSearch = '';
		currentPage = 1;
	}
</script>

<main class="mx-auto w-full max-w-[1280px] space-y-16 px-3 pb-20 pt-6 sm:px-6 sm:pt-10">
	<section class="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
		<div class="space-y-6">
			<div class="space-y-4">
				<p class="text-xs font-bold uppercase tracking-[0.22em] text-[#9aa696]">
					Researched · Trusted · Multi-Region
				</p>
				<h1 class="text-4xl font-black leading-[1.03] tracking-tight text-[#eef2ec] sm:text-6xl lg:text-7xl">
					Safe Picks Only
				</h1>
				<p class="max-w-xl text-sm leading-relaxed text-[#9aa696] sm:text-base">
					Every item is researched for ingredient/material safety, real buyer feedback, and storefront
		reliability—with live India (₹) and US ($) pricing in one place.
				</p>
			</div>
			<div class="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold text-[#dcefd4]">
		<span class="glass-chip rounded-full px-3 py-1">✓ Vetted Specs &amp; Actives</span>
		<span class="glass-chip rounded-full px-3 py-1">✓ Verified Sellers Only</span>
		<span class="glass-chip rounded-full px-3 py-1">✓ Zero Paid Fluff</span>
	</div>

			<!-- <div class="flex flex-wrap items-center gap-3 sm:gap-4">
				<a
					href="#catalog"
					class="glass-pill-btn inline-flex items-center justify-center rounded-xl px-7 py-3 text-sm font-bold text-[#eef2ec] no-underline"
				>
					Explore
				</a>
				<a
					href="/routine"
					class="inline-flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold text-[#dce4d9] no-underline transition hover:text-white"
				>
					<span
						class="flex h-8 w-8 items-center justify-center rounded-full text-xs"
						style="border: 1px solid rgba(226, 235, 222, 0.35);"
					>
						▶
					</span>
					Routine Lab
				</a>
			</div> -->

			<!-- <div class="glass-panel max-w-sm rounded-3xl p-4 sm:p-5">
				<div class="flex items-center gap-3">
					<div
						class="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold"
						style="background: rgba(255, 255, 255, 0.08); color: #eef2ec;"
					>
						AP
					</div>
					<div>
						<p class="text-sm font-bold text-[#eef2ec]">Ananya Patel</p>
						<p class="text-xs text-[#dcefd4]">★★★★★</p>
					</div>
				</div>
				<p class="mt-3 text-xs leading-relaxed text-[#9aa696]">
					“Switching regions keeps INR and USD pricing accurate while every pick stays focused on gentle,
					effective ingredients.”
				</p>
			</div> -->
		</div>

		<div class="relative flex flex-col gap-5">
			{#if heroFeatured}
				<div class="figma-hero-glass p-6 sm:p-8">
					<div class="grid items-center gap-5 sm:grid-cols-[1fr_1.05fr]">
						<div class="flex h-52 items-center justify-center overflow-hidden rounded-[36px] sm:h-64">
							{#if heroFeatured.image_url}
								<img
									src={heroFeatured.image_url}
									alt={heroFeatured.title}
									class="h-full w-full object-contain drop-shadow-[0_20px_30px_rgba(0,0,0,0.45)]"
								/>
							{/if}
						</div>

						<div class="space-y-3">
							<p class="text-xs font-semibold text-[#9aa696]">Trending Pick</p>
							<h2 class="text-2xl font-extrabold leading-snug text-[#eef2ec]">
								{heroFeatured.title}
							</h2>
							<p class="text-sm font-bold text-[#dcefd4]">
								{#if heroFeatured.offers?.[activeRegion]?.price != null}
									{currency}{Number(heroFeatured.offers[activeRegion].price).toLocaleString()}
								{:else}
									Curated Selection
								{/if}
							</p>
							<div class="flex flex-wrap gap-2 pt-1">
								<a
									href={`/products/${heroFeatured.slug || heroFeatured.id}`}
									class="glass-pill-btn rounded-xl px-5 py-2.5 text-xs font-bold text-[#eef2ec] no-underline"
								>
									Buy Now
								</a>
							</div>
						</div>
					</div>
				</div>
			{/if}

			{#if spotlightProduct}
				<div class="glass-panel flex flex-col justify-between gap-4 rounded-[30px] p-5 sm:flex-row sm:items-center sm:p-6">
					<div class="space-y-1.5">
						<p class="text-xs font-bold uppercase tracking-wider text-[#9aa696]">Daily Spotlight</p>
						<h3 class="text-lg font-extrabold text-[#eef2ec]">{spotlightProduct.title}</h3>
						<p class="max-w-md text-xs text-[#9aa696]">
							{spotlightProduct.summary || 'Lightweight hydration built for humid and indoor routines.'}
						</p>
					</div>
					<div class="flex shrink-0 items-center gap-3">
						{#if spotlightProduct.offers?.[activeRegion]?.price != null}
							<span class="text-lg font-black text-[#eef2ec]">
								{currency}{Number(spotlightProduct.offers[activeRegion].price).toLocaleString()}
							</span>
						{/if}
						<a
							href={`/products/${spotlightProduct.slug || spotlightProduct.id}`}
							class="glass-pill-btn rounded-xl px-4 py-2 text-xs font-bold text-[#eef2ec] no-underline"
						>
							View
						</a>
					</div>
				</div>
			{/if}
		</div>
	</section>

	<section id="catalog" class="space-y-5">
		<div class="flex flex-col items-center justify-between gap-4 sm:flex-row">
			<div class="flex flex-wrap items-center gap-3">
				<div class="glass-panel inline-flex items-center rounded-2xl px-5 py-2.5">
					<h2 class="text-xl font-extrabold tracking-tight text-[#eef2ec] sm:text-2xl">
						Our Trendy Picks
					</h2>
				</div>
				{#if filteredProducts.length > 0}
					<span class="text-xs font-semibold text-[#9aa696]">
						Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(
							currentPage * PAGE_SIZE,
							filteredProducts.length
						)} of {filteredProducts.length}
					</span>
				{/if}
			</div>

			<input
				type="search"
				bind:value={localSearch}
				placeholder={urlQuery ? `Searching: ${urlQuery}` : 'Filter by name, brand, active...'}
				class="glass-panel w-full rounded-2xl px-4 py-2.5 text-sm text-[#eef2ec] placeholder-[#9aa696]/75 outline-none sm:w-72"
			/>
		</div>

		<!-- Main category pills -->
		<div class="flex items-center gap-2 md:gap-4  overflow-x-auto py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
			<button
				type="button"
				onclick={() => selectMain('all')}
				class="glass-chip shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition"
				class:glass-chip--active-main={selectedMainCategory === 'all'}
			>
				All   
			</button>

			{#each categoryTree as cat (cat._key)}
				<button
					type="button"
					onclick={() => selectMain(cat._key)}
					class="glass-chip shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium capitalize transition"
					class:glass-chip--active-main={selectedMainCategory === cat._key}
				>
					{String(cat.name || '').toLowerCase()}
				</button>
			{/each}

			{#if selectedMainCategory !== 'all' || selectedSubCategory !== 'all' || searchQuery.trim()}
				<button
					type="button"
					onclick={resetFilters}
					class="glass-chip glass-chip--reset shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs transition"
				>
					Reset 
					
				</button>
			{/if}
		</div>

		<!-- Sub-category glassy rail -->
		{#if subCategories.length > 0}
			<div class="glass-sub-rail flex w-fit max-w-full items-center gap-2 overflow-x-auto rounded-full px-3 py-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
				<span class="shrink-0 pr-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9aa696]">
					Sub
				</span>
				<button
					type="button"
					onclick={() => selectSub('all')}
					class="glass-chip glass-chip--sub shrink-0 whitespace-nowrap rounded-full px-3.5 py-1 text-[11px] font-medium transition"
					class:glass-chip--active-sub={selectedSubCategory === 'all'}
				>
					All {String(activeMainNode?.name || '').toLowerCase()}
				</button>

				{#each subCategories as sub (sub._key)}
					<button
						type="button"
						onclick={() => selectSub(sub._key)}
						class="glass-chip glass-chip--sub shrink-0 whitespace-nowrap rounded-full px-3.5 py-1 text-[11px] font-medium capitalize transition"
						class:glass-chip--active-sub={selectedSubCategory === sub._key}
					>
						{String(sub.name || '').toLowerCase()}
					</button>
				{/each}
			</div>
		{/if}

		{#if filteredProducts.length === 0}
			<div class="glass-panel rounded-3xl p-10 text-center text-sm text-[#9aa696]">
				No products match your current filter.
			</div>
		{:else}
			<div class="grid grid-cols-2 gap-x-6 gap-y-16 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4">
				{#each paginatedProducts as product (product.id)}
					<GlassProductCard
						{product}
						saved={savedIds.has(product.id)}
						onToggleSave={toggleSave}
					/>
				{/each}
			</div>

			{#if totalPages > 1}
				<nav
					aria-label="Catalog pagination"
					class="glass-sub-rail mx-auto mt-6 flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-full px-3 py-2"
				>
					<button
						type="button"
						onclick={() => goToPage(currentPage - 1)}
						disabled={currentPage === 1}
						class="glass-chip rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
					>
						← Prev
					</button>

					{#each pageNumbers as p, idx}
						{#if idx > 0 && p - pageNumbers[idx - 1] > 1}
							<span class="px-1 text-xs text-[#9aa696]">…</span>
						{/if}
						<button
							type="button"
							onclick={() => goToPage(p)}
							aria-current={currentPage === p ? 'page' : undefined}
							class="glass-chip h-8 min-w-8 rounded-full px-3 text-xs font-bold transition"
							class:glass-chip--active-main={currentPage === p}
						>
							{p}
						</button>
					{/each}

					<button
						type="button"
						onclick={() => goToPage(currentPage + 1)}
						disabled={currentPage === totalPages}
						class="glass-chip rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
					>
						Next →
					</button>
				</nav>
			{/if}
		{/if}
	</section>
</main>

<style>
	.glass-chip {
		position: relative;
		cursor: pointer;
		color: #c2cfc0;
		background: linear-gradient(
			180deg,
			rgba(255, 255, 255, 0.11) 0%,
			rgba(255, 255, 255, 0.025) 100%
		);
		border: 1px solid rgba(226, 235, 222, 0.2);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.22),
			inset 0 -1px 0 rgba(0, 0, 0, 0.35),
			0 8px 20px rgba(0, 0, 0, 0.28);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
	}

	.glass-chip:hover:not(:disabled) {
		color: #f0f5ee;
		border-color: rgba(226, 235, 222, 0.36);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.32),
			0 10px 24px rgba(0, 0, 0, 0.36);
	}

	.glass-chip--active-main {
		color: #eef8ea;
		background: linear-gradient(
			180deg,
			rgba(169, 214, 152, 0.28) 0%,
			rgba(110, 154, 96, 0.14) 100%
		);
		border-color: rgba(204, 240, 190, 0.58);
		box-shadow:
			inset 0 1px 0 rgba(235, 250, 228, 0.45),
			0 0 0 1px rgba(155, 184, 141, 0.16),
			0 10px 24px rgba(0, 0, 0, 0.35);
	}

	.glass-chip--sub {
		background: linear-gradient(
			180deg,
			rgba(255, 255, 255, 0.08) 0%,
			rgba(255, 255, 255, 0.02) 100%
		);
		border-color: rgba(226, 235, 222, 0.16);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.16),
			0 4px 12px rgba(0, 0, 0, 0.22);
	}

	.glass-chip--active-sub {
		color: #f3f7f2;
		background: linear-gradient(
			180deg,
			rgba(226, 235, 222, 0.22) 0%,
			rgba(226, 235, 222, 0.08) 100%
		);
		border-color: rgba(236, 244, 233, 0.52);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.38),
			0 6px 16px rgba(0, 0, 0, 0.3);
	}

	.glass-chip--reset {
		color: #b4c2b0;
		border-style: dashed;
		border-color: rgba(226, 235, 222, 0.28);
	}

	.glass-sub-rail {
		background: rgba(255, 255, 255, 0.03);
		border: 1px solid rgba(226, 235, 222, 0.14);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.12),
			0 12px 28px rgba(0, 0, 0, 0.26);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
	}
</style>