<script>
	import { onDestroy } from 'svelte';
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
	let expandedSubGroups = $state({});

	let deptRailEl = $state(null);
	let deptCanScrollLeft = $state(false);
	let deptCanScrollRight = $state(false);
	let isDeptRailPaused = $state(false);
	let prefersReducedMotion = $state(false);
	let deptResumeTimer;
	let deptRailDir = 1;
	let deptRailHoldUntil = 0;
	let isDeptAutoScrolling = false;

	$effect(() => {
		selectedCategory = data?.activeCategory ?? 'all';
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

	function updateDeptRailMetrics() {
		if (!deptRailEl) return;
		const { scrollLeft, scrollWidth, clientWidth } = deptRailEl;
		const maxScroll = Math.max(0, scrollWidth - clientWidth);
		const nextLeft = scrollLeft > 4;
		const nextRight = maxScroll - scrollLeft > 4;
		if (nextLeft !== deptCanScrollLeft) deptCanScrollLeft = nextLeft;
		if (nextRight !== deptCanScrollRight) deptCanScrollRight = nextRight;
	}

	function pauseDeptAutoScroll(delayMs = 2600) {
		isDeptRailPaused = true;
		isDeptAutoScrolling = false;
		if (deptRailEl) deptRailEl.removeAttribute('data-auto-scroll');
		clearTimeout(deptResumeTimer);
		if (delayMs > 0) {
			deptResumeTimer = setTimeout(() => {
				isDeptRailPaused = false;
			}, delayMs);
		}
	}

	function resumeDeptAutoScrollSoon(delayMs = 900) {
		clearTimeout(deptResumeTimer);
		deptResumeTimer = setTimeout(() => {
			isDeptRailPaused = false;
		}, delayMs);
	}

	function scrollDeptRailBy(dir) {
		if (!deptRailEl) return;
		deptRailDir = dir;
		deptRailHoldUntil = performance.now() + 1200;
		pauseDeptAutoScroll(3500);
		const step = Math.max(260, Math.round(deptRailEl.clientWidth * 0.72));
		deptRailEl.scrollBy({ left: dir * step, behavior: 'smooth' });
	}

	function handleDeptWheel(e) {
		if (!deptRailEl) return;
		const maxScroll = deptRailEl.scrollWidth - deptRailEl.clientWidth;
		if (maxScroll <= 4) return;
		if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
			const atStart = deptRailEl.scrollLeft <= 1 && e.deltaY < 0;
			const atEnd = deptRailEl.scrollLeft >= maxScroll - 1 && e.deltaY > 0;
			if (!atStart && !atEnd) {
				e.preventDefault();
				pauseDeptAutoScroll(2200);
				deptRailEl.scrollLeft += e.deltaY;
				updateDeptRailMetrics();
			}
		}
	}

	$effect(() => {
		const _count = mainCategories.length;
		if (!deptRailEl || typeof ResizeObserver === 'undefined') return;
		updateDeptRailMetrics();
		const ro = new ResizeObserver(() => updateDeptRailMetrics());
		ro.observe(deptRailEl);
		return () => ro.disconnect();
	});

	$effect(() => {
		const count = mainCategories.length;
		const el = deptRailEl;
		if (!el || count < 2 || isDeptRailPaused || prefersReducedMotion) {
			if (el) el.removeAttribute('data-auto-scroll');
			return;
		}

		let rafId = 0;
		let lastTime = performance.now();
		let virtualPos = el.scrollLeft;
		const speedPxPerSec = 30;

		const step = (now) => {
			const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
			lastTime = now;

			const maxScroll = el.scrollWidth - el.clientWidth;
			if (maxScroll <= 8) {
				el.removeAttribute('data-auto-scroll');
				rafId = requestAnimationFrame(step);
				return;
			}

			if (!isDeptAutoScrolling && Math.abs(el.scrollLeft - virtualPos) > 2) {
				virtualPos = el.scrollLeft;
			}

			if (now < deptRailHoldUntil) {
				el.removeAttribute('data-auto-scroll');
				isDeptAutoScrolling = false;
				rafId = requestAnimationFrame(step);
				return;
			}

			el.setAttribute('data-auto-scroll', 'true');
			isDeptAutoScrolling = true;

			virtualPos += deptRailDir * speedPxPerSec * dt;

			if (virtualPos >= maxScroll) {
				virtualPos = maxScroll;
				deptRailDir = -1;
				deptRailHoldUntil = now + 900;
				isDeptAutoScrolling = false;
				el.removeAttribute('data-auto-scroll');
			} else if (virtualPos <= 0) {
				virtualPos = 0;
				deptRailDir = 1;
				deptRailHoldUntil = now + 900;
				isDeptAutoScrolling = false;
				el.removeAttribute('data-auto-scroll');
			}

			el.scrollLeft = virtualPos;

			const nextLeft = virtualPos > 4;
			const nextRight = maxScroll - virtualPos > 4;
			if (nextLeft !== deptCanScrollLeft) deptCanScrollLeft = nextLeft;
			if (nextRight !== deptCanScrollRight) deptCanScrollRight = nextRight;

			rafId = requestAnimationFrame(step);
		};

		rafId = requestAnimationFrame(step);
		return () => {
			cancelAnimationFrame(rafId);
			isDeptAutoScrolling = false;
			el.removeAttribute('data-auto-scroll');
		};
	});

	onDestroy(() => {
		clearTimeout(deptResumeTimer);
	});

	const COLOR_HEX = {
		black: '#1E251A',
		cream: '#FAF5EE',
		ivory: '#F7F2E7',
		beige: '#E9E3D6',
		brown: '#7C4A2D',
		walnut: '#5C3A21',
		tan: '#D6AF91',
		grey: '#6B7280',
		gray: '#6B7280',
		charcoal: '#1E251A',
		silver: '#CBD5E1',
		green: '#2E3B29',
		olive: '#4E5C46',
		navy: '#1E3A5F',
		blue: '#2B5B84',
		red: '#9E2A2B',
		maroon: '#6B1D2F',
		burgundy: '#6D2E3A',
		pink: '#D88C9A',
		rose: '#D6AF91',
		gold: '#D3A25D',
		brass: '#B59449',
		white: '#FFFFFF'
	};

	const FALLBACK_SWATCHES = ['#D6AF91', '#4E5C46', '#D3A25D', '#7C4A2D', '#2E3B29', '#8C7A6B'];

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
				surface: 'from-[#FAF5EE] via-[#E9E3D6] to-[#D6AF91]/55',
				accent: '#2E3B29'
			};
		}
		if (k.includes('toy') || k.includes('kid') || k.includes('play')) {
			return {
				surface: 'from-[#FAF5EE] via-[#E9E3D6] to-[#4E5C46]/35',
				accent: '#2E3B29'
			};
		}
		if (k.includes('fashion') || k.includes('mens') || k.includes('women') || k.includes('wear')) {
			return {
				surface: 'from-[#FAF5EE] via-[#E9E3D6] to-[#D3A25D]/35',
				accent: '#1E251A'
			};
		}
		return {
			surface: 'from-[#FAF5EE] via-[#E9E3D6] to-[#D6AF91]/35',
			accent: '#2E3B29'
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

	const mobileSections = $derived.by(() => {
		if (activeMainCategory) {
			const subs = categories.filter(
				(c) => String(c.parent_id) === String(activeMainCategory.id)
			);
			if (subs.length === 0) {
				return [
					{
						id: String(activeMainCategory.id),
						title: activeMainCategory.name,
						slug: activeMainCategory.slug,
						tiles: []
					}
				];
			}
			return subs.map((sub) => ({
				id: String(sub.id),
				title: sub.name,
				slug: sub.slug,
				tiles: categories.filter((c) => String(c.parent_id) === String(sub.id))
			}));
		}

		return mainCategories.map((main) => ({
			id: String(main.id),
			title: main.name,
			slug: main.slug,
			tiles: categories.filter((c) => String(c.parent_id) === String(main.id))
		}));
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
		pauseDeptAutoScroll(3000);
		const next = normalizeKey(slugOrAll) || 'all';
		selectedCategory = next;
		const url =
			next === 'all' ? '/categories' : `/categories?category=${encodeURIComponent(next)}`;
		goto(url, { replaceState: true, keepFocus: true, noScroll: true });
	}

	function toggleMobileGroup(id) {
		expandedSubGroups = {
			...expandedSubGroups,
			[id]: !expandedSubGroups[id]
		};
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

<div class="loft-shell min-h-screen bg-[#FAF5EE] text-[#1E251A]">
	<!-- =========================================================
	     MOBILE VIEW: Independent Split-Rail Scroll (< md)
	     ========================================================= -->
	<div class="flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden md:hidden">
		<!-- Compact Sticky Mobile Directory Header -->
		<div class="z-30 shrink-0 border-b border-[#1E251A]/[0.07] bg-[#FFFFFF]/95 px-4 py-2.5 backdrop-blur-md">
			<div class="flex items-center justify-between gap-2">
				<div class="min-w-0">
					<h1 class="truncate text-base font-semibold tracking-[-0.02em] text-[#1E251A]">
						Categories
					</h1>
					<p class="truncate text-[11px] text-[#4E5C46]">
						{activeCategoryObj ? activeCategoryObj.name : 'Departments'} ·
						<span class="font-semibold tabular-nums text-[#2E3B29]">{filtered.length}</span>
					</p>
				</div>

				<div class="flex shrink-0 items-center gap-1.5">
					<button
						type="button"
						onclick={() => (drawerOpen = true)}
						class="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#E9E3D6]/75 px-3 py-1.5 text-[11px] font-medium text-[#1E251A] transition hover:bg-[#E9E3D6]"
					>
						Filters
						{#if selectedColor || priceTier !== 'all' || onlyInStock}
							<span class="h-1.5 w-1.5 rounded-full bg-[#D3A25D]"></span>
						{/if}
					</button>
					<select
						bind:value={sortBy}
						aria-label="Sort products"
						class="cursor-pointer rounded-full bg-[#2E3B29] px-3 py-1.5 text-[11px] font-medium text-[#FAF5EE] outline-none"
					>
						<option value="featured">Featured</option>
						<option value="price-asc">Low → High</option>
						<option value="price-desc">High → Low</option>
					</select>
				</div>
			</div>
		</div>

		<!-- Independent Left & Right Scroll Panes -->
		<div class="flex min-h-0 flex-1 overflow-hidden">
			<!-- Left Rail (own scroll, scrollbar hidden) -->
			<aside
				aria-label="Departments"
				class="no-scrollbar h-full w-22 shrink-0 overflow-y-auto overscroll-contain scroll-smooth bg-[#E9E3D6]/55 py-2 [-webkit-overflow-scrolling:touch]"
			>
				<button
					type="button"
					onclick={() => selectCategory('all')}
					class="relative flex w-full cursor-pointer flex-col items-center gap-1 px-1.5 py-2.5 text-center transition {isAllSelected
						? 'bg-[#FFFFFF] text-[#2E3B29] shadow-[0_1px_8px_rgba(30,37,26,0.05)]'
						: 'text-[#4E5C46] hover:bg-[#FAF5EE]/70'}"
				>
					{#if isAllSelected}
						<span class="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[#2E3B29]"></span>
					{/if}
					<div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FAF5EE] text-[#2E3B29]">
						<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.6">
							<rect x="3" y="3" width="8" height="8" rx="2.5" />
							<rect x="13" y="3" width="8" height="5" rx="2" />
							<rect x="13" y="10" width="8" height="11" rx="2.5" />
							<rect x="3" y="13" width="8" height="8" rx="2.5" />
						</svg>
					</div>
					<span class="line-clamp-2 text-[10px] leading-tight {isAllSelected ? 'font-semibold text-[#2E3B29]' : 'font-medium'}">
						For You
					</span>
				</button>

				{#each mainCategories as main (main.id)}
					{@const isSelected = activeMainCategory && String(activeMainCategory.id) === String(main.id)}
					<button
						type="button"
						onclick={() => selectCategory(main.slug)}
						class="relative flex w-full cursor-pointer flex-col items-center gap-1 px-1.5 py-2.5 text-center transition {isSelected
							? 'bg-[#FFFFFF] text-[#2E3B29] shadow-[0_1px_8px_rgba(30,37,26,0.05)]'
							: 'text-[#4E5C46] hover:bg-[#FAF5EE]/70'}"
					>
						{#if isSelected}
							<span class="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[#2E3B29]"></span>
						{/if}
						<div class="h-11 w-11 overflow-hidden rounded-2xl bg-[#FFFFFF]">
							{#if main.image_url}
								<img
									src={main.image_url}
									alt={main.name}
									referrerpolicy="no-referrer"
									class="h-full w-full object-cover"
								/>
							{:else}
								<div class="flex h-full w-full items-center justify-center bg-[#FAF5EE] text-sm font-semibold text-[#4E5C46]">
									{String(main.name || '?').slice(0, 1).toUpperCase()}
								</div>
							{/if}
						</div>
						<span class="line-clamp-2 text-[10px] leading-tight capitalize {isSelected ? 'font-semibold text-[#2E3B29]' : 'font-medium'}">
							{main.name}
						</span>
					</button>
				{/each}
			</aside>

			<!-- Right Pane (own scroll, scrollbar hidden) -->
			<div
				class="no-scrollbar h-full min-w-0 flex-1 space-y-4 overflow-y-auto overscroll-contain scroll-smooth bg-[#FAF5EE] px-3 pt-3.5 pb-24 [-webkit-overflow-scrolling:touch]"
			>
				<div class="flex items-center justify-between gap-2 rounded-2xl bg-[#FFFFFF] px-3.5 py-2.5 shadow-[0_4px_20px_rgba(30,37,26,0.04)]">
					<div class="min-w-0">
						<span class="inline-block rounded-full bg-[#D3A25D]/20 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#2E3B29]">
							{activeRegion === 'US' ? 'USD · US' : 'INR · India'}
						</span>
						<p class="mt-0.5 truncate text-[11px] text-[#4E5C46]">
							Free delivery over <strong class="font-semibold text-[#1E251A]">{activeRegion === 'US' ? '$25' : '₹600'}</strong>
						</p>
					</div>
					{#if hasActiveFilters}
						<button
							type="button"
							onclick={resetFilters}
							class="shrink-0 cursor-pointer rounded-full bg-[#4E5C46] px-3 py-1 text-[10px] font-medium text-[#FAF5EE]"
						>
							Reset
						</button>
					{/if}
				</div>

				{#each mobileSections as section (section.id)}
					{@const showAllTiles = Boolean(expandedSubGroups[section.id])}
					{@const visibleTiles = showAllTiles ? section.tiles : section.tiles.slice(0, 5)}
					<section class="rounded-2xl bg-[#FFFFFF] p-3.5 shadow-[0_4px_20px_rgba(30,37,26,0.04)]">
						<div class="mb-2.5 flex items-center justify-between gap-2">
							<h2 class="text-xs font-semibold tracking-[-0.01em] capitalize text-[#1E251A]">
								{section.title}
							</h2>
							<button
								type="button"
								onclick={() => selectCategory(section.slug)}
								class="cursor-pointer text-[11px] font-medium text-[#4E5C46] hover:text-[#2E3B29]"
							>
								Shop →
							</button>
						</div>

						{#if section.tiles.length > 0}
							<div class="grid grid-cols-3 gap-2.5">
								{#each visibleTiles as tile (tile.id)}
									{@const isTileActive = String(activeCategoryObj?.id) === String(tile.id)}
									<button
										type="button"
										onclick={() => selectCategory(tile.slug)}
										class="group flex cursor-pointer flex-col items-center gap-1.5 text-center"
									>
										<div
											class="flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl bg-[#FAF5EE] transition {isTileActive
												? 'ring-2 ring-[#2E3B29]'
												: 'group-hover:bg-[#E9E3D6]/70'}"
										>
											{#if tile.image_url}
												<img
													src={tile.image_url}
													alt={tile.name}
													referrerpolicy="no-referrer"
													class="h-full w-full object-cover"
												/>
											{:else}
												<span class="text-base font-semibold text-[#4E5C46]">
													{String(tile.name || '?').slice(0, 1).toUpperCase()}
												</span>
											{/if}
										</div>
										<span class="line-clamp-2 text-[10px] leading-snug capitalize {isTileActive ? 'font-semibold text-[#2E3B29]' : 'text-[#4E5C46]'}">
											{tile.name}
										</span>
									</button>
								{/each}

								{#if section.tiles.length > 5}
									<button
										type="button"
										onclick={() => toggleMobileGroup(section.id)}
										class="flex cursor-pointer flex-col items-center gap-1.5 text-center"
									>
										<div class="flex aspect-square w-full items-center justify-center rounded-2xl bg-[#E9E3D6]/65 text-[#2E3B29]">
											<span class="text-base font-medium leading-none">
												{showAllTiles ? '↑' : '↓'}
											</span>
										</div>
										<span class="text-[10px] font-medium text-[#2E3B29]">
											{showAllTiles ? 'Less' : 'View All'}
										</span>
									</button>
								{/if}
							</div>
						{:else}
							<p class="text-[11px] text-[#4E5C46]">
								Showing pieces directly under {section.title}.
							</p>
						{/if}
					</section>
				{/each}

				<section class="pt-1">
					<div class="mb-2.5 flex items-center justify-between px-0.5">
						<h2 class="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4E5C46]">
							Pieces · {filtered.length}
						</h2>
						{#if activeCategoryObj}
							<button
								type="button"
								onclick={() => selectCategory('all')}
								class="cursor-pointer text-[11px] font-medium text-[#2E3B29]"
							>
								All Editions
							</button>
						{/if}
					</div>

					{#if filtered.length === 0}
						<div class="rounded-2xl bg-[#FFFFFF] px-4 py-8 text-center shadow-[0_4px_20px_rgba(30,37,26,0.04)]">
							<p class="text-base font-semibold text-[#1E251A]">No matching editions</p>
							<button
								type="button"
								onclick={resetFilters}
								class="mt-3 cursor-pointer rounded-full bg-[#2E3B29] px-4 py-2 text-xs font-medium text-[#FAF5EE]"
							>
								Clear filters
							</button>
						</div>
					{:else}
						<div class="grid grid-cols-2 gap-3">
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
		</div>
	</div>

	<!-- =========================================================
	     DESKTOP VIEW: Clean Editorial Storefront (>= md)
	     ========================================================= -->
	<main class="mx-auto hidden w-full max-w-[1360px] overflow-x-clip px-6 pt-7 pb-20 md:block lg:px-10">
		<section class="rounded-[28px] bg-[#FFFFFF] p-7 shadow-[0_12px_40px_rgba(30,37,26,0.05)]">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#4E5C46]">
					<span class="h-1.5 w-1.5 rounded-full bg-[#D3A25D]"></span>
					<span>The Order Loft</span>
					<span class="text-[#1E251A]/25">/</span>
					<span>Treasure Of Memories</span>
				</div>

				<div class="flex items-center gap-2">
					<span class="rounded-full bg-[#FAF5EE] px-3 py-1 text-[11px] font-medium text-[#4E5C46]">
						{activeRegion === 'US' ? 'USD · US' : 'INR · India'}
					</span>
					<span class="rounded-full bg-[#2E3B29] px-3.5 py-1 text-[11px] font-medium tabular-nums text-[#FAF5EE]">
						{filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'}
					</span>
				</div>
			</div>

			<nav aria-label="Breadcrumb" class="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-[#4E5C46]">
				<a href="/home" class="no-underline transition hover:text-[#1E251A]">Home</a>
				<span class="text-[#1E251A]/25">/</span>
				<button
					type="button"
					onclick={() => selectCategory('all')}
					class="cursor-pointer transition hover:text-[#1E251A] {breadcrumbTrail.length === 0 ? 'font-semibold text-[#1E251A]' : ''}"
				>
					Categories
				</button>
				{#each breadcrumbTrail as node, idx (node.id)}
					<span class="text-[#1E251A]/25">/</span>
					<button
						type="button"
						onclick={() => selectCategory(node.slug)}
						class="cursor-pointer capitalize transition hover:text-[#1E251A] {idx === breadcrumbTrail.length - 1 ? 'font-semibold text-[#1E251A]' : ''}"
					>
						{node.name}
					</button>
				{/each}
			</nav>

			<div class="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-[#1E251A]/[0.07] pb-6">
				<div class="min-w-0">
					<h1 class="text-4xl font-semibold tracking-[-0.03em] text-[#1E251A] md:text-[2.75rem] md:leading-[1.08]">
						{activeCategoryObj ? activeCategoryObj.name : 'Keepsakes'}
						<span class="font-normal text-[#4E5C46]">&amp; Editions</span>
					</h1>
					<p class="mt-2 max-w-2xl text-sm text-[#4E5C46]">
						Select a department to explore sub-categories, finishes, and curated pieces.
					</p>
				</div>

				<p class="text-xs text-[#4E5C46]">
					Free delivery over <span class="font-semibold tabular-nums text-[#2E3B29]">{activeRegion === 'US' ? '$25' : '₹600'}</span>
				</p>
			</div>

			<!-- Main Departments Strip -->
			<div class="mt-6">
				<div class="mb-3.5 flex items-center justify-between gap-3">
					<div class="flex items-center gap-3">
						<h2 class="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4E5C46]">
							Departments
						</h2>
						<span class="text-[11px] text-[#4E5C46]/75">
							{mainCategories.length} {mainCategories.length === 1 ? 'department' : 'departments'}
						</span>
					</div>

					{#if deptCanScrollLeft || deptCanScrollRight}
						<div class="flex items-center gap-1.5">
							<button
								type="button"
								aria-label="Scroll departments left"
								disabled={!deptCanScrollLeft}
								onclick={() => scrollDeptRailBy(-1)}
								class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FAF5EE] text-sm text-[#1E251A] ring-1 ring-[#1E251A]/12 transition hover:bg-[#2E3B29] hover:text-[#FAF5EE] active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
							>
								‹
							</button>
							<button
								type="button"
								aria-label="Scroll departments right"
								disabled={!deptCanScrollRight}
								onclick={() => scrollDeptRailBy(1)}
								class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FAF5EE] text-sm text-[#1E251A] ring-1 ring-[#1E251A]/12 transition hover:bg-[#2E3B29] hover:text-[#FAF5EE] active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
							>
								›
							</button>
						</div>
					{/if}
				</div>

				<div
					class="relative"
					onpointerenter={() => pauseDeptAutoScroll(0)}
					onpointerleave={() => resumeDeptAutoScrollSoon(900)}
					onfocusin={() => pauseDeptAutoScroll(0)}
					onfocusout={() => resumeDeptAutoScrollSoon(1200)}
				>
					{#if deptCanScrollLeft}
						<div class="pointer-events-none absolute inset-y-2 left-0 z-10 w-12 bg-gradient-to-r from-[#FFFFFF] to-transparent"></div>
					{/if}
					{#if deptCanScrollRight}
						<div class="pointer-events-none absolute inset-y-2 right-0 z-10 w-12 bg-gradient-to-l from-[#FFFFFF] to-transparent"></div>
					{/if}

					<div
						bind:this={deptRailEl}
						onscroll={updateDeptRailMetrics}
						onwheel={handleDeptWheel}
						onpointerdown={() => pauseDeptAutoScroll(4000)}
						class="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-1 py-2"
					>
						<button
							type="button"
							onclick={() => selectCategory('all')}
							class="group flex w-32 shrink-0 snap-start cursor-pointer flex-col items-center gap-2.5 text-center"
						>
							<div
								class="relative flex h-36 w-32 flex-col items-center justify-between overflow-hidden rounded-[26px] p-3.5 transition duration-300 {isAllSelected
									? 'bg-gradient-to-b from-[#4E5C46] via-[#2E3B29] to-[#1E251A] text-[#FAF5EE] shadow-[0_14px_28px_rgba(46,59,41,0.22)]'
									: 'bg-gradient-to-b from-[#FAF5EE] to-[#E9E3D6] text-[#1E251A] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(30,37,26,0.08)]'}"
							>
								<span class="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#D3A25D]">
									Archive
								</span>
								<svg viewBox="0 0 64 64" class="h-12 w-12 transition duration-300 group-hover:scale-105" fill="none" aria-hidden="true">
									<rect x="9" y="10" width="20" height="28" rx="8" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.6" />
									<rect x="34" y="10" width="21" height="16" rx="5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.6" />
									<rect x="34" y="31" width="21" height="22" rx="5" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-width="1.6" />
									<circle cx="19" cy="48" r="6" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.6" />
								</svg>
								<span class="rounded-full bg-[#FFFFFF]/15 px-2.5 py-0.5 text-[10px] font-medium tabular-nums">
									{rawProducts.length} items
								</span>
							</div>
							<span class="text-xs font-medium tracking-[-0.01em] {isAllSelected ? 'font-semibold text-[#2E3B29]' : 'text-[#4E5C46]'}">
								All Editions
							</span>
						</button>

						{#each mainCategories as main (main.id)}
							{@const isSelected = activeMainCategory && String(activeMainCategory.id) === String(main.id)}
							{@const theme = getDeptTheme(`${main.slug} ${main.name}`)}
							<button
								type="button"
								onclick={() => selectCategory(main.slug)}
								class="group flex w-32 shrink-0 snap-start cursor-pointer flex-col items-center gap-2.5 text-center"
							>
								<div
									class="relative h-36 w-32 overflow-hidden rounded-[26px] bg-gradient-to-b {theme.surface} transition duration-300 {isSelected
										? 'shadow-[0_14px_28px_rgba(46,59,41,0.2)] ring-2 ring-[#2E3B29]'
										: 'hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(30,37,26,0.08)]'}"
								>
									{#if main.image_url}
										<img
											src={main.image_url}
											alt={main.name}
											referrerpolicy="no-referrer"
											class="h-full w-full object-cover transition duration-500 group-hover:scale-105"
										/>
									{:else}
										<div class="flex h-full w-full items-center justify-center" style="color:{theme.accent}">
											<span class="text-2xl font-semibold">
												{String(main.name || '?').slice(0, 1).toUpperCase()}
											</span>
										</div>
									{/if}

									<div
										class="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between px-3 py-2 text-[10px] font-medium backdrop-blur-sm {isSelected
											? 'bg-[#2E3B29]/90 text-[#FAF5EE]'
											: 'bg-gradient-to-t from-[#1E251A]/75 via-[#1E251A]/35 to-transparent text-[#FAF5EE]'}"
									>
										<span class="truncate capitalize">{main.name}</span>
										<span class="ml-1 shrink-0 rounded-full bg-[#FFFFFF]/20 px-1.5 py-0.5 text-[9px] tabular-nums">
											{main.total_count ?? 0}
										</span>
									</div>
								</div>

								<span class="max-w-full truncate text-xs capitalize {isSelected ? 'font-semibold text-[#2E3B29]' : 'font-medium text-[#4E5C46]'}">
									{main.name}
								</span>
							</button>
						{/each}
					</div>
				</div>
			</div>

			{#if directSubCategories.length > 0}
				<div class="mt-6 rounded-2xl bg-[#FAF5EE] p-4">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div class="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#4E5C46]">
							<span>Hierarchy</span>
							<span>/</span>
							<span class="capitalize text-[#2E3B29]">{activeMainCategory?.name}</span>
						</div>
						<button
							type="button"
							onclick={() => selectCategory(activeMainCategory.slug)}
							class="cursor-pointer text-[11px] font-medium text-[#4E5C46] transition hover:text-[#2E3B29]"
						>
							View all {activeMainCategory?.name} →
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
								class="inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs capitalize transition {isSub
									? 'bg-[#2E3B29] font-medium text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.18)]'
									: 'bg-[#FFFFFF] text-[#1E251A] hover:bg-[#E9E3D6]/75'}"
							>
								<span>{sub.name}</span>
								<span
									class="rounded-full px-1.5 py-0.5 text-[10px] tabular-nums {isSub
										? 'bg-[#FFFFFF]/15 text-[#FAF5EE]'
										: 'bg-[#FAF5EE] text-[#4E5C46]'}"
								>
									{sub.total_count ?? 0}
								</span>
							</button>
						{/each}
					</div>

					{#if nestedCategories.length > 0}
						<div class="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#1E251A]/[0.07] pt-3">
							<span class="mr-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#4E5C46]/75">
								Nested
							</span>
							{#each nestedCategories as leaf (leaf.id)}
								{@const isLeaf = String(activeCategoryObj?.id) === String(leaf.id)}
								<button
									type="button"
									onclick={() => selectCategory(leaf.slug)}
									class="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11px] capitalize transition {isLeaf
										? 'bg-[#4E5C46] font-medium text-[#FAF5EE]'
										: 'bg-[#FFFFFF]/80 text-[#4E5C46] hover:bg-[#FFFFFF] hover:text-[#1E251A]'}"
								>
									<span>{leaf.name}</span>
									<span class="text-[10px] tabular-nums opacity-75">({leaf.total_count ?? 0})</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}
		</section>

		<!-- Desktop Toolbar -->
		<div class="my-6 flex flex-wrap items-center justify-between gap-3">
			<div class="flex flex-wrap items-center gap-2">
				<label class="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#1E251A] shadow-[0_2px_12px_rgba(30,37,26,0.04)] transition hover:bg-[#E9E3D6]/55">
					<input type="checkbox" bind:checked={onlyInStock} class="accent-[#2E3B29]" />
					In stock only
				</label>

				{#if hasActiveFilters}
					<button
						type="button"
						onclick={resetFilters}
						class="cursor-pointer rounded-full bg-[#D6AF91]/30 px-4 py-2 text-xs font-medium text-[#2E3B29] transition hover:bg-[#D6AF91]/45"
					>
						Reset all
					</button>
				{/if}
			</div>

			<label class="flex items-center gap-2 text-xs text-[#4E5C46]">
				<span class="font-medium">Sort</span>
				<select
					bind:value={sortBy}
					class="cursor-pointer rounded-full bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#1E251A] shadow-[0_2px_12px_rgba(30,37,26,0.04)] outline-none transition focus:ring-2 focus:ring-[#2E3B29]/25"
				>
					<option value="featured">Featured</option>
					<option value="price-asc">Price: Low to High</option>
					<option value="price-desc">Price: High to Low</option>
				</select>
			</label>
		</div>

		<!-- Facets + Product Grid -->
		<div class="grid grid-cols-[260px_minmax(0,1fr)] items-start gap-7">
			<aside class="sticky top-24 min-w-0 space-y-6 rounded-[26px] bg-[#FFFFFF] p-5 shadow-[0_8px_30px_rgba(30,37,26,0.04)]">
				<div>
					<h2 class="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4E5C46]">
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
								class="cursor-pointer rounded-xl px-3.5 py-2.5 text-left transition {priceTier === val
									? 'bg-[#2E3B29] font-medium text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.16)]'
									: 'bg-[#FAF5EE] text-[#1E251A] hover:bg-[#E9E3D6]/75'}"
							>
								{label}
							</button>
						{/each}
					</div>
				</div>

				{#if availableSwatches.length > 0}
					<div class="border-t border-[#1E251A]/[0.07] pt-5">
						<h2 class="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4E5C46]">
							Color
						</h2>
						<div class="mt-3 flex flex-wrap gap-2">
							{#each availableSwatches as [name, hex]}
								<button
									type="button"
									onclick={() => (selectedColor = selectedColor === name ? '' : name)}
									class="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs capitalize transition {selectedColor === name
										? 'bg-[#2E3B29] font-medium text-[#FAF5EE]'
										: 'bg-[#FAF5EE] text-[#4E5C46] hover:bg-[#E9E3D6]/75 hover:text-[#1E251A]'}"
								>
									<span class="h-2.5 w-2.5 rounded-full shadow-[inset_0_0_0_1px_rgba(30,37,26,0.18)]" style="background:{hex}"></span>
									{name}
								</button>
							{/each}
						</div>
					</div>
				{/if}
			</aside>

			<section class="min-w-0">
				{#if filtered.length === 0}
					<div class="rounded-[26px] bg-[#FFFFFF] px-6 py-14 text-center shadow-[0_8px_30px_rgba(30,37,26,0.04)]">
						<p class="text-xl font-semibold text-[#1E251A]">No matching editions</p>
						<p class="mt-1.5 text-sm text-[#4E5C46]">
							Try switching departments or clearing your active price and stock filters.
						</p>
						<button
							type="button"
							onclick={resetFilters}
							class="mt-5 cursor-pointer rounded-full bg-[#2E3B29] px-6 py-2.5 text-xs font-medium text-[#FAF5EE] transition hover:bg-[#4E5C46]"
						>
							Clear filters
						</button>
					</div>
				{:else}
					<div class="grid grid-cols-3 gap-5 xl:grid-cols-4">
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

<!-- Mobile Filter Sheet -->
{#if drawerOpen}
	<div class="fixed inset-0 z-50 flex items-end bg-[#1E251A]/40 backdrop-blur-xs md:hidden">
		<div class="w-full rounded-t-[28px] bg-[#FAF5EE] p-5 shadow-[0_-12px_40px_rgba(30,37,26,0.18)]">
			<div class="flex items-center justify-between border-b border-[#1E251A]/[0.07] pb-3.5">
				<h2 class="text-lg font-semibold text-[#1E251A]">Filters</h2>
				<button
					type="button"
					onclick={() => (drawerOpen = false)}
					class="cursor-pointer rounded-full bg-[#2E3B29] px-4 py-1.5 text-xs font-medium text-[#FAF5EE]"
				>
					Done
				</button>
			</div>

			<div class="mt-4 space-y-5">
				<label class="flex cursor-pointer items-center justify-between rounded-2xl bg-[#FFFFFF] px-4 py-3 text-xs font-medium text-[#1E251A]">
					<span>In stock only</span>
					<input type="checkbox" bind:checked={onlyInStock} class="accent-[#2E3B29]" />
				</label>

				<div>
					<h3 class="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4E5C46]">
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
								class="cursor-pointer rounded-xl px-3.5 py-2.5 text-left transition {priceTier === val
									? 'bg-[#2E3B29] font-medium text-[#FAF5EE]'
									: 'bg-[#FFFFFF] text-[#1E251A]'}"
							>
								{label}
							</button>
						{/each}
					</div>
				</div>

				{#if availableSwatches.length > 0}
					<div>
						<h3 class="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4E5C46]">
							Color
						</h3>
						<div class="mt-2.5 flex flex-wrap gap-2">
							{#each availableSwatches as [name, hex]}
								<button
									type="button"
									onclick={() => (selectedColor = selectedColor === name ? '' : name)}
									class="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs capitalize transition {selectedColor === name
										? 'bg-[#2E3B29] font-medium text-[#FAF5EE]'
										: 'bg-[#FFFFFF] text-[#4E5C46]'}"
								>
									<span class="h-2.5 w-2.5 rounded-full shadow-[inset_0_0_0_1px_rgba(30,37,26,0.18)]" style="background:{hex}"></span>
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
</style>