<script>
	import { onDestroy } from 'svelte';
	import { goto, beforeNavigate, afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { region as regionStore } from '$lib/region.js';
	import Carousel from '$lib/components/Carousel.svelte';
	import EditorialCard from '$lib/components/EditorialCard.svelte';
	import { FALLBACK_PRODUCT_IMAGE, getProductHref } from '$lib/catalog/productCard.js';

	let { data } = $props();

	const EDITORIAL_BATCH_SIZE = 8;

	let visibleEditorialCount = $state(EDITORIAL_BATCH_SIZE);
	let categoryPath = $state([]);
	let sentinelEl = $state(null);
	let railEl = $state(null);
	let canScrollLeft = $state(false);
	let canScrollRight = $state(false);
	let gridPulseKey = $state(0);
	let isRailPaused = $state(false);
	let prefersReducedMotion = $state(false);
	let bag = $state([]);
	let toast = $state('');
	let toastTimer;
	let resumeTimer;
	let lastSyncKey = '';
	let railDir = 1;
	let railHoldUntil = 0;
	let isAutoScrolling = false;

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

	afterNavigate(({ to }) => {
		if (!to) return;
		const urlCat = to.url.searchParams.get('category');
		const urlQ = (to.url.searchParams.get('q') || '').trim();
		if (!urlCat && !urlQ) {
			categoryPath = [];
			lastSyncKey = 'all::';
			visibleEditorialCount = EDITORIAL_BATCH_SIZE;
			gridPulseKey += 1;
		}
	});

	$effect(() => {
		if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		prefersReducedMotion = mq.matches;
		const onChange = () => {
			prefersReducedMotion = mq.matches;
		};
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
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
		gridPulseKey += 1;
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

	const isAllActive = $derived(
		shelfParentNode ? String(currentNodeId) === String(shelfParentNode.id) : true
	);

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
	const hasRailOverflow = $derived(canScrollLeft || canScrollRight);

	function updateRailMetrics() {
		if (!railEl) return;
		const { scrollLeft, scrollWidth, clientWidth } = railEl;
		const nextLeft = scrollLeft > 4;
		const nextRight = scrollWidth - clientWidth - scrollLeft > 4;
		if (nextLeft !== canScrollLeft) canScrollLeft = nextLeft;
		if (nextRight !== canScrollRight) canScrollRight = nextRight;
	}

	function pauseAutoScroll(delayMs = 2600) {
		isRailPaused = true;
		isAutoScrolling = false;
		if (railEl) railEl.removeAttribute('data-auto-scroll');
		clearTimeout(resumeTimer);
		if (delayMs > 0) {
			resumeTimer = setTimeout(() => {
				isRailPaused = false;
			}, delayMs);
		}
	}

	function resumeAutoScrollSoon(delayMs = 900) {
		clearTimeout(resumeTimer);
		resumeTimer = setTimeout(() => {
			isRailPaused = false;
		}, delayMs);
	}

	function scrollRailBy(direction) {
		if (!railEl) return;
		railDir = direction;
		railHoldUntil = performance.now() + 1200;
		pauseAutoScroll(3500);
		railEl.scrollBy({ left: direction * 360, behavior: 'smooth' });
	}

	$effect(() => {
		const _len = subcategories.length;
		if (!railEl || typeof ResizeObserver === 'undefined') return;
		updateRailMetrics();
		const ro = new ResizeObserver(() => updateRailMetrics());
		ro.observe(railEl);
		return () => ro.disconnect();
	});

	$effect(() => {
		const count = subcategories.length;
		const el = railEl;
		if (!el || count < 2 || isRailPaused || prefersReducedMotion) {
			if (el) el.removeAttribute('data-auto-scroll');
			return;
		}

		let rafId = 0;
		let lastTime = performance.now();
		let virtualPos = el.scrollLeft;
		const speedPxPerSec = 32;

		const step = (now) => {
			const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
			lastTime = now;

			const maxScroll = el.scrollWidth - el.clientWidth;
			if (maxScroll <= 8) {
				el.removeAttribute('data-auto-scroll');
				rafId = requestAnimationFrame(step);
				return;
			}

			if (!isAutoScrolling && Math.abs(el.scrollLeft - virtualPos) > 2) {
				virtualPos = el.scrollLeft;
			}

			if (now < railHoldUntil) {
				el.removeAttribute('data-auto-scroll');
				isAutoScrolling = false;
				rafId = requestAnimationFrame(step);
				return;
			}

			el.setAttribute('data-auto-scroll', 'true');
			isAutoScrolling = true;

			virtualPos += railDir * speedPxPerSec * dt;

			if (virtualPos >= maxScroll) {
				virtualPos = maxScroll;
				railDir = -1;
				railHoldUntil = now + 900;
				isAutoScrolling = false;
				el.removeAttribute('data-auto-scroll');
			} else if (virtualPos <= 0) {
				virtualPos = 0;
				railDir = 1;
				railHoldUntil = now + 900;
				isAutoScrolling = false;
				el.removeAttribute('data-auto-scroll');
			}

			el.scrollLeft = virtualPos;

			const nextLeft = virtualPos > 4;
			const nextRight = maxScroll - virtualPos > 4;
			if (nextLeft !== canScrollLeft) canScrollLeft = nextLeft;
			if (nextRight !== canScrollRight) canScrollRight = nextRight;

			rafId = requestAnimationFrame(step);
		};

		rafId = requestAnimationFrame(step);
		return () => {
			cancelAnimationFrame(rafId);
			isAutoScrolling = false;
			el.removeAttribute('data-auto-scroll');
		};
	});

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
		clearTimeout(resumeTimer);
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

	function goToMainPage() {
		pauseAutoScroll(3000);
		categoryPath = [];
		lastSyncKey = 'all::';
		visibleEditorialCount = EDITORIAL_BATCH_SIZE;
		gridPulseKey += 1;

		if (page.url.searchParams.has('category') || page.url.searchParams.has('q')) {
			goto('/home', { replaceState: false, keepFocus: true, noScroll: true });
		}
	}

	function resetToShelfRoot() {
		pauseAutoScroll(3000);
		if (shelfParentNode) {
			const rootId = resolveCategoryId(activeCategory);
			const shelfId = String(shelfParentNode.id);
			categoryPath = rootId && rootId !== shelfId ? [rootId, shelfId] : [shelfId];
		} else {
			const rootId = resolveCategoryId(activeCategory);
			categoryPath = rootId ? [rootId] : [];
		}
		visibleEditorialCount = EDITORIAL_BATCH_SIZE;
		gridPulseKey += 1;
	}

	function selectSubcategory(sub) {
		pauseAutoScroll(3000);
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
		gridPulseKey += 1;
	}

	function stepBackTo(index) {
		categoryPath = categoryPath.slice(0, index + 1);
		visibleEditorialCount = EDITORIAL_BATCH_SIZE;
		gridPulseKey += 1;
	}
</script>

<Carousel />

<section class="w-full bg-[#FAF5EE] px-2.5 py-6 text-[#1E251A] md:px-10 md:py-10 lg:px-14">
	{#if toast}
		<div
			class="toast-pop fixed right-5 top-28 z-50 rounded-full bg-[#2E3B29] px-4 py-2 text-xs font-medium text-[#FAF5EE] shadow-[0_12px_28px_rgba(30,37,26,0.25)]"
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
		<div id="catalog" class="rounded-[22px] p-1 sm:rounded-[28px] sm:p-1">
			<header class="mb-5 flex flex-col gap-3 border-b border-[#1E251A]/[0.07] pb-4 sm:mb-6 sm:pb-5 sm:flex-row sm:items-end sm:justify-between">
				<div class="space-y-1">
					<div class="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#4E5C46]">
						<span class="inline-block h-1.5 w-1.5 rounded-full bg-[#D3A25D]"></span>
						<span>The Order Loft</span>
					</div>
					<h2 class="text-[2rem] font-semibold leading-none tracking-[-0.03em] text-[#1E251A] md:text-[2.45rem]">
						Curated <span class="font-normal text-[#4E5C46]">&amp; Picks</span>
					</h2>
				</div>

				<div class="flex flex-wrap items-center gap-2.5 text-[11px] text-[#4E5C46]">
					{#if breadcrumbNodes.length > 0 || searchQuery}
						<button
							type="button"
							onclick={goToMainPage}
							class="group inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#1E251A]/15 bg-[#FAF5EE]/90 px-3.5 py-1 font-medium text-[#2E3B29] transition hover:border-[#2E3B29] hover:bg-[#2E3B29] hover:text-[#FAF5EE] active:scale-[0.98]"
						>
							<svg class="h-3 w-3 transition-transform duration-200 group-hover:-translate-x-0.5" viewBox="0 0 12 12" fill="none" aria-hidden="true">
								<path d="M7.5 2.5L4 6L7.5 9.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
							<span>Main page</span>
						</button>
					{/if}
					<span class="rounded-full bg-[#FAF5EE] px-3 py-1 font-medium text-[#2E3B29] ring-1 ring-[#1E251A]/10">
						{activeRegion === 'US' ? 'USD · Global' : 'INR · India'}
					</span>
					<span class="rounded-full bg-[#E9E3D6]/80 px-3 py-1 font-semibold tabular-nums text-[#1E251A]">
						{products.length} {products.length === 1 ? 'piece' : 'pieces'}
					</span>
				</div>
			</header>

			{#if breadcrumbNodes.length > 1 || subcategories.length > 0}
				<div class="mb-8 space-y-4 sm:mb-10">
					{#if breadcrumbNodes.length > 1}
						<nav aria-label="Category trail" class="flex flex-wrap items-center gap-1.5 text-xs">
							<button
								type="button"
								onclick={goToMainPage}
								class="group inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E251A]/12 bg-[#FAF5EE] px-2.5 py-1 font-medium text-[#4E5C46] transition hover:border-[#2E3B29]/40 hover:text-[#1E251A] active:scale-[0.98]"
							>
								<svg class="h-3 w-3 text-[#D3A25D] transition-transform duration-200 group-hover:-translate-x-0.5" viewBox="0 0 12 12" fill="none" aria-hidden="true">
									<path d="M7.5 2.5L4 6L7.5 9.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
								</svg>
								<span>Main page</span>
							</button>

							{#each breadcrumbNodes as node, idx (node.id)}
								<svg class="h-3 w-3 text-[#1E251A]/25" viewBox="0 0 12 12" fill="none" aria-hidden="true">
									<path d="M4.5 2.5L8 6L4.5 9.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />
								</svg>

								{#if idx < breadcrumbNodes.length - 1}
									<button
										type="button"
										onclick={() => stepBackTo(idx)}
										class="group inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-medium text-[#4E5C46] underline decoration-[#D3A25D]/0 decoration-2 underline-offset-4 transition hover:bg-[#E9E3D6]/60 hover:text-[#1E251A] hover:decoration-[#D3A25D] active:scale-[0.98]"
									>
										<span>{node.name}</span>
									</button>
								{:else}
									<span class="inline-flex items-center gap-1.5 rounded-lg border border-[#2E3B29]/20 bg-[#E9E3D6]/85 px-2.5 py-1 font-semibold tracking-[-0.01em] text-[#2E3B29]">
										<span class="h-1.5 w-1.5 rounded-full bg-[#2E3B29]"></span>
										<span>{node.name}</span>
									</span>
								{/if}
							{/each}
						</nav>
					{/if}

					{#if subcategories.length > 0}
						<div class="flex items-center justify-between gap-3">
							<div class="flex items-center gap-2.5">
								<span class="h-4 w-[2px] rounded-full bg-[#D3A25D]"></span>
								<h3 class="text-sm font-semibold tracking-[-0.015em] capitalize text-[#1E251A] sm:text-base">
									Shop by {shelfParentNode?.name ?? 'category'}
								</h3>
							</div>

							<div class="flex items-center gap-2">
								{#if categoryPath.length > 2}
									{@const rootNode = breadcrumbNodes[0]}
									<button
										type="button"
										onclick={() => stepBackTo(0)}
										class="cursor-pointer rounded-full bg-white px-3 py-1 text-xs font-medium text-[#2E3B29] ring-1 ring-[#1E251A]/10 transition hover:bg-[#2E3B29] hover:text-[#FAF5EE] active:scale-95"
									>
										↑ {rootNode?.name ?? 'Fashion'}
									</button>
								{/if}

								{#if shelfParentNode && String(currentNodeId) !== String(shelfParentNode.id)}
									<button
										type="button"
										onclick={resetToShelfRoot}
										class="cursor-pointer text-xs font-medium text-[#4E5C46] underline decoration-[#D3A25D] decoration-2 underline-offset-4 transition hover:text-[#2E3B29]"
									>
										Show all
									</button>
								{/if}

								{#if hasRailOverflow}
									<div class="hidden items-center gap-1.5 sm:flex">
										<button
											type="button"
											aria-label="Scroll categories left"
											disabled={!canScrollLeft}
											onclick={() => scrollRailBy(-1)}
											class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-sm text-[#1E251A] ring-1 ring-[#1E251A]/10 transition hover:bg-[#2E3B29] hover:text-[#FAF5EE] active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
										>
											‹
										</button>
										<button
											type="button"
											aria-label="Scroll categories right"
											disabled={!canScrollRight}
											onclick={() => scrollRailBy(1)}
											class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-sm text-[#1E251A] ring-1 ring-[#1E251A]/10 transition hover:bg-[#2E3B29] hover:text-[#FAF5EE] active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
										>
											›
										</button>
									</div>
								{/if}
							</div>
						</div>

						<div
							class="relative -mx-3 px-3 sm:-mx-4 sm:px-4"
							onpointerenter={() => pauseAutoScroll(0)}
							onpointerleave={() => resumeAutoScrollSoon(900)}
							onfocusin={() => pauseAutoScroll(0)}
							onfocusout={() => resumeAutoScrollSoon(1200)}
						>
							<div
								bind:this={railEl}
								onscroll={updateRailMetrics}
								onpointerdown={() => pauseAutoScroll(4000)}
								ontouchstart={() => pauseAutoScroll(4000)}
								class="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 py-5 mb-1 sm:gap-5"
								role="tablist"
								aria-label="Subcategories"
							>
								<button
									type="button"
									role="tab"
									aria-selected={isAllActive}
									onclick={resetToShelfRoot}
									style="--stagger: 0;"
									class="tile-enter group relative h-[194px] w-[152px] shrink-0 snap-start cursor-pointer overflow-hidden rounded-[24px] bg-[#E9E3D6] text-left transition duration-300 active:scale-[0.98] sm:h-[242px] sm:w-[202px] {isAllActive
										? 'border-2 border-[#2E3B29] shadow-[0_14px_26px_-10px_rgba(30,37,26,0.24)]'
										: 'border border-[#1E251A]/10 shadow-[0_8px_18px_-12px_rgba(30,37,26,0.12)] hover:-translate-y-1 hover:shadow-[0_16px_26px_-12px_rgba(30,37,26,0.18)]'}"
								>
									<img
										src={allHeroImage}
										alt="All"
										class="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.07]"
									/>
									<div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1E251A]/82 via-[#1E251A]/15 to-transparent"></div>
									<span class="pointer-events-none absolute left-3 top-3 rounded-full bg-[#FAF5EE]/20 px-2 py-0.5 text-[10px] font-medium tracking-[0.12em] text-[#FAF5EE] backdrop-blur-md">
										01
									</span>
									<div class="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-3.5 sm:p-4">
										<div class="space-y-0.5">
											<span class="block text-sm font-semibold tracking-[-0.015em] text-[#FAF5EE] sm:text-base">
												All
											</span>
											<span class="block text-[11px] text-[#FAF5EE]/75">
												{rawProducts.length} pieces
											</span>
										</div>
										<span
											class="flex h-7 w-7 items-center justify-center rounded-full text-xs transition duration-300 {isAllActive
												? 'bg-[#D3A25D] text-[#1E251A]'
												: 'bg-[#FAF5EE]/20 text-[#FAF5EE] backdrop-blur-sm group-hover:translate-x-0.5 group-hover:bg-[#FAF5EE] group-hover:text-[#1E251A]'}"
											aria-hidden="true"
										>
											›
										</span>
									</div>
								</button>

								{#each subcategories as sub, i (sub.id ?? `${i}-${sub.slug ?? sub.name}`)}
									{@const isActive = String(currentNodeId) === String(sub.id)}
									{@const label = sub.name ?? sub.title ?? sub.label}
									{@const indexCode = String(i + 2).padStart(2, '0')}
									<button
										type="button"
										role="tab"
										aria-selected={isActive}
										onclick={() => selectSubcategory(sub)}
										style="--stagger: {Math.min(i + 1, 8)};"
										class="tile-enter group relative h-[194px] w-[152px] shrink-0 snap-start cursor-pointer overflow-hidden rounded-[24px] bg-[#E9E3D6] text-left transition duration-300 active:scale-[0.98] sm:h-[242px] sm:w-[202px] {isActive
											? 'border-2 border-[#2E3B29] shadow-[0_14px_26px_-10px_rgba(30,37,26,0.24)]'
											: 'border border-[#1E251A]/10 shadow-[0_8px_18px_-12px_rgba(30,37,26,0.12)] hover:-translate-y-1 hover:shadow-[0_16px_26px_-12px_rgba(30,37,26,0.18)]'}"
									>
										<img
											src={sub.image}
											alt={label}
											class="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.07]"
										/>
										<div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1E251A]/82 via-[#1E251A]/15 to-transparent"></div>
										<span class="pointer-events-none absolute left-3 top-3 rounded-full bg-[#FAF5EE]/20 px-2 py-0.5 text-[10px] font-medium tracking-[0.12em] text-[#FAF5EE] backdrop-blur-md">
											{indexCode}
										</span>
										<div class="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3.5 sm:p-4">
											<div class="min-w-0 space-y-0.5">
												<span class="block truncate text-sm font-semibold tracking-[-0.015em] text-[#FAF5EE] sm:text-base">
													{label}
												</span>
												<span class="block text-[11px] text-[#FAF5EE]/75">
													{sub.count} {sub.count === 1 ? 'piece' : 'pieces'}
												</span>
											</div>
											<span
												class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs transition duration-300 {isActive
													? 'bg-[#D3A25D] text-[#1E251A]'
													: 'bg-[#FAF5EE]/20 text-[#FAF5EE] backdrop-blur-sm group-hover:translate-x-0.5 group-hover:bg-[#FAF5EE] group-hover:text-[#1E251A]'}"
												aria-hidden="true"
											>
												›
											</span>
										</div>
									</button>
								{/each}
							</div>

							{#if canScrollRight}
								<div class="pointer-events-none absolute inset-y-0 right-0 hidden w-14 bg-gradient-to-l from-[#FAF5EE] to-transparent sm:block"></div>
							{/if}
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
								class="cursor-pointer rounded-full bg-white px-4 py-1.5 text-xs font-medium text-[#1E251A] shadow-[0_1px_6px_rgba(30,37,26,0.06)] transition hover:bg-[#E9E3D6]"
							>
								↑ Back to {breadcrumbNodes[0]?.name ?? 'Fashion'}
							</button>
						{/if}
						<button
							type="button"
							onclick={goToMainPage}
							class="cursor-pointer rounded-full bg-white px-4 py-1.5 text-xs font-medium text-[#1E251A] shadow-[0_1px_6px_rgba(30,37,26,0.06)] transition hover:bg-[#E9E3D6]"
						>
							Main page
						</button>
					</div>
				</div>
			{:else}
				{#key gridPulseKey}
					<div class="grid-reveal grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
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
				{/key}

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
							class="cursor-pointer rounded-full bg-[#2E3B29] px-5 py-2 font-semibold text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.18)] transition hover:bg-[#4E5C46] active:scale-95"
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
	[data-auto-scroll='true'] {
		scroll-behavior: auto !important;
		scroll-snap-type: none !important;
	}
	button[role='tab']:focus {
		outline: none;
	}

	@keyframes tileEnter {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes gridReveal {
		from {
			opacity: 0.45;
			transform: translateY(6px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@keyframes toastPop {
		from {
			opacity: 0;
			transform: translateY(-6px) scale(0.96);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes badgePulse {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(2px);
		}
	}

	.tile-enter {
		animation: tileEnter 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
		animation-delay: calc(var(--stagger, 0) * 50ms);
	}

	.grid-reveal {
		animation: gridReveal 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	.toast-pop {
		animation: toastPop 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	button[role='tab'][aria-selected='true'] [aria-hidden='true'] {
		animation: badgePulse 2.2s ease-in-out infinite;
	}

	@media (prefers-reduced-motion: reduce) {
		.tile-enter,
		.grid-reveal,
		.toast-pop,
		button[role='tab'][aria-selected='true'] [aria-hidden='true'] {
			animation: none;
		}
	}
</style>