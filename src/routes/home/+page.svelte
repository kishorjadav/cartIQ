<script>
	import { onDestroy } from 'svelte';
	import { goto, beforeNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { region as regionStore } from '$lib/region.js';
	import Carousel from '$lib/components/Carousel.svelte';
	import EditorialCard from '$lib/components/EditorialCard.svelte';
	import CategoryArchCard from '$lib/components/CategoryArchCard.svelte';
	import { FALLBACK_PRODUCT_IMAGE, getProductHref } from '$lib/catalog/productCard.js';

	let { data } = $props();

	const EDITORIAL_BATCH_SIZE = 8;

	let visibleEditorialCount = $state(EDITORIAL_BATCH_SIZE);
	let categoryPath = $state([]);
	let sentinelEl = $state(null);
	let bag = $state([]);
	let toast = $state('');
	let toastTimer;
	let lastSyncKey = '';

	const activeRegion = $derived(
		$regionStore === 'US' ? 'US' : page.url.searchParams.get('region') === 'US' ? 'US' : 'IN'
	);
	const activeCategory = $derived(
		page.url.searchParams.get('category') || data?.filters?.category || 'all'
	);
	const searchQuery = $derived((page.url.searchParams.get('q') || data?.filters?.q || '').trim());

	function clearOverflowLocks() {
		if (typeof document === 'undefined') return;
		document.body.style.overflow = '';
		document.documentElement.style.overflow = '';
	}

	$effect(() => {
		clearOverflowLocks();
	});

	beforeNavigate(() => {
		clearOverflowLocks();
	});

	const rawProducts = $derived(Array.isArray(data?.products) ? data.products : []);
	const categories = $derived(Array.isArray(data?.categories) ? data.categories : []);

	function normalizeSlug(val) {
		return String(val ?? '').trim().replace(/^\/+/, '').toLowerCase();
	}

	function resolveCategoryId(ref) {
		if (!ref || ref === 'all') return null;
		const target = normalizeSlug(ref);
		const match = categories.find(
			(c) =>
				String(c.id).toLowerCase() === target ||
				normalizeSlug(c.slug) === target ||
				String(c.name ?? '').trim().toLowerCase() === target
		);
		return match ? String(match.id) : String(ref);
	}

	$effect(() => {
		const rootId = resolveCategoryId(activeCategory);
		const syncKey = `${rootId ?? 'all'}::${searchQuery}`;
		if (syncKey === lastSyncKey) return;
		lastSyncKey = syncKey;
		categoryPath = rootId ? [rootId] : [];
		visibleEditorialCount = EDITORIAL_BATCH_SIZE;
	});

	function collectDescendantMatchSet(rootId) {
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

		const matchers = new Set([...ids].map((id) => id.toLowerCase()));
		for (const c of categories) {
			if (!ids.has(String(c.id))) continue;
			if (c.slug) matchers.add(normalizeSlug(c.slug));
			if (c.name) matchers.add(String(c.name).trim().toLowerCase());
		}
		return matchers;
	}

	function productMatchesCategorySet(p, matchers) {
		const candidates = [
			p?.category_id,
			p?.subcategory_id,
			p?.sub_category_id,
			p?.category_slug,
			p?.subcategory_slug,
			p?.category_name,
			p?.subcategory_name,
			...(Array.isArray(p?.category_ids) ? p.category_ids : [])
		];
		return candidates.some((val) => {
			if (val == null || val === '') return false;
			return matchers.has(normalizeSlug(val));
		});
	}

	function resolveImage(product) {
		return (
			product?.thumbnail_url ||
			product?.gallery?.[0]?.url ||
			product?.variants?.[0]?.image_url ||
			product?.image ||
			FALLBACK_PRODUCT_IMAGE
		);
	}

	function resolveSubcategoryImage(sub, matchingProducts) {
		const direct =
			sub?.image_url ||
			sub?.thumbnail_url ||
			sub?.image ||
			sub?.icon_url ||
			'';
		if (String(direct).trim()) return String(direct).trim();
		if (matchingProducts.length > 0) return resolveImage(matchingProducts[0]);
		return FALLBACK_PRODUCT_IMAGE;
	}

	const currentNodeId = $derived(
		categoryPath.length > 0 ? categoryPath[categoryPath.length - 1] : null
	);

	const breadcrumbNodes = $derived.by(() =>
		categoryPath
			.map((id) => categories.find((c) => String(c.id) === String(id)))
			.filter(Boolean)
	);

	const shelfParentNode = $derived.by(() => {
		if (!currentNodeId) return null;
		const parentKey = String(currentNodeId);
		const hasDirectChildren = categories.some(
			(c) => c.parent_id != null && String(c.parent_id) === parentKey
		);
		if (hasDirectChildren) {
			return categories.find((c) => String(c.id) === parentKey) ?? null;
		}
		if (categoryPath.length > 1) {
			const fallbackKey = String(categoryPath[categoryPath.length - 2]);
			return categories.find((c) => String(c.id) === fallbackKey) ?? null;
		}
		return null;
	});

	const subcategories = $derived.by(() => {
		if (!shelfParentNode) return [];
		const parentKey = String(shelfParentNode.id);
		return categories
			.filter((c) => c.parent_id != null && String(c.parent_id) === parentKey)
			.map((c) => {
				const matchers = collectDescendantMatchSet(c.id);
				const matchingProducts = rawProducts.filter((p) =>
					productMatchesCategorySet(p, matchers)
				);
				const hasChildren = categories.some(
					(child) => child.parent_id != null && String(child.parent_id) === String(c.id)
				);
				return {
					...c,
					count: matchingProducts.length,
					hasChildren,
					image: resolveSubcategoryImage(c, matchingProducts)
				};
			});
	});

	const allHeroImage = $derived.by(() => {
		const nodeImg =
			shelfParentNode?.image_url ||
			shelfParentNode?.thumbnail_url ||
			shelfParentNode?.image ||
			'';
		if (String(nodeImg).trim()) return String(nodeImg).trim();
		const fromSubWithProducts = subcategories.find((s) => s.count > 0)?.image;
		if (fromSubWithProducts) return fromSubWithProducts;
		return subcategories[0]?.image || FALLBACK_PRODUCT_IMAGE;
	});

	const products = $derived.by(() => {
		const q = searchQuery.toLowerCase();
		const allowedMatchers = currentNodeId ? collectDescendantMatchSet(currentNodeId) : null;

		return rawProducts.filter((p) => {
			if (allowedMatchers && !productMatchesCategorySet(p, allowedMatchers)) return false;
			if (!q) return true;
			const hay = `${p.title ?? ''} ${p.slug ?? ''} ${p.sku ?? ''} ${p.category_name ?? ''} ${p.subcategory_name ?? ''} ${p.summary ?? ''}`.toLowerCase();
			return hay.includes(q);
		});
	});

	const renderedEditorial = $derived(products.slice(0, visibleEditorialCount));
	const hasMoreEditorial = $derived(visibleEditorialCount < products.length);

	function formatPrice(product) {
		const prices = product?.prices && typeof product.prices === 'object' ? product.prices : {};
		if (activeRegion === 'US' && prices.US != null) {
			return `$${Number(prices.US).toLocaleString('en-US')}`;
		}
		if (prices.IN != null) {
			return `₹${Number(prices.IN).toLocaleString('en-IN')}`;
		}
		if (prices.US != null) {
			return `$${Number(prices.US).toLocaleString('en-US')}`;
		}
		return '';
	}

	$effect(() => {
		if (!sentinelEl || !hasMoreEditorial || typeof IntersectionObserver === 'undefined') {
			return;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) {
					visibleEditorialCount = Math.min(
						products.length,
						visibleEditorialCount + EDITORIAL_BATCH_SIZE
					);
				}
			},
			{ rootMargin: '240px 0px' }
		);
		observer.observe(sentinelEl);
		return () => observer.disconnect();
	});

	onDestroy(() => {
		clearTimeout(toastTimer);
	});

	function pushToast(msg) {
		toast = msg;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => {
			toast = '';
		}, 2200);
	}

	function openProductDetail(item) {
		const href = getProductHref(item);
		if (href) goto(href);
	}

	function handleQuickAdd(item) {
		bag = [...bag, item];
		pushToast(`Added ${item?.title ?? 'item'} · Bag: ${bag.length}`);
	}

	function resetToShelfRoot() {
		if (shelfParentNode) {
			const rootId = resolveCategoryId(activeCategory);
			const shelfId = String(shelfParentNode.id);
			categoryPath = rootId && rootId !== shelfId ? [rootId, shelfId] : [shelfId];
		} else {
			const rootId = resolveCategoryId(activeCategory);
			categoryPath = rootId ? [rootId] : [];
		}
		visibleEditorialCount = EDITORIAL_BATCH_SIZE;
	}

	function selectSubcategory(sub) {
		const subId = String(sub.id);
		if (shelfParentNode) {
			const rootId = resolveCategoryId(activeCategory);
			const shelfId = String(shelfParentNode.id);
			categoryPath =
				rootId && rootId !== shelfId ? [rootId, shelfId, subId] : [shelfId, subId];
		} else if (sub.hasChildren) {
			categoryPath = [...categoryPath, subId];
		} else {
			categoryPath = [String(sub.parent_id), subId];
		}
		visibleEditorialCount = EDITORIAL_BATCH_SIZE;
	}

	function stepBackTo(index) {
		categoryPath = categoryPath.slice(0, index + 1);
		visibleEditorialCount = EDITORIAL_BATCH_SIZE;
	}
