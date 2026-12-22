<script>
	import { page } from '$app/state';
	import { region } from '$lib/region.js';
	import GlassProductCard from '$lib/components/GlassProductCard.svelte';

	const PAGE_SIZE = 12;

	let { data } = $props();

	/** @type {string[]} */
	let selectedPath = $state([]);
	let localSearch = $state('');
	let showAllSubs = $state(false);
	let subSearch = $state('');
	/** @type {Set<string | number>} */
	let savedIds = $state(new Set());
	let currentPage = $state(1);

	let urlQuery = $derived(page.url.searchParams.get('q') ?? '');
	let searchQuery = $derived((localSearch || urlQuery).trim());

	let activeRegion = $derived($region === 'US' ? 'US' : 'IN');
	let currency = $derived(activeRegion === 'IN' ? '₹' : '$');
	let products = $derived(Array.isArray(data?.products) ? data.products : []);
	let rawCategories = $derived(Array.isArray(data?.categories) ? data.categories : []);

	function productMatchesRegion(product, regionCode) {
		if (!product) return false;
		const code = regionCode === 'US' ? 'US' : 'IN';
		const oppCode = code === 'IN' ? 'US' : 'IN';

		const avail = String(
			product.availability ?? product.region_availability ?? product.region ?? ''
		)
			.trim()
			.toUpperCase();

		if (avail === `${oppCode}_ONLY` || avail === oppCode) return false;
		if (avail === `${code}_ONLY` || avail === code) return true;

		const offer = product.offers?.[code] ?? null;
		const hasOffer = offer != null && (offer.price != null || Boolean(offer.amazon_url));
		if (hasOffer) return true;

		if (product.offers && typeof product.offers === 'object') {
			const oppOffer = product.offers[oppCode];
			const hasOppOffer =
				oppOffer != null && (oppOffer.price != null || Boolean(oppOffer.amazon_url));
			if (hasOppOffer) return false;
		}

		return true;
	}

	let regionProducts = $derived(products.filter((p) => productMatchesRegion(p, activeRegion)));

	let heroFeatured = $derived(regionProducts[0] ?? null);
	let spotlightProduct = $derived(regionProducts[1] ?? regionProducts[0] ?? null);

	function normText(v) {
		return String(v ?? '')
			.toLowerCase()
			.replace(/[-_]+/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
	}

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

	let breadcrumbNodes = $derived.by(() => {
		const trail = [];
		let nodes = categoryTree;
		for (const key of selectedPath) {
			const needle = String(key).toLowerCase();
			const match = nodes.find(
				(n) => n._key.toLowerCase() === needle || n._slug === needle
			);
			if (!match) break;
			trail.push(match);
			nodes = match._subs ?? [];
		}
		return trail;
	});

	let activeCategoryNode = $derived(
		breadcrumbNodes.length > 0 ? breadcrumbNodes[breadcrumbNodes.length - 1] : null
	);

	let drawerParentNode = $derived.by(() => {
		if (!activeCategoryNode) return null;
		if (activeCategoryNode._subs?.length) return activeCategoryNode;
		return breadcrumbNodes.length > 1
			? breadcrumbNodes[breadcrumbNodes.length - 2]
			: null;
	});

	let subQuery = $derived(normText(subSearch));

	let drawerItems = $derived.by(() => {
		const subs = drawerParentNode?._subs ?? [];
		if (!subQuery) return subs;
		return subs.filter((s) => {
			const nameMatch = normText(s.name).includes(subQuery);
			const slugMatch = normText(s.slug).includes(subQuery);
			return nameMatch || slugMatch;
		});
	});

	let visibleDrawerItems = $derived.by(() => {
		if (subQuery || showAllSubs || drawerItems.length <= 7) {
			return drawerItems;
		}
		return drawerItems.slice(0, 6);
	});

	function collectDescendantKeys(node, out = new Set()) {
		if (!node) return out;
		if (node._key) out.add(String(node._key).toLowerCase());
		if (node._slug) out.add(String(node._slug).toLowerCase());
		if (node.id != null) out.add(String(node.id).toLowerCase());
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
		regionProducts.filter((p) => {
			if (activeCategoryNode) {
				if (!productMatchesNode(p, activeCategoryNode)) return false;
			} else if (selectedPath.length > 0) {
				const lastKey = String(selectedPath[selectedPath.length - 1]).toLowerCase();
				const matched = [p.category_id, p.category_slug, p.subcategory_id, p.subcategory_slug].some(
					(v) => v != null && String(v).toLowerCase() === lastKey
				);
				if (!matched) return false;
			}

			const q = normText(searchQuery);
			if (!q) return true;

			const haystack = normText(
				`${p.title || ''} ${p.brand || ''} ${p.summary || ''} ${p.category_name || ''} ${p.parent_category_name || ''} ${p.subcategory_name || ''} ${(p.skin_types || []).join(' ')} ${(p.actives || []).join(' ')} ${(p.concerns || []).join(' ')}`
			);
			return haystack.includes(q);
		})
	);

	let totalPages = $derived(Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE)));

	$effect(() => {
		const _pathKey = selectedPath.join('/');
		const _q = searchQuery;
		const _reg = activeRegion;
		void _pathKey;
		void _q;
		void _reg;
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

	function selectRoot(key) {
		showAllSubs = false;
		subSearch = '';
		selectedPath = key === 'all' ? [] : [key];
		currentPage = 1;
	}

	function findPathToKey(nodes, targetKey) {
		for (const n of nodes) {
			if (n._key === targetKey) return [n._key];
			if (n._subs?.length) {
				const childPath = findPathToKey(n._subs, targetKey);
				if (childPath) return [n._key, ...childPath];
			}
		}
		return null;
	}

	function selectNode(node) {
		showAllSubs = false;
		subSearch = '';
		selectedPath = findPathToKey(categoryTree, node._key) ?? [node._key];
		currentPage = 1;
	}

	function stepBackToParent() {
		showAllSubs = false;
		subSearch = '';
		selectedPath = selectedPath.slice(0, -1);
		currentPage = 1;
	}

	function toggleSave(id) {
		const next = new Set(savedIds);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		savedIds = next;
	}

	function resetFilters() {
		selectedPath = [];
		localSearch = '';
		showAllSubs = false;
		subSearch = '';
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

			<div class="relative w-full sm:w-72">
				<input
					type="text"
					value={localSearch}
					oninput={(e) => {
						localSearch = e.currentTarget.value;
						currentPage = 1;
					}}
					placeholder={urlQuery ? `Searching: ${urlQuery}` : 'Filter by name, brand, active...'}
					class="glass-panel w-full rounded-2xl px-4 py-2.5 pr-9 text-sm text-[#eef2ec] placeholder-[#9aa696]/75 outline-none"
				/>
				{#if localSearch}
					<button
						type="button"
						aria-label="Clear search"
						onclick={() => {
							localSearch = '';
							currentPage = 1;
						}}
						class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#9aa696] hover:text-[#eef2ec]"
					>
						×
					</button>
				{/if}
			</div>
		</div>

		<!-- Row 1: Root Categories (single-row) -->
		<div class="flex items-center gap-2 overflow-x-auto py-1.5 md:gap-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
			<button
				type="button"
				onclick={() => selectRoot('all')}
				class="glass-chip shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition"
				class:glass-chip--active-main={selectedPath.length === 0}
			>
				All
			</button>

			{#each categoryTree as cat (cat._key)}
				<button
					type="button"
					onclick={() => selectRoot(cat._key)}
					class="glass-chip shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium capitalize transition"
					class:glass-chip--active-main={breadcrumbNodes[0]?._key === cat._key}
				>
					{String(cat.name || '').toLowerCase()}
				</button>
			{/each}

			{#if selectedPath.length > 0 || searchQuery}
				<button
					type="button"
					onclick={resetFilters}
					class="glass-chip glass-chip--reset shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs transition"
				>
					Reset
				</button>
			{/if}
		</div>

		<!-- Row 2: Compact Breadcrumb + Adaptive Sub-Category Drawer -->
		{#if drawerParentNode}
			<div class="glass-sub-rail space-y-2.5 rounded-3xl p-3 sm:px-4 sm:py-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<nav aria-label="Category breadcrumb" class="flex flex-wrap items-center gap-1.5 text-xs">
						{#if breadcrumbNodes.length > 1}
							<button
								type="button"
								onclick={stepBackToParent}
								class="glass-chip glass-chip--sub rounded-full px-2.5 py-0.5 text-[11px] font-medium"
							>
								← Back
							</button>
						{/if}
						{#each breadcrumbNodes as crumb, i (crumb._key)}
							{#if i > 0}<span class="text-[#9aa696]/60">/</span>{/if}
							<button
								type="button"
								onclick={() => selectNode(crumb)}
								class="capitalize transition hover:text-[#eef2ec]"
								class:font-bold={activeCategoryNode?._key === crumb._key}
								class:text-[#eef2ec]={activeCategoryNode?._key === crumb._key}
								class:text-[#9aa696]={activeCategoryNode?._key !== crumb._key}
							>
								{String(crumb.name || '').toLowerCase()}
							</button>
						{/each}
					</nav>

					{#if (drawerParentNode._subs?.length ?? 0) > 6}
						<div class="relative flex items-center">
							<input
								type="text"
								value={subSearch}
								oninput={(e) => {
									subSearch = e.currentTarget.value;
								}}
								onkeydown={(e) => {
									if (e.key === 'Escape') subSearch = '';
								}}
								placeholder="Filter sub-categories..."
								class="w-48 min-w-0 rounded-full border border-[#e2ebde]/20 bg-black/35 py-1 pl-3 pr-7 text-[11px] text-[#eef2ec] placeholder-[#9aa696]/70 outline-none focus:border-[#cce0be]/60"
							/>
							{#if subSearch}
								<button
									type="button"
									aria-label="Clear sub-category filter"
									onclick={() => (subSearch = '')}
									class="absolute right-2.5 text-xs text-[#9aa696] hover:text-[#eef2ec]"
								>
									×
								</button>
							{/if}
						</div>
					{/if}
				</div>

				<div class="flex flex-wrap items-center gap-1.5">
					<button
						type="button"
						onclick={() => selectNode(drawerParentNode)}
						class="glass-chip glass-chip--sub rounded-full px-3 py-1 text-[11px] font-medium transition"
						class:glass-chip--active-sub={activeCategoryNode?._key === drawerParentNode._key}
					>
						All {String(drawerParentNode.name || '').toLowerCase()}
					</button>

					{#each visibleDrawerItems as sub (sub._key)}
						<button
							type="button"
							onclick={() => selectNode(sub)}
							class="glass-chip glass-chip--sub rounded-full px-3 py-1 text-[11px] font-medium capitalize transition"
							class:glass-chip--active-sub={activeCategoryNode?._key === sub._key}
						>
							{String(sub.name || '').toLowerCase()}
							{#if sub._subs?.length}
								<span class="ml-1 opacity-65">›</span>
							{/if}
						</button>
					{/each}

					{#if drawerItems.length === 0 && subQuery}
						<span class="px-2 py-1 text-[11px] text-[#9aa696]">
							No sub-categories match “{subSearch}”
						</span>
					{/if}

					{#if !subQuery && drawerItems.length > 7}
						<button
							type="button"
							onclick={() => (showAllSubs = !showAllSubs)}
							class="rounded-full border border-dashed border-[#e2ebde]/25 px-3 py-1 text-[11px] font-medium text-[#b4c2b0] transition hover:text-[#eef2ec]"
						>
							{showAllSubs ? 'Show less' : `+${drawerItems.length - 6} more`}
						</button>
					{/if}
				</div>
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