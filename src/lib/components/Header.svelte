<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	let {
		spacer = false,
		variant = 'auto', // 'auto' | 'light' | 'dark'
		categories: categoriesProp = undefined,
		cartCount = undefined,
		onCartClick = undefined
	} = $props();

	let searchText = $state('');
	let mobileInputEl = $state(null);
	let desktopInputEl = $state(null);
	let mobileSearchOpen = $state(false);
	let desktopSearchOpen = $state(false);
	let lastSyncedQ = $state('');
	let scrolled = $state(false);
	let isMobile = $state(false);
	let categoriesExpanded = $state(false);
	let headerHeight = $state(0);
	let storedCartCount = $state(0);
	let navTimer;

	let categoryStripEl = $state(null);
	let canScrollLeft = $state(false);
	let canScrollRight = $state(false);

	let path = $derived(page.url.pathname);
	let isHome = $derived(path === '/' || path === '/home');

	const resolvedCartCount = $derived(
		typeof cartCount === 'number' ? cartCount : storedCartCount
	);

	function readCartCount() {
		if (typeof window === 'undefined') return 0;
		try {
			const raw = JSON.parse(localStorage.getItem('tol_cart') ?? '[]');
			if (!Array.isArray(raw)) return 0;
			return raw.reduce((sum, item) => sum + Math.max(1, Number(item?.qty) || 1), 0);
		} catch {
			return 0;
		}
	}

	let allCategories = $derived(
		Array.isArray(categoriesProp)
			? categoriesProp
			: Array.isArray(page.data?.categories)
				? page.data.categories
				: []
	);

	let mainCategories = $derived(
		allCategories.filter((c) => c.parent_id == null || c.parent_id === '')
	);

	let totalCategoryTabs = $derived(mainCategories.length + 1);
	let fitEvenly = $derived(totalCategoryTabs <= 5);

	let activeCategory = $derived(page.url.searchParams.get('category') || 'all');

	let activeMainId = $derived.by(() => {
		if (!activeCategory || activeCategory === 'all') return 'all';
		const map = new Map(allCategories.map((c) => [String(c.id), c]));
		let current = map.get(String(activeCategory));
		while (current && current.parent_id != null && current.parent_id !== '') {
			const parent = map.get(String(current.parent_id));
			if (!parent) break;
			current = parent;
		}
		return current ? String(current.id) : 'all';
	});

	const showCategoryStrip = $derived(
		isHome && mainCategories.length > 0 && (!isMobile || !scrolled || categoriesExpanded)
	);

	function getCategoryIconKey(cat) {
		const raw = `${cat?.slug ?? ''} ${cat?.name ?? ''}`.toLowerCase();
		if (raw.includes('fashion') || raw.includes('apparel') || raw.includes('cloth')) return 'fashion';
		if (raw.includes('mobile') || raw.includes('phone')) return 'mobile';
		if (raw.includes('elect') || raw.includes('laptop') || raw.includes('tech')) return 'electronics';
		if (raw.includes('beauty') || raw.includes('skin') || raw.includes('cosmetic')) return 'beauty';
		if (raw.includes('home') || raw.includes('decor') || raw.includes('lamp')) return 'home';
		if (
			raw.includes('frame') ||
			raw.includes('photo') ||
			raw.includes('acrylic') ||
			raw.includes('custom')
		)
			return 'frame';
		if (raw.includes('toy') || raw.includes('kid')) return 'toys';
		if (raw.includes('gift')) return 'gift';
		return 'default';
	}

	function syncCategoryScrollArrows() {
		if (!categoryStripEl) {
			canScrollLeft = false;
			canScrollRight = false;
			return;
		}
		const { scrollLeft, scrollWidth, clientWidth } = categoryStripEl;
		canScrollLeft = scrollLeft > 4;
		canScrollRight = scrollLeft + clientWidth < scrollWidth - 4;
	}

	function scrollCategories(direction) {
		if (!categoryStripEl) return;
		const delta = Math.max(220, Math.round(categoryStripEl.clientWidth * 0.65)) * direction;
		categoryStripEl.scrollBy({ left: delta, behavior: 'smooth' });
	}

	onMount(() => {
		storedCartCount = readCartCount();
		const syncCart = () => {
			storedCartCount = readCartCount();
		};
		window.addEventListener('storage', syncCart);
		window.addEventListener('tol:cart-updated', syncCart);
		window.addEventListener('pageshow', syncCart);
		return () => {
			window.removeEventListener('storage', syncCart);
			window.removeEventListener('tol:cart-updated', syncCart);
			window.removeEventListener('pageshow', syncCart);
		};
	});

	$effect(() => {
		path;
		storedCartCount = readCartCount();
	});

	$effect(() => {
		const urlQ = page.url.searchParams.get('q') ?? '';
		const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
		const isFocused = activeEl === mobileInputEl || activeEl === desktopInputEl;

		if (urlQ !== lastSyncedQ && !isFocused) {
			searchText = urlQ;
			lastSyncedQ = urlQ;
			if (urlQ) {
				mobileSearchOpen = true;
				desktopSearchOpen = true;
			}
		}
	});

	$effect(() => {
		const mq = window.matchMedia('(max-width: 767px)');
		const syncViewport = () => {
			isMobile = mq.matches;
			if (!mq.matches) {
				categoriesExpanded = false;
				mobileSearchOpen = false;
			} else {
				desktopSearchOpen = false;
			}
		};
		syncViewport();
		mq.addEventListener('change', syncViewport);
		return () => mq.removeEventListener('change', syncViewport);
	});

	$effect(() => {
		const onScroll = () => {
			const y = window.scrollY || 0;
			if (!scrolled && y > 44) {
				scrolled = true;
				if (isMobile) categoriesExpanded = false;
			} else if (scrolled && y <= 14) {
				scrolled = false;
			}
		};
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	});

	$effect(() => {
		if (!isHome || mainCategories.length === 0 || !categoryStripEl) return;
		const el = categoryStripEl;
		const timer = setTimeout(syncCategoryScrollArrows, 60);
		const onResize = () => syncCategoryScrollArrows();

		el.addEventListener('scroll', syncCategoryScrollArrows, { passive: true });
		window.addEventListener('resize', onResize, { passive: true });

		return () => {
			clearTimeout(timer);
			el.removeEventListener('scroll', syncCategoryScrollArrows);
			window.removeEventListener('resize', onResize);
		};
	});

	const navItems = [
		{ id: 'home', label: 'Home', href: '/home', match: (p) => p === '/' || p === '/home' },
		{
			id: 'category',
			label: 'Category',
			href: '/categories',
			match: (p) => p === '/categories' || p.startsWith('/categories/')
		},
		{
			id: 'blogs',
			label: 'Blogs',
			href: '/blogs',
			match: (p) => p === '/blogs' || p.startsWith('/blogs/')
		},
		{
			id: 'account',
			label: 'Account',
			href: '/account',
			match: (p) => p === '/account' || p.startsWith('/account/')
		}
	];

	const primaryNavItems = $derived(navItems.slice(0, 3));
	const accountItem = $derived(navItems[3]);
	const accountActive = $derived(accountItem.match(path));

	function scheduleUrlSync(next = {}) {
		clearTimeout(navTimer);
		navTimer = setTimeout(() => {
			const params = new URLSearchParams(page.url.searchParams);
			const rawQ = next.q ?? searchText;
			const qVal = rawQ.trim();
			const catVal = next.category ?? activeCategory;

			lastSyncedQ = qVal;

			if (qVal) params.set('q', qVal);
			else params.delete('q');

			if (catVal && catVal !== 'all') params.set('category', String(catVal));
			else params.delete('category');

			const qs = params.toString();
			goto(qs ? `/home?${qs}` : '/home', {
				replaceState: isHome,
				keepFocus: true,
				noScroll: isHome
			});
		}, 180);
	}

	function openMobileSearch() {
		mobileSearchOpen = true;
		requestAnimationFrame(() => mobileInputEl?.focus());
	}

	function closeMobileSearch() {
		clearTimeout(navTimer);
		searchText = '';
		lastSyncedQ = '';
		mobileSearchOpen = false;
		if (page.url.searchParams.has('q')) {
			scheduleUrlSync({ q: '' });
		}
	}

	function openDesktopSearch() {
		desktopSearchOpen = true;
		requestAnimationFrame(() => desktopInputEl?.focus());
	}

	function closeDesktopSearch() {
		clearTimeout(navTimer);
		searchText = '';
		lastSyncedQ = '';
		desktopSearchOpen = false;
		if (page.url.searchParams.has('q')) {
			scheduleUrlSync({ q: '' });
		}
	}

	function clearSearch(target = 'auto') {
		clearTimeout(navTimer);
		searchText = '';
		lastSyncedQ = '';
		if (target === 'mobile') mobileInputEl?.focus();
		else if (target === 'desktop') desktopInputEl?.focus();
		else (isMobile ? mobileInputEl : desktopInputEl)?.focus();
		scheduleUrlSync({ q: '' });
	}

	function submitSearch(e) {
		e.preventDefault();
		scheduleUrlSync({ q: searchText });
	}

	function handleCartPress() {
		if (typeof onCartClick === 'function') {
			onCartClick();
			return;
		}
		goto('/cart');
	}