</script>

<Carousel />

<section class="w-full bg-[#FAF5EE] px-2.5 py-6 text-[#1E251A] md:px-10 md:py-10 lg:px-14">
	{#if toast}
		<div
			class="fixed right-5 top-28 z-50 rounded-full bg-[#2E3B29] px-4 py-2 text-xs font-medium text-[#FAF5EE] shadow-[0_12px_28px_rgba(30,37,26,0.25)]"
		>
			{toast}
		</div>
	{/if}

	{#if data?.dbError}
		<div
			class="mx-auto mb-6 max-w-[1160px] rounded-2xl bg-[#D6AF91]/25 px-4 py-3 text-xs font-medium text-[#1E251A] shadow-[0_4px_16px_rgba(30,37,26,0.06)]"
		>
			DB Error: {data.dbError}
		</div>
	{/if}

	<div
		class="mx-auto max-w-[1440px] px-0 pt-2 pb-[calc(5.5rem+env(safe-area-inset-bottom))] scroll-pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:px-10 md:pb-14 md:scroll-pb-14"
	>
		<div id="catalog" class="rounded-[22px] bg-[#FFFFFF] p-3 shadow-[0_14px_40px_-18px_rgba(30,37,26,0.08)] sm:rounded-[28px] sm:p-7 md:p-9">
			<header class="mb-5 flex flex-col gap-3 border-b border-[#1E251A]/[0.07] pb-4 sm:mb-6 sm:pb-5 sm:flex-row sm:items-end sm:justify-between">
				<div class="space-y-1">
					<div class="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#4E5C46]">
						<span class="inline-block h-1.5 w-1.5 rounded-full bg-[#D3A25D]"></span>
						<span>The Order Loft</span>
					</div>
					<h2 class="text-[2rem] font-semibold leading-none tracking-[-0.03em] text-[#1E251A] md:text-[2.45rem]">
						Keepsakes <span class="font-normal text-[#4E5C46]">&amp; Editions</span>
					</h2>
				</div>

				<div class="flex items-center gap-2.5 text-[11px] text-[#4E5C46]">
					<span class="rounded-full bg-[#FAF5EE] px-3 py-1 font-medium text-[#2E3B29]">
						{activeRegion === 'US' ? 'USD · Global' : 'INR · India'}
					</span>
					<span class="rounded-full bg-[#E9E3D6]/70 px-3 py-1 font-semibold tabular-nums text-[#1E251A]">
						{products.length} {products.length === 1 ? 'piece' : 'pieces'}
					</span>
				</div>
			</header>

			{#if breadcrumbNodes.length > 1 || subcategories.length > 0}
				<div class="mb-6 space-y-3 rounded-2xl bg-[#FAF5EE] p-3.5 sm:mb-8 sm:p-5">
					{#if breadcrumbNodes.length > 1}
						<nav aria-label="Category trail" class="flex flex-wrap items-center gap-1.5 text-xs text-[#4E5C46]">
							{#each breadcrumbNodes as node, idx (node.id)}
								{#if idx > 0}
									<span class="text-[#1E251A]/25">/</span>
								{/if}
								{#if idx < breadcrumbNodes.length - 1}
									<button
										type="button"
										onclick={() => stepBackTo(idx)}
										class="cursor-pointer rounded-full px-2 py-0.5 font-medium transition hover:bg-[#E9E3D6] hover:text-[#1E251A]"
									>
										{node.name}
									</button>
								{:else}
									<span class="px-1.5 py-0.5 font-semibold text-[#2E3B29]">{node.name}</span>
								{/if}
							{/each}
						</nav>
					{/if}

					{#if subcategories.length > 0}
						<div class="flex items-center justify-between gap-3">
							<h3 class="text-sm font-semibold tracking-[-0.015em] capitalize text-[#1E251A] sm:text-base">
								Shop by {shelfParentNode?.name ?? 'category'}
							</h3>

							<div class="flex items-center gap-3">
								{#if categoryPath.length > 2}
									{@const rootNode = breadcrumbNodes[0]}
									<button
										type="button"
										onclick={() => stepBackTo(0)}
										class="cursor-pointer rounded-full bg-[#FFFFFF] px-3 py-1 text-xs font-medium text-[#2E3B29] shadow-[0_1px_6px_rgba(30,37,26,0.05)] transition hover:bg-[#2E3B29] hover:text-[#FAF5EE]"
									>
										↑ {rootNode?.name ?? 'Fashion'}
									</button>
								{/if}

								{#if shelfParentNode && String(currentNodeId) !== String(shelfParentNode.id)}
									<button
										type="button"
										onclick={resetToShelfRoot}
										class="cursor-pointer text-xs font-medium text-[#4E5C46] underline decoration-[#D6AF91] decoration-2 underline-offset-4 hover:text-[#2E3B29]"
									>
										Show all
									</button>
								{/if}
							</div>
						</div>

						<div
							class="no-scrollbar flex gap-3 overflow-x-auto pt-2 pb-2 sm:gap-4"
							role="tablist"
							aria-label="Subcategories"
						>
							<CategoryArchCard
								label="All"
								badge="All"
								image={allHeroImage}
								index={0}
								active={shelfParentNode ? String(currentNodeId) === String(shelfParentNode.id) : true}
								onSelect={resetToShelfRoot}
							/>

							{#each subcategories as sub, i (sub.id ?? `${i}-${sub.slug ?? sub.name}`)}
								<CategoryArchCard
									label={sub.name ?? sub.title ?? sub.label}
									count={sub.count}
									image={sub.image}
									index={i + 1}
									active={String(currentNodeId) === String(sub.id)}
									onSelect={() => selectSubcategory(sub)}
								/>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if products.length === 0}
				<div
					class="flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#FAF5EE] p-8 text-center text-sm text-[#4E5C46]"
				>
					<p class="font-medium text-[#1E251A]">No active products match your search or category.</p>
					<div class="flex flex-wrap items-center justify-center gap-2">
						{#if categoryPath.length > 1}
							<button
								type="button"
								onclick={() => stepBackTo(categoryPath.length - 2)}
								class="cursor-pointer rounded-full bg-[#2E3B29] px-4 py-1.5 text-xs font-medium text-[#FAF5EE] transition hover:bg-[#4E5C46]"
							>
								← Back to {breadcrumbNodes[breadcrumbNodes.length - 2]?.name ?? 'parent'}
							</button>
						{/if}
						{#if categoryPath.length > 2}
							<button
								type="button"
								onclick={() => stepBackTo(0)}
								class="cursor-pointer rounded-full bg-[#FFFFFF] px-4 py-1.5 text-xs font-medium text-[#1E251A] shadow-[0_1px_6px_rgba(30,37,26,0.06)] transition hover:bg-[#E9E3D6]"
							>
								↑ Back to {breadcrumbNodes[0]?.name ?? 'Fashion'}
							</button>
						{/if}
						<button
							type="button"
							onclick={resetToShelfRoot}
							class="cursor-pointer rounded-full bg-[#FFFFFF] px-4 py-1.5 text-xs font-medium text-[#1E251A] shadow-[0_1px_6px_rgba(30,37,26,0.06)] transition hover:bg-[#E9E3D6]"
						>
							Show all
						</button>
					</div>
				</div>
			{:else}
				<div class="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
					{#each renderedEditorial as product, i (product.id ?? `${i}-${product.slug ?? product.href}`)}
						<EditorialCard
							item={product}
							product={product}
							title={product.title}
							subtitle={product.summary || product.category_name || 'The Order Loft'}
							image={resolveImage(product)}
							alt={product.thumbnail_alt || product.title}
							price={formatPrice(product)}
							href={getProductHref(product)}
							onSelect={() => openProductDetail(product)}
							onQuickAdd={() => handleQuickAdd(product)}
						/>
					{/each}
				</div>

				{#if hasMoreEditorial}
					<div
						bind:this={sentinelEl}
						class="mt-8 flex flex-col items-center justify-center gap-2.5 border-t border-[#1E251A]/[0.07] pt-6 text-xs text-[#4E5C46]"
					>
						<span class="tabular-nums">
							Showing {renderedEditorial.length} of {products.length} — scroll for more
						</span>
						<button
							type="button"
							onclick={() => {
								visibleEditorialCount = Math.min(
									products.length,
									visibleEditorialCount + EDITORIAL_BATCH_SIZE
								);
							}}
							class="cursor-pointer rounded-full bg-[#2E3B29] px-5 py-2 font-semibold text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.18)] transition hover:bg-[#4E5C46]"
						>
							Load more
						</button>
					</div>
				{/if}
			{/if}
		</div>
	</div>
</section>

<style>
	.no-scrollbar {
		-ms-overflow-style: none;
		scrollbar-width: none;
	}
	.no-scrollbar::-webkit-scrollbar {
		display: none;
	}
</style>