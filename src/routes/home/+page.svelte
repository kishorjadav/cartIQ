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

<section class="w-full bg-[#F7F3EE] px-5 py-10 text-[#1C1E1B] md:px-10 lg:px-14">
	{#if toast}
		<div
			class="fixed right-5 top-28 z-50 rounded-full bg-[#1C1E1B] px-4 py-2 text-xs text-white shadow-lg"
		>
			{toast}
		</div>
	{/if}

	{#if data?.dbError}
		<div
			class="mx-auto mb-6 max-w-[1160px] rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800"
		>
			DB Error: {data.dbError}
		</div>
	{/if}

	<div
		class="mx-auto max-w-[1440px] px-1 pt-2 pb-[calc(5.5rem+env(safe-area-inset-bottom))] scroll-pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:px-10 md:pb-14 md:scroll-pb-14"
	>
		<div id="catalog" class="border-t border-black/10 pt-9">
			<header class="mb-6 flex flex-col gap-3 border-b border-black/8 pb-5 sm:flex-row sm:items-end sm:justify-between">
				<div class="space-y-1">
					<div class="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#1C1E1B]/55">
						<span class="inline-block h-1.5 w-1.5 rounded-full bg-[#1C1E1B]"></span>
						<span>The order loft</span>
					</div>
					<h2 class="font-serif text-[2rem] font-normal leading-none tracking-[-0.025em] md:text-[2.5rem]">
						Keepsakes <span class="italic text-[#1C1E1B]/70">&amp; Editions</span>
					</h2>
				</div>

				<div class="flex items-center gap-2.5 text-[11px] text-[#1C1E1B]/60">
					<span class="rounded-full border border-black/10 bg-[#EFEAE3] px-3 py-1 font-medium text-[#1C1E1B]/80">
						{activeRegion === 'US' ? 'USD · Global' : 'INR · India'}
					</span>
					<span class="tabular-nums">
						{products.length} {products.length === 1 ? 'piece' : 'pieces'}
					</span>
				</div>
			</header>

			{#if breadcrumbNodes.length > 1 || subcategories.length > 0}
				<div class="mb-8 space-y-3">
					{#if breadcrumbNodes.length > 1}
						<nav aria-label="Category trail" class="flex flex-wrap items-center gap-1.5 text-xs text-[#1C1E1B]/60">
							{#each breadcrumbNodes as node, idx (node.id)}
								{#if idx > 0}
									<span>/</span>
								{/if}
								{#if idx < breadcrumbNodes.length - 1}
									<button
										type="button"
										onclick={() => stepBackTo(idx)}
										class="cursor-pointer rounded-full px-2 py-0.5 font-medium transition hover:bg-black/5 hover:text-[#1C1E1B]"
									>
										{node.name}
									</button>
								{:else}
									<span class="px-1.5 py-0.5 font-semibold text-[#1C1E1B]">{node.name}</span>
								{/if}
							{/each}
						</nav>
					{/if}

					{#if subcategories.length > 0}
						<div class="flex items-center justify-between gap-3">
							<h3 class="text-sm font-semibold tracking-tight text-[#1C1E1B] sm:text-base">
								Shop by {shelfParentNode?.name ?? 'category'}
							</h3>

							<div class="flex items-center gap-3">
								{#if categoryPath.length > 2}
									{@const rootNode = breadcrumbNodes[0]}
									<button
										type="button"
										onclick={() => stepBackTo(0)}
										class="cursor-pointer rounded-full border border-black/15 bg-white/80 px-3 py-1 text-xs font-medium text-[#1C1E1B] transition hover:bg-[#1C1E1B] hover:text-[#F7F3EE]"
									>
										↑ {rootNode?.name ?? 'Fashion'}
									</button>
								{/if}

								{#if shelfParentNode && String(currentNodeId) !== String(shelfParentNode.id)}
									<button
										type="button"
										onclick={resetToShelfRoot}
										class="cursor-pointer text-xs font-medium text-[#1C1E1B]/65 hover:text-[#1C1E1B] hover:underline"
									>
										Show all
									</button>
								{/if}
							</div>
						</div>

						<div
							class="flex gap-3 overflow-x-auto pt-2 pb-3 sm:gap-4"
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
					class="flex flex-col items-center justify-center gap-3 rounded-2xl border border-black/10 bg-white/70 p-8 text-center text-sm text-[#1C1E1B]/70"
				>
					<p>No active products match your search or category.</p>
					<div class="flex flex-wrap items-center justify-center gap-2">
						{#if categoryPath.length > 1}
							<button
								type="button"
								onclick={() => stepBackTo(categoryPath.length - 2)}
								class="cursor-pointer rounded-full bg-[#1C1E1B] px-4 py-1.5 text-xs font-medium text-[#F7F3EE] transition hover:bg-[#1C1E1B]/85"
							>
								← Back to {breadcrumbNodes[breadcrumbNodes.length - 2]?.name ?? 'parent'}
							</button>
						{/if}
						{#if categoryPath.length > 2}
							<button
								type="button"
								onclick={() => stepBackTo(0)}
								class="cursor-pointer rounded-full border border-black/15 bg-white px-4 py-1.5 text-xs font-medium text-[#1C1E1B] transition hover:bg-black/5"
							>
								↑ Back to {breadcrumbNodes[0]?.name ?? 'Fashion'}
							</button>
						{/if}
						<button
							type="button"
							onclick={resetToShelfRoot}
							class="cursor-pointer rounded-full border border-black/15 bg-white px-4 py-1.5 text-xs font-medium text-[#1C1E1B] transition hover:bg-black/5"
						>
							Show all
						</button>
					</div>
				</div>
			{:else}
				<div class="grid grid-cols-2 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{#each renderedEditorial as product, i (product.id ?? `${i}-${product.slug ?? product.href}`)}
						<EditorialCard
							item={product}
							product={product}
							title={product.title}
							subtitle={product.summary || product.category_name || 'The order loft'}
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
						class="mt-8 flex flex-col items-center justify-center gap-2 py-3 text-xs text-[#1C1E1B]/65"
					>
						<span>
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
							class="rounded-full border border-black/15 bg-white px-4 py-1.5 font-medium text-[#1C1E1B] transition hover:bg-[#1C1E1B] hover:text-white"
						>
							Load more
						</button>
					</div>
				{/if}
			{/if}
		</div>
	</div>
</section>