</script>

<header
	bind:clientHeight={headerHeight}
	class="pointer-events-none fixed inset-x-0 top-0 z-50 w-full transition-colors duration-200 {scrolled ||
	isHome
		? 'border-b border-[#1E251A]/[0.07] bg-[#FAF5EE]/92 backdrop-blur-xl'
		: 'bg-[#FAF5EE]/80 backdrop-blur-md'}"
>
	<div
		class="relative mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-6 md:px-10"
	>
		<!-- Brand Wordmark -->
		<a
			href="/"
			class="pointer-events-auto flex shrink-0 flex-col justify-self-start text-[#1E251A] no-underline transition hover:opacity-80"
		>
			<span class="text-[18px] font-semibold leading-none tracking-[-0.03em] md:text-[21px]">
				The Order Loft<span class="text-[#D3A25D]">.</span>
			</span>
			<span class="mt-1 text-[8px] font-medium uppercase tracking-[0.2em] text-[#4E5C46] md:text-[8.5px]">
				smart way to buy
			</span>
		</a>

		<!-- Desktop Pill Nav -->
		<nav
			aria-label="Primary"
			class="pointer-events-auto hidden h-10 shrink-0 items-center justify-self-center gap-0.5 rounded-full bg-[#FFFFFF]/90 p-1 text-[12px] font-medium text-[#1E251A] shadow-[0_4px_20px_rgba(30,37,26,0.06)] backdrop-blur-md md:flex"
		>
			{#each primaryNavItems as item (item.href)}
				{@const active = item.match(path)}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="inline-flex h-8 items-center rounded-full px-3.5 no-underline transition {active
						? 'bg-[#2E3B29] font-semibold text-[#FAF5EE] shadow-[0_4px_12px_rgba(46,59,41,0.18)]'
						: 'text-[#4E5C46] hover:bg-[#FAF5EE] hover:text-[#1E251A]'}"
				>
					{item.label}
				</a>
			{/each}

			<button
				type="button"
				onclick={handleCartPress}
				aria-label="Cart"
				class="relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 transition {path ===
				'/cart'
					? 'bg-[#2E3B29] font-semibold text-[#FAF5EE] shadow-[0_4px_12px_rgba(46,59,41,0.18)]'
					: 'text-[#4E5C46] hover:bg-[#FAF5EE] hover:text-[#1E251A]'}"
			>
				<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<circle cx="8" cy="21" r="1" />
					<circle cx="19" cy="21" r="1" />
					<path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
				</svg>
				<span>Cart</span>
				{#if resolvedCartCount > 0}
					<span class="rounded-full bg-[#D3A25D] px-1.5 py-0.5 text-[9px] font-bold leading-none text-[#1E251A] tabular-nums">
						{resolvedCartCount}
					</span>
				{/if}
			</button>

			<a
				href={accountItem.href}
				aria-current={accountActive ? 'page' : undefined}
				class="inline-flex h-8 items-center rounded-full px-3.5 no-underline transition {accountActive
					? 'bg-[#2E3B29] font-semibold text-[#FAF5EE] shadow-[0_4px_12px_rgba(46,59,41,0.18)]'
					: 'text-[#4E5C46] hover:bg-[#FAF5EE] hover:text-[#1E251A]'}"
			>
				{accountItem.label}
			</a>
		</nav>

		<!-- Mobile search -->
		<div
			class="pointer-events-auto relative flex h-10 shrink-0 items-center justify-end transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:hidden {mobileSearchOpen
				? 'w-1/2'
				: 'w-10'}"
		>
			<button
				type="button"
				onclick={openMobileSearch}
				aria-label="Open search"
				aria-expanded={mobileSearchOpen}
				class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FFFFFF] text-[#2E3B29] shadow-[0_2px_12px_rgba(30,37,26,0.06)] transition-all duration-200 ease-out hover:bg-[#E9E3D6]/70 {mobileSearchOpen
					? 'pointer-events-none scale-75 opacity-0'
					: 'scale-100 opacity-100'}"
			>
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<circle cx="11" cy="11" r="7" />
					<path d="m20 20-3.5-3.5" />
				</svg>
			</button>

			<form
				onsubmit={submitSearch}
				role="search"
				class="absolute inset-y-0 right-0 flex origin-right items-center gap-1.5 overflow-hidden rounded-full bg-[#FFFFFF] pr-2 pl-3 text-[#1E251A] shadow-[0_4px_16px_rgba(30,37,26,0.08)] transition-[width,opacity,transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:ring-2 focus-within:ring-[#2E3B29]/20 {mobileSearchOpen
					? 'pointer-events-auto w-full translate-x-0 opacity-100'
					: 'pointer-events-none w-10 translate-x-1 opacity-0'}"
			>
				<svg class="h-3.5 w-3.5 shrink-0 text-[#4E5C46]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<circle cx="11" cy="11" r="7" />
					<path d="m20 20-3.5-3.5" />
				</svg>
				<input
					bind:this={mobileInputEl}
					type="text"
					enterkeyhint="search"
					tabindex={mobileSearchOpen ? 0 : -1}
					bind:value={searchText}
					oninput={() => scheduleUrlSync({ q: searchText })}
					onkeydown={(e) => {
						if (e.key === ' ') e.stopPropagation();
						if (e.key === 'Escape') closeMobileSearch();
					}}
					placeholder="Search..."
					aria-label="Search products"
					class="h-full min-w-0 flex-1 bg-transparent text-xs leading-none text-[#1E251A] placeholder-[#4E5C46]/55 outline-none"
				/>
				<button
					type="button"
					onclick={() => (searchText.length > 0 ? clearSearch('mobile') : closeMobileSearch())}
					aria-label={searchText.length > 0 ? 'Clear search' : 'Close search'}
					class="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#4E5C46] transition hover:bg-[#FAF5EE] hover:text-[#1E251A]"
				>
					<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M18 6 6 18" />
						<path d="m6 6 12 12" />
					</svg>
				</button>
			</form>
		</div>

		<!-- Desktop search -->
		<div class="pointer-events-auto relative hidden h-10 w-full items-center justify-end justify-self-end md:flex">
			<button
				type="button"
				onclick={openDesktopSearch}
				aria-label="Open search"
				aria-expanded={desktopSearchOpen}
				class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FFFFFF]/95 text-[#2E3B29] shadow-[0_2px_12px_rgba(30,37,26,0.06)] transition-all duration-200 ease-out hover:bg-[#E9E3D6]/70 {desktopSearchOpen
					? 'pointer-events-none scale-75 opacity-0'
					: 'scale-100 opacity-100'}"
			>
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<circle cx="11" cy="11" r="7" />
					<path d="m20 20-3.5-3.5" />
				</svg>
			</button>

			<form
				onsubmit={submitSearch}
				role="search"
				class="absolute right-0 flex h-10 origin-right items-center gap-2 overflow-hidden rounded-full bg-[#FFFFFF] pr-2 pl-3.5 text-[#1E251A] shadow-[0_4px_16px_rgba(30,37,26,0.08)] transition-[width,opacity,transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:ring-2 focus-within:ring-[#2E3B29]/20 {desktopSearchOpen
					? 'pointer-events-auto w-1/2 min-w-52 translate-x-0 opacity-100'
					: 'pointer-events-none w-10 min-w-0 translate-x-1.5 opacity-0'}"
			>
				<svg class="h-3.5 w-3.5 shrink-0 text-[#4E5C46]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<circle cx="11" cy="11" r="7" />
					<path d="m20 20-3.5-3.5" />
				</svg>
				<input
					bind:this={desktopInputEl}
					type="text"
					enterkeyhint="search"
					tabindex={desktopSearchOpen ? 0 : -1}
					bind:value={searchText}
					oninput={() => scheduleUrlSync({ q: searchText })}
					onkeydown={(e) => {
						if (e.key === ' ') e.stopPropagation();
						if (e.key === 'Escape') closeDesktopSearch();
					}}
					placeholder="Search frames, SKU..."
					aria-label="Search products"
					class="h-full min-w-0 flex-1 bg-transparent text-xs leading-none text-[#1E251A] placeholder-[#4E5C46]/55 outline-none"
				/>
				<button
					type="button"
					onclick={() => (searchText.length > 0 ? clearSearch('desktop') : closeDesktopSearch())}
					aria-label={searchText.length > 0 ? 'Clear search' : 'Close search'}
					class="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#4E5C46] transition hover:bg-[#FAF5EE] hover:text-[#1E251A]"
				>
					<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M18 6 6 18" />
						<path d="m6 6 12 12" />
					</svg>
				</button>
			</form>
		</div>
	</div>

	{#if isHome && mainCategories.length > 0}
		<div
			class="pointer-events-auto grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:grid-rows-[1fr] md:opacity-100 {showCategoryStrip
				? 'grid-rows-[1fr] opacity-100'
				: 'grid-rows-[0fr] opacity-0'}"
		>
			<div class="overflow-hidden">
				<div
					class="relative border-t border-[#1E251A]/[0.06] bg-[#FAF5EE]/95 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:translate-y-0 {showCategoryStrip
						? 'translate-y-0'
						: '-translate-y-2'}"
				>
					{#if canScrollLeft}
						<button
							type="button"
							onclick={() => scrollCategories(-1)}
							aria-label="Scroll categories left"
							class="absolute top-1/2 left-1.5 z-10 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#FFFFFF] text-[#2E3B29] shadow-[0_2px_10px_rgba(30,37,26,0.12)] transition hover:bg-[#2E3B29] hover:text-[#FAF5EE] md:left-6"
						>
							<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
								<path d="m15 18-6-6 6-6" />
							</svg>
						</button>
					{/if}

					<div
						bind:this={categoryStripEl}
						class="no-scrollbar mx-auto flex w-full max-w-[1440px] items-end overflow-x-auto scroll-smooth pt-2 {fitEvenly
							? 'justify-between gap-1 px-3 md:gap-3 md:px-14'
							: 'justify-start gap-1.5 px-9 md:gap-2 md:px-14'}"
					>
						<button
							type="button"
							onclick={() => scheduleUrlSync({ category: 'all' })}
							class="flex shrink-0 cursor-pointer flex-col items-center gap-1 border-b-2 px-2 pb-1.5 transition {fitEvenly
								? 'min-w-0 flex-1'
								: 'px-2.5'} {activeMainId === 'all'
								? 'border-[#2E3B29] text-[#2E3B29]'
								: 'border-transparent text-[#4E5C46] hover:text-[#1E251A]'}"
						>
							<span
								class="flex h-8 w-8 items-center justify-center rounded-xl transition md:h-9 md:w-9 {activeMainId === 'all'
									? 'bg-[#2E3B29] text-[#FAF5EE] shadow-[0_4px_12px_rgba(46,59,41,0.2)]'
									: 'bg-[#FFFFFF] text-[#4E5C46] shadow-[0_1px_6px_rgba(30,37,26,0.05)]'}"
							>
								<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
									<rect x="3" y="3" width="7" height="7" rx="1.5" />
									<rect x="14" y="3" width="7" height="7" rx="1.5" />
									<rect x="3" y="14" width="7" height="7" rx="1.5" />
									<rect x="14" y="14" width="7" height="7" rx="1.5" />
								</svg>
							</span>
							<span class="whitespace-nowrap text-[10px] font-semibold md:text-[11px]">For You</span>
						</button>

						{#each mainCategories as main (main.id)}
							{@const isActive = String(activeMainId) === String(main.id)}
							{@const iconKey = getCategoryIconKey(main)}
							<button
								type="button"
								onclick={() => scheduleUrlSync({ category: String(main.id) })}
								class="flex shrink-0 cursor-pointer flex-col items-center gap-1 border-b-2 px-2 pb-1.5 transition {fitEvenly
									? 'min-w-0 flex-1'
									: 'px-2.5'} {isActive
									? 'border-[#2E3B29] text-[#2E3B29]'
									: 'border-transparent text-[#4E5C46] hover:text-[#1E251A]'}"
							>
								<span
									class="flex h-8 w-8 items-center justify-center rounded-xl transition md:h-9 md:w-9 {isActive
										? 'bg-[#2E3B29] text-[#FAF5EE] shadow-[0_4px_12px_rgba(46,59,41,0.2)]'
										: 'bg-[#FFFFFF] text-[#4E5C46] shadow-[0_1px_6px_rgba(30,37,26,0.05)]'}"
								>
									{#if iconKey === 'fashion'}
										<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
											<path d="M6 4l3 2h6l3-2 3 4-2.5 3L17 9.5V20H7V9.5L5.5 11 3 8l3-4z" />
										</svg>
									{:else if iconKey === 'mobile'}
										<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
											<rect x="7" y="2" width="10" height="20" rx="2" />
											<path d="M11 18h2" />
										</svg>
									{:else if iconKey === 'electronics'}
										<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
											<rect x="3" y="4" width="18" height="12" rx="2" />
											<path d="M2 20h20" />
										</svg>
									{:else if iconKey === 'beauty'}
										<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
											<path d="M10 11h4v10h-4z" />
											<path d="M11 11V6l2-3 1 3v5" />
										</svg>
									{:else if iconKey === 'home'}
										<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
											<path d="M5 12h14l-1.5 8h-11L5 12z" />
											<path d="M12 3v9" />
											<path d="M8 20h8" />
										</svg>
									{:else if iconKey === 'frame'}
										<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
											<rect x="3" y="4" width="18" height="16" rx="2" />
											<circle cx="8.5" cy="9.5" r="1.5" />
											<path d="m21 15-5-5L5 20" />
										</svg>
									{:else if iconKey === 'toys'}
										<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
											<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
										</svg>
									{:else if iconKey === 'gift'}
										<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
											<rect x="3" y="8" width="18" height="4" rx="1" />
											<path d="M12 8v13" />
											<path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
										</svg>
									{:else}
										<span class="text-[10px] font-bold uppercase">{main.name?.slice(0, 2)}</span>
									{/if}
								</span>
								<span class="whitespace-nowrap text-[10px] font-semibold md:text-[11px]">
									{main.name}
								</span>
							</button>
						{/each}
					</div>

					{#if canScrollRight}
						<button
							type="button"
							onclick={() => scrollCategories(1)}
							aria-label="Scroll categories right"
							class="absolute top-1/2 right-1.5 z-10 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#FFFFFF] text-[#2E3B29] shadow-[0_2px_10px_rgba(30,37,26,0.12)] transition hover:bg-[#2E3B29] hover:text-[#FAF5EE] md:right-6"
						>
							<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
								<path d="m9 18 6-6-6-6" />
							</svg>
						</button>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</header>

{#if spacer}
	<div style="height: {headerHeight}px" class="transition-[height] duration-300" aria-hidden="true"></div>
{/if}

<nav
	aria-label="Mobile navigation"
	class="fixed inset-x-0 bottom-0 z-50 flex w-full items-center justify-around border-t px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] backdrop-blur-xl transition-colors duration-200 md:hidden {variant === 'dark'
		? 'border-[#FAF5EE]/10 bg-[#1E251A]/94 text-[#FAF5EE]'
		: 'border-[#1E251A]/[0.07] bg-[#FFFFFF]/92 text-[#1E251A] shadow-[0_-4px_20px_rgba(30,37,26,0.05)]'}"
>
	{#each primaryNavItems as item (item.href)}
		{@const active = item.match(path)}
		<a
			href={item.href}
			aria-current={active ? 'page' : undefined}
			class="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-2 py-1 text-center no-underline transition {active
				? variant === 'dark'
					? 'text-[#D3A25D]'
					: 'text-[#2E3B29]'
				: variant === 'dark'
					? 'text-[#FAF5EE]/55 hover:text-[#FAF5EE]/85'
					: 'text-[#4E5C46]/70 hover:text-[#1E251A]'}"
		>
			{#if item.id === 'home'}
				<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.7'} stroke-linecap="round" stroke-linejoin="round">
					<path d="M3 10.5 12 3l9 7.5" />
					<path d="M5.5 9.5V20h13V9.5" />
				</svg>
			{:else if item.id === 'category'}
				<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.7'} stroke-linecap="round" stroke-linejoin="round">
					<rect x="3" y="3" width="7" height="7" rx="1.5" />
					<rect x="14" y="3" width="7" height="7" rx="1.5" />
					<rect x="3" y="14" width="7" height="7" rx="1.5" />
					<rect x="14" y="14" width="7" height="7" rx="1.5" />
				</svg>
			{:else}
				<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.7'} stroke-linecap="round" stroke-linejoin="round">
					<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
					<path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
				</svg>
			{/if}

			<span class="truncate text-[10px] leading-none {active ? 'font-semibold' : 'font-medium'}">
				{item.label}
			</span>
		</a>
	{/each}

	<button
		type="button"
		onclick={handleCartPress}
		aria-label="Cart"
		class="relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 px-2 py-1 text-center transition {path ===
		'/cart'
			? variant === 'dark'
				? 'text-[#D3A25D]'
				: 'text-[#2E3B29]'
			: variant === 'dark'
				? 'text-[#FAF5EE]/55 hover:text-[#FAF5EE]/85'
				: 'text-[#4E5C46]/70 hover:text-[#1E251A]'}"
	>
		<span class="relative inline-flex">
			<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={path === '/cart' ? '2.35' : '1.7'} stroke-linecap="round" stroke-linejoin="round">
				<circle cx="8" cy="21" r="1" />
				<circle cx="19" cy="21" r="1" />
				<path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
			</svg>
			{#if resolvedCartCount > 0}
				<span class="absolute -top-1.5 -right-2.5 rounded-full bg-[#D3A25D] px-1 text-[8px] font-bold leading-tight text-[#1E251A] tabular-nums">
					{resolvedCartCount}
				</span>
			{/if}
		</span>
		<span class="truncate text-[10px] leading-none {path === '/cart' ? 'font-semibold' : 'font-medium'}">
			Cart
		</span>
	</button>

	<a
		href={accountItem.href}
		aria-current={accountActive ? 'page' : undefined}
		class="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-2 py-1 text-center no-underline transition {accountActive
			? variant === 'dark'
				? 'text-[#D3A25D]'
				: 'text-[#2E3B29]'
			: variant === 'dark'
				? 'text-[#FAF5EE]/55 hover:text-[#FAF5EE]/85'
				: 'text-[#4E5C46]/70 hover:text-[#1E251A]'}"
	>
		<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={accountActive ? '2.35' : '1.7'} stroke-linecap="round" stroke-linejoin="round">
			<path d="M20 21a8 8 0 0 0-16 0" />
			<circle cx="12" cy="8" r="4" />
		</svg>
		<span class="truncate text-[10px] leading-none {accountActive ? 'font-semibold' : 'font-medium'}">
			{accountItem.label}
		</span>
	</a>
</nav>

<style>
	.no-scrollbar::-webkit-scrollbar {
		display: none;
	}
	.no-scrollbar {
		-ms-overflow-style: none;
		scrollbar-width: none;
	}
</style>