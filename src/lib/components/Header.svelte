<script>
	import { onMount, tick } from 'svelte';
	import { goto, preloadCode, preloadData } from '$app/navigation';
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
	let jelloTimer;
	let jelloRaf = 0;

	let mobileNavEl = $state(null);
	let mobileBorderEl = $state(null);
	let mobileBorderX = $state(0);
	let mobileBorderWidth = $state(76);
	let mobileBorderReady = $state(false);
	let mobileMeasureRaf = 0;

	let desktopNavEl = $state(null);
	let desktopBorderEl = $state(null);
	let desktopBorderX = $state(0);
	let desktopBorderWidth = $state(108);
	let desktopBorderReady = $state(false);
	let desktopMeasureRaf = 0;

	let categoryStripEl = $state(null);
	let sliderCircleEl = $state(null);
	let canScrollLeft = $state(false);
	let canScrollRight = $state(false);
	let failedImages = $state({});

	let optimisticCategory = $state(null);
	const prefetchedRoutes = new Set();

	let path = $derived(page.url.pathname);
	let searchParams = $derived(page.url.searchParams);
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

	let stripItems = $derived([
		{ id: 'all', name: 'For You', isAll: true },
		...mainCategories.map((c) => ({ ...c, id: String(c.id), isAll: false }))
	]);

	let urlCategory = $derived(searchParams.get('category') || 'all');
	let effectiveCategory = $derived(optimisticCategory ?? urlCategory);

	let activeMainId = $derived.by(() => {
		if (!effectiveCategory || effectiveCategory === 'all') return 'all';
		const map = new Map(allCategories.map((c) => [String(c.id), c]));
		let current = map.get(String(effectiveCategory));
		while (current && current.parent_id != null && current.parent_id !== '') {
			const parent = map.get(String(current.parent_id));
			if (!parent) break;
			current = parent;
		}
		return current ? String(current.id) : 'all';
	});

	let activeIndex = $derived.by(() => {
		const idx = stripItems.findIndex((item) => String(item.id) === String(activeMainId));
		return idx >= 0 ? idx : 0;
	});

	const showCategoryStrip = $derived(isHome && mainCategories.length > 0);
	const mobileStripCollapsed = $derived(isMobile && scrolled && !categoriesExpanded);

	function prefetchRoute(href) {
		if (!href || prefetchedRoutes.has(href)) return;
		prefetchedRoutes.add(href);
		preloadCode(href).catch(() => {});
		preloadData(href).catch(() => {});
	}

	function playJello(delayMs = 0) {
		const el = sliderCircleEl;
		if (!el) return;
		clearTimeout(jelloTimer);
		cancelAnimationFrame(jelloRaf);

		const run = () => {
			el.classList.remove('animate-loft-settle');
			jelloRaf = requestAnimationFrame(() => {
				void el.offsetWidth;
				el.classList.add('animate-loft-settle');
			});
		};

		if (delayMs > 0) jelloTimer = setTimeout(run, delayMs);
		else run();
	}

	function getCategoryIconKey(cat) {
		const raw = `${cat?.slug ?? ''} ${cat?.name ?? ''}`.toLowerCase().trim();
		if (raw.includes('essential') || raw.includes('general') || raw.includes('everyday'))
			return 'essentials';
		if (raw === 'him' || raw.includes('for him') || raw.includes('men')) return 'him';
		if (raw === 'her' || raw.includes('for her') || raw.includes('women')) return 'her';
		if (raw.includes('couple') || raw.includes('duo') || raw.includes('anniversary'))
			return 'couples';
		if (raw.includes('kid') || raw.includes('toy') || raw.includes('child')) return 'kids';
		if (raw.includes('corporate') || raw.includes('bulk') || raw.includes('office'))
			return 'corporate';
		if (raw.includes('fashion') || raw.includes('apparel') || raw.includes('cloth'))
			return 'fashion';
		if (raw.includes('mobile') || raw.includes('phone')) return 'mobile';
		if (raw.includes('elect') || raw.includes('laptop') || raw.includes('tech'))
			return 'electronics';
		if (raw.includes('beauty') || raw.includes('skin') || raw.includes('cosmetic'))
			return 'beauty';
		if (raw.includes('home') || raw.includes('decor') || raw.includes('lamp')) return 'home';
		if (
			raw.includes('frame') ||
			raw.includes('photo') ||
			raw.includes('acrylic') ||
			raw.includes('custom')
		)
			return 'frame';
		if (raw.includes('gift')) return 'gift';
		return 'default';
	}

	function getCategoryImage(cat) {
		return (cat?.image_url || cat?.image || cat?.thumbnail || '').trim();
	}

	function markImageFailed(id) {
		failedImages = { ...failedImages, [id]: true };
	}

	function syncCategoryScrollArrows() {
		if (!categoryStripEl) {
			canScrollLeft = false;
			canScrollRight = false;
			return;
		}
		const { scrollLeft, scrollWidth, clientWidth } = categoryStripEl;
		canScrollLeft = scrollLeft > 6;
		canScrollRight = scrollLeft + clientWidth < scrollWidth - 6;
	}

	function scrollCategories(direction) {
		if (!categoryStripEl) return;
		const delta = Math.max(220, Math.round(categoryStripEl.clientWidth * 0.6)) * direction;
		categoryStripEl.scrollBy({ left: delta, behavior: 'smooth' });
	}

	function keepActiveInView() {
		if (!categoryStripEl) return;
		const activeEl = categoryStripEl.querySelector('.jello-tab-btn.active');
		if (!activeEl) return;
		const stripRect = categoryStripEl.getBoundingClientRect();
		const itemRect = activeEl.getBoundingClientRect();
		if (itemRect.left < stripRect.left + 16 || itemRect.right > stripRect.right - 16) {
			activeEl.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
		}
	}

	function syncNotchFor(navEl, borderEl, minW, maxW, scaleFactor, snap = false) {
		if (!navEl || !borderEl) return null;
		const activeEl = navEl.querySelector('[data-nav-item].is-active');
		if (!activeEl) return { ready: false, width: minW, x: 0 };
		const navRect = navEl.getBoundingClientRect();
		const itemRect = activeEl.getBoundingClientRect();
		if (navRect.width <= 0 || itemRect.width <= 0) return null;

		const width = Math.max(minW, Math.min(maxW, Math.round(itemRect.width * scaleFactor)));
		const itemCenter = itemRect.left + itemRect.width / 2 - navRect.left;
		const left = Math.round(itemCenter - width / 2);

		if (snap) {
			borderEl.style.setProperty('--notch-time-out', '0ms');
			requestAnimationFrame(() => {
				borderEl?.style.removeProperty('--notch-time-out');
			});
		}
		return { ready: true, width, x: left };
	}

	function syncMobileBorder(snap = false) {
		const res = syncNotchFor(mobileNavEl, mobileBorderEl, 60, 96, 1.08, snap);
		if (!res) return;
		mobileBorderReady = res.ready;
		mobileBorderWidth = res.width;
		mobileBorderX = res.x;
	}

	function syncDesktopBorder(snap = false) {
		const res = syncNotchFor(desktopNavEl, desktopBorderEl, 84, 140, 1.15, snap);
		if (!res) return;
		const navWidth = desktopNavEl?.clientWidth ?? 0;
		const pad = 18;
		const clampedX =
			navWidth > res.width + pad * 2
				? Math.max(pad, Math.min(navWidth - res.width - pad, res.x))
				: res.x;
		desktopBorderReady = res.ready;
		desktopBorderWidth = res.width;
		desktopBorderX = clampedX;
	}

	function syncCartCount() {
		storedCartCount = readCartCount();
	}

	onMount(() => {
		syncCartCount();
		const warmTimer = setTimeout(() => {
			for (const item of navItems) prefetchRoute(item.href);
			if (typeof onCartClick !== 'function') prefetchRoute('/cart');
		}, 250);

		window.addEventListener('storage', syncCartCount);
		window.addEventListener('tol:cart-updated', syncCartCount);
		window.addEventListener('pageshow', syncCartCount);
		return () => {
			clearTimeout(warmTimer);
			clearTimeout(navTimer);
			clearTimeout(jelloTimer);
			cancelAnimationFrame(jelloRaf);
			cancelAnimationFrame(mobileMeasureRaf);
			cancelAnimationFrame(desktopMeasureRaf);
			window.removeEventListener('storage', syncCartCount);
			window.removeEventListener('tol:cart-updated', syncCartCount);
			window.removeEventListener('pageshow', syncCartCount);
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

	const redirectTarget = $derived.by(() => {
		const raw = searchParams.get('redirectTo') || searchParams.get('redirect') || '';
		try {
			return decodeURIComponent(raw);
		} catch {
			return raw;
		}
	});

	const isLoginForAccount = $derived(
		path === '/login' && (redirectTarget === '/account' || redirectTarget.startsWith('/account/'))
	);
	const isLoginForCart = $derived(
		path === '/login' && (redirectTarget === '/cart' || redirectTarget.startsWith('/cart/'))
	);

	const accountActive = $derived(accountItem.match(path) || isLoginForAccount);
	const cartActive = $derived(path === '/cart' || path.startsWith('/cart/') || isLoginForCart);

	$effect(() => {
		path;
		redirectTarget;
		accountActive;
		cartActive;
		cancelAnimationFrame(mobileMeasureRaf);
		cancelAnimationFrame(desktopMeasureRaf);
		if (isMobile) {
			mobileMeasureRaf = requestAnimationFrame(() => syncMobileBorder(false));
		} else {
			desktopMeasureRaf = requestAnimationFrame(() => syncDesktopBorder(false));
		}
	});

	$effect(() => {
		if (!mobileNavEl || !isMobile) return;
		const onResize = () => syncMobileBorder(true);
		const ro = new ResizeObserver(onResize);
		ro.observe(mobileNavEl);
		requestAnimationFrame(() => syncMobileBorder(true));
		return () => ro.disconnect();
	});

	$effect(() => {
		if (!desktopNavEl || isMobile) return;
		const onResize = () => syncDesktopBorder(true);
		const ro = new ResizeObserver(onResize);
		ro.observe(desktopNavEl);
		requestAnimationFrame(() => syncDesktopBorder(true));
		return () => ro.disconnect();
	});

	$effect(() => {
		if (optimisticCategory !== null && optimisticCategory === urlCategory) {
			optimisticCategory = null;
		}
	});

	$effect(() => {
		activeIndex;
		stripItems.length;
		showCategoryStrip;
		mobileStripCollapsed;
		let cancelled = false;
		let timer;
		tick().then(() => {
			if (cancelled) return;
			syncCategoryScrollArrows();
			timer = setTimeout(() => {
				if (!cancelled) syncCategoryScrollArrows();
			}, 400);
		});
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	});

	$effect(() => {
		const urlQ = searchParams.get('q') ?? '';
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
				requestAnimationFrame(() => syncDesktopBorder(true));
			} else {
				desktopSearchOpen = false;
				requestAnimationFrame(() => syncMobileBorder(true));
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
		if (!showCategoryStrip || !categoryStripEl) return;
		const el = categoryStripEl;
		const timer = setTimeout(syncCategoryScrollArrows, 50);
		el.addEventListener('scroll', syncCategoryScrollArrows, { passive: true });
		window.addEventListener('resize', syncCategoryScrollArrows, { passive: true });
		return () => {
			clearTimeout(timer);
			el.removeEventListener('scroll', syncCategoryScrollArrows);
			window.removeEventListener('resize', syncCategoryScrollArrows);
		};
	});

	function navigateFilters(next = {}, immediate = false) {
		clearTimeout(navTimer);
		const run = () => {
			const params = new URLSearchParams(page.url.searchParams);
			const rawQ = next.q ?? searchText;
			const qVal = rawQ.trim();
			const catVal = next.category ?? effectiveCategory;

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
		};

		if (immediate) run();
		else navTimer = setTimeout(run, 160);
	}

	function selectCategory(categoryId) {
		const nextId = String(categoryId);
		if (nextId === String(activeMainId)) {
			playJello(0);
			return;
		}
		optimisticCategory = nextId;
		playJello(180);
		tick().then(() => keepActiveInView());
		navigateFilters({ category: nextId }, true);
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
			navigateFilters({ q: '' }, true);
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
			navigateFilters({ q: '' }, true);
		}
	}

	function clearSearch(target = 'auto') {
		clearTimeout(navTimer);
		searchText = '';
		lastSyncedQ = '';
		if (target === 'mobile') mobileInputEl?.focus();
		else if (target === 'desktop') desktopInputEl?.focus();
		else (isMobile ? mobileInputEl : desktopInputEl)?.focus();
		navigateFilters({ q: '' }, true);
	}

	function submitSearch(e) {
		e.preventDefault();
		navigateFilters({ q: searchText }, true);
	}

	function prefetchCart() {
		if (typeof onCartClick === 'function') return;
		prefetchRoute('/cart');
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
	class="fixed inset-x-0 top-0 z-50 w-full transition-colors duration-150 {scrolled ||
	isHome
		? 'border-b border-[#1E251A]/[0.08] bg-[#FAF5EE]/96 shadow-[0_6px_24px_-18px_rgba(30,37,26,0.32)] md:border-b-0 md:shadow-none'
		: 'bg-[#FAF5EE]/92'}"
>
	<!-- Top Bar -->
	<div
		class="relative mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2.5 px-3.5 py-2 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-6 md:px-10 md:py-2.5"
	>
		<!-- Brand Wordmark -->
		<a
			href="/"
			data-sveltekit-preload-data="hover"
			onpointerdown={() => prefetchRoute('/')}
			class="flex shrink-0 flex-col justify-self-start text-[#1E251A] no-underline transition-opacity duration-150 hover:opacity-80"
		>
			<span class="text-[17.5px] leading-none font-semibold tracking-[-0.03em] md:text-[21px]">
				The Order Loft<span class="text-[#D3A25D]">.</span>
			</span>
			<span class="mt-1 text-[7.5px] font-medium tracking-[0.22em] text-[#4E5C46] uppercase md:text-[8.5px]">
				smart way to buy
			</span>
		</a>

		<!-- Desktop Floating Notch Nav (curved wave underneath active tab) -->
		<nav
			bind:this={desktopNavEl}
			aria-label="Primary"
			data-theme={variant === 'dark' ? 'dark' : 'light'}
			class="loft-desktop-menu hidden md:flex md:justify-self-center"
		>
			{#each primaryNavItems as item (item.href)}
				{@const active = item.match(path)}
				<a
					href={item.href}
					data-nav-item
					data-sveltekit-preload-data="hover"
					onpointerdown={() => prefetchRoute(item.href)}
					aria-current={active ? 'page' : undefined}
					class="loft-desktop-item {active ? 'is-active' : ''}"
				>
					<span class="loft-desktop-icon-wrap">
						{#if item.id === 'home'}
							<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.8'} stroke-linecap="round" stroke-linejoin="round">
								<path d="M3 10.5 12 3l9 7.5" />
								<path d="M5.5 9.5V20h13V9.5" />
							</svg>
						{:else if item.id === 'category'}
							<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.8'} stroke-linecap="round" stroke-linejoin="round">
								<rect x="3" y="3" width="7" height="7" rx="1.5" />
								<rect x="14" y="3" width="7" height="7" rx="1.5" />
								<rect x="3" y="14" width="7" height="7" rx="1.5" />
								<rect x="14" y="14" width="7" height="7" rx="1.5" />
							</svg>
						{:else}
							<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.8'} stroke-linecap="round" stroke-linejoin="round">
								<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
								<path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
							</svg>
						{/if}
					</span>
					<span>{item.label}</span>
				</a>
			{/each}

			<button
				type="button"
				onpointerenter={prefetchCart}
				onpointerdown={prefetchCart}
				onfocus={prefetchCart}
				onclick={handleCartPress}
				data-nav-item
				aria-label="Cart"
				aria-current={cartActive ? 'page' : undefined}
				class="loft-desktop-item {cartActive ? 'is-active' : ''}"
			>
				<span class="loft-desktop-icon-wrap relative">
					<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={cartActive ? '2.35' : '1.8'} stroke-linecap="round" stroke-linejoin="round">
						<circle cx="8" cy="21" r="1" />
						<circle cx="19" cy="21" r="1" />
						<path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
					</svg>
					{#if resolvedCartCount > 0}
						<span class="absolute -top-1 -right-1.5 rounded-full bg-[#D3A25D] px-1 text-[8px] leading-tight font-bold text-[#1E251A] tabular-nums">
							{resolvedCartCount}
						</span>
					{/if}
				</span>
				<span>Cart</span>
			</button>

			<a
				href={accountItem.href}
				data-nav-item
				data-sveltekit-preload-data="hover"
				onpointerdown={() => prefetchRoute(accountItem.href)}
				aria-current={accountActive ? 'page' : undefined}
				class="loft-desktop-item {accountActive ? 'is-active' : ''}"
			>
				<span class="loft-desktop-icon-wrap">
					<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={accountActive ? '2.35' : '1.8'} stroke-linecap="round" stroke-linejoin="round">
						<path d="M20 21a8 8 0 0 0-16 0" />
						<circle cx="12" cy="8" r="4" />
					</svg>
				</span>
				<span>{accountItem.label}</span>
			</a>

			<div
				bind:this={desktopBorderEl}
				aria-hidden="true"
				class="loft-desktop-border {desktopBorderReady ? 'is-ready' : 'is-hidden'}"
				style="width: {desktopBorderWidth}px; transform: translate3d({desktopBorderX}px, 0, 0);"
			>
				<svg
					viewBox="0 0 200 32"
					preserveAspectRatio="none"
					shape-rendering="geometricPrecision"
					class="block h-full w-full"
				>
					<path
						d="M0,-2 L200,-2 L200,2 C176,2 162,6 146,16 C130,26 116,32 100,32 C84,32 70,26 54,16 C38,6 24,2 0,2 Z"
						fill="var(--loft-menu-bg)"
					/>
				</svg>
			</div>
		</nav>

		<!-- Mobile Search -->
		<div
			class="relative flex h-9 shrink-0 items-center justify-end transition-[width] duration-200 ease-out md:hidden {mobileSearchOpen
				? 'w-[56%]'
				: 'w-9'}"
		>
			<button
				type="button"
				onclick={openMobileSearch}
				aria-label="Open search"
				aria-expanded={mobileSearchOpen}
				class="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#1E251A]/[0.07] bg-[#FFFFFF] text-[#2E3B29] shadow-[0_2px_10px_rgba(30,37,26,0.06)] transition-opacity duration-150 hover:bg-[#E9E3D6]/70 {mobileSearchOpen
					? 'pointer-events-none opacity-0'
					: 'opacity-100'}"
			>
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<circle cx="11" cy="11" r="7" />
					<path d="m20 20-3.5-3.5" />
				</svg>
			</button>

			<form
				onsubmit={submitSearch}
				role="search"
				class="absolute inset-y-0 right-0 flex items-center gap-1.5 overflow-hidden rounded-full border border-[#1E251A]/[0.08] bg-[#FFFFFF] pr-1.5 pl-3 text-[#1E251A] shadow-[0_4px_16px_rgba(30,37,26,0.08)] transition-[width,opacity] duration-200 ease-out focus-within:border-[#2E3B29] focus-within:ring-2 focus-within:ring-[#2E3B29]/15 {mobileSearchOpen
					? 'pointer-events-auto w-full opacity-100'
					: 'pointer-events-none w-9 opacity-0'}"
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
					oninput={() => navigateFilters({ q: searchText }, false)}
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

		<!-- Desktop Search -->
		<div class="relative hidden h-10 w-full items-center justify-end justify-self-end md:flex">
			<button
				type="button"
				onclick={openDesktopSearch}
				aria-label="Open search"
				aria-expanded={desktopSearchOpen}
				class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#1E251A]/[0.07] bg-[#FFFFFF]/95 text-[#2E3B29] shadow-[0_2px_12px_rgba(30,37,26,0.06)] transition-opacity duration-150 hover:bg-[#E9E3D6]/70 {desktopSearchOpen
					? 'pointer-events-none opacity-0'
					: 'opacity-100'}"
			>
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<circle cx="11" cy="11" r="7" />
					<path d="m20 20-3.5-3.5" />
				</svg>
			</button>

			<form
				onsubmit={submitSearch}
				role="search"
				class="absolute right-0 flex h-10 items-center gap-2 overflow-hidden rounded-full border border-[#1E251A]/[0.08] bg-[#FFFFFF] pr-2 pl-3.5 text-[#1E251A] shadow-[0_4px_16px_rgba(30,37,26,0.08)] transition-[width,opacity] duration-200 ease-out focus-within:border-[#2E3B29] focus-within:ring-2 focus-within:ring-[#2E3B29]/15 {desktopSearchOpen
					? 'pointer-events-auto w-1/2 min-w-56 opacity-100'
					: 'pointer-events-none w-10 min-w-0 opacity-0'}"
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
					oninput={() => navigateFilters({ q: searchText }, false)}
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

	<!-- Category Strip -->
	{#if showCategoryStrip}
		<div
			class="loft-cat-collapse {mobileStripCollapsed ? 'is-collapsed' : ''}"
			aria-hidden={mobileStripCollapsed}
		>
			<div class="loft-cat-collapse-inner relative border-t border-[#1E251A]/[0.07] bg-[#FAF5EE]/96 md:border-t-0">
				<div
					aria-hidden="true"
					class="pointer-events-none absolute inset-y-0 left-0 z-10 w-7 bg-gradient-to-r from-[#FAF5EE] via-[#FAF5EE]/80 to-transparent transition-opacity duration-150 md:w-12 {canScrollLeft
						? 'opacity-100'
						: 'opacity-0'}"
				></div>
				{#if canScrollLeft}
					<button
						type="button"
						onclick={() => scrollCategories(-1)}
						aria-label="Scroll categories left"
						class="absolute top-1/2 left-1.5 z-20 hidden h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#1E251A]/[0.09] bg-[#FFFFFF] text-[#2E3B29] shadow-[0_6px_16px_rgba(30,37,26,0.12)] transition-colors hover:bg-[#2E3B29] hover:text-[#FAF5EE] md:left-4 md:flex"
					>
						<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
							<path d="m15 18-6-6 6-6" />
						</svg>
					</button>
				{/if}

				<div
					bind:this={categoryStripEl}
					class="no-scrollbar loft-cat-scroller w-full overflow-x-auto px-4 pt-3 pb-3 md:mx-auto md:max-w-[1280px] md:px-12"
				>
					<div class="jello-tabs-wrapper" style="--active-index: {activeIndex};">
						<div class="jello-tabs-inner">
							<ul class="jello-tabs">
								{#each stripItems as item (item.id)}
									{@const idKey = String(item.id)}
									{@const isActive = String(activeMainId) === idKey}
									{@const iconKey = item.isAll ? 'all' : getCategoryIconKey(item)}
									{@const imgSrc = item.isAll ? '' : getCategoryImage(item)}
									{@const imgFailed = Boolean(failedImages[idKey])}
									{@const hasImage = Boolean(imgSrc && !imgFailed)}
									<li class="jello-tab-slot">
										<button
											type="button"
											tabindex={mobileStripCollapsed ? -1 : 0}
											onclick={() => selectCategory(idKey)}
											class="jello-tab-btn {isActive ? 'active' : ''}"
										>
											<span class="jello-tab-icon {hasImage ? 'has-image' : ''}">
												{#if item.isAll}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<rect x="3" y="3" width="7" height="7" rx="1.5" />
														<rect x="14" y="3" width="7" height="7" rx="1.5" />
														<rect x="3" y="14" width="7" height="7" rx="1.5" />
														<rect x="14" y="14" width="7" height="7" rx="1.5" />
													</svg>
												{:else if hasImage}
													<img
														src={imgSrc}
														alt=""
														loading="lazy"
														decoding="async"
														onerror={() => markImageFailed(idKey)}
														class="h-full w-full object-cover"
													/>
												{:else if iconKey === 'essentials'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<path d="M6 7h12l-1 13H7L6 7Z" />
														<path d="M9 7a3 3 0 0 1 6 0" />
													</svg>
												{:else if iconKey === 'him'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<circle cx="12" cy="8" r="3.5" />
														<path d="M5 20a7 7 0 0 1 14 0" />
													</svg>
												{:else if iconKey === 'her'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<path d="m12 3 1.9 4.6L19 9.5l-4.2 3.4L16 18l-4-2.6L8 18l1.2-5.1L5 9.5l5.1-1.9L12 3Z" />
													</svg>
												{:else if iconKey === 'couples'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<path d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10Z" />
													</svg>
												{:else if iconKey === 'kids'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<circle cx="12" cy="12" r="8" />
														<circle cx="9.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
														<circle cx="14.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
														<path d="M9 14.5c1.5 1.5 4.5 1.5 6 0" />
													</svg>
												{:else if iconKey === 'corporate'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<rect x="3" y="7" width="18" height="13" rx="2" />
														<path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
														<path d="M3 12h18" />
													</svg>
												{:else if iconKey === 'fashion'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<path d="M6 4l3 2h6l3-2 3 4-2.5 3L17 9.5V20H7V9.5L5.5 11 3 8l3-4z" />
													</svg>
												{:else if iconKey === 'mobile'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<rect x="7" y="2" width="10" height="20" rx="2" />
														<path d="M11 18h2" />
													</svg>
												{:else if iconKey === 'electronics'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<rect x="3" y="4" width="18" height="12" rx="2" />
														<path d="M2 20h20" />
													</svg>
												{:else if iconKey === 'beauty'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<path d="M10 11h4v10h-4z" />
														<path d="M11 11V6l2-3 1 3v5" />
													</svg>
												{:else if iconKey === 'home'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<path d="M5 12h14l-1.5 8h-11L5 12z" />
														<path d="M12 3v9" />
														<path d="M8 20h8" />
													</svg>
												{:else if iconKey === 'frame'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<rect x="3" y="4" width="18" height="16" rx="2" />
														<circle cx="8.5" cy="9.5" r="1.5" />
														<path d="m21 15-5-5L5 20" />
													</svg>
												{:else if iconKey === 'gift'}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<rect x="3" y="8" width="18" height="4" rx="1" />
														<path d="M12 8v13" />
														<path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
													</svg>
												{:else}
													<svg class="jello-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">
														<circle cx="12" cy="12" r="7" />
														<circle cx="12" cy="12" r="2" />
													</svg>
												{/if}
											</span>
											<span class="jello-tab-label">{item.name}</span>
										</button>
									</li>
								{/each}
							</ul>

							<div class="jello-slider-track" aria-hidden="true">
								<div
									bind:this={sliderCircleEl}
									onanimationend={() => sliderCircleEl?.classList.remove('animate-loft-settle')}
									class="jello-slider-halo"
								></div>
							</div>
						</div>
					</div>
				</div>

				<div
					aria-hidden="true"
					class="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[#FAF5EE] via-[#FAF5EE]/80 to-transparent transition-opacity duration-150 md:w-12 {canScrollRight
						? 'opacity-100'
						: 'opacity-0'}"
				></div>
				{#if canScrollRight}
					<button
						type="button"
						onclick={() => scrollCategories(1)}
						aria-label="Scroll categories right"
						class="absolute top-1/2 right-1.5 z-20 hidden h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#1E251A]/[0.09] bg-[#FFFFFF] text-[#2E3B29] shadow-[0_6px_16px_rgba(30,37,26,0.12)] transition-colors hover:bg-[#2E3B29] hover:text-[#FAF5EE] md:right-4 md:flex"
					>
						<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
							<path d="m9 18 6-6-6-6" />
						</svg>
					</button>
				{/if}
			</div>
		</div>
	{/if}
</header>

{#if spacer}
	<div style="height: {headerHeight}px" aria-hidden="true"></div>
{/if}

<!-- Floating Curved-Notch Mobile Bottom Nav (hidden on desktop >= 768px) -->
<div class="loft-floating-nav md:hidden" data-theme={variant === 'dark' ? 'dark' : 'light'}>
	<nav
		bind:this={mobileNavEl}
		aria-label="Mobile navigation"
		class="loft-floating-menu"
	>
		{#each primaryNavItems as item (item.href)}
			{@const active = item.match(path)}
			<a
				href={item.href}
				data-nav-item
				data-sveltekit-preload-data="hover"
				onpointerdown={() => prefetchRoute(item.href)}
				aria-current={active ? 'page' : undefined}
				class="loft-floating-item {active ? 'is-active' : ''}"
			>
				<span class="loft-floating-icon-wrap">
					{#if item.id === 'home'}
						<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.8'} stroke-linecap="round" stroke-linejoin="round">
							<path d="M3 10.5 12 3l9 7.5" />
							<path d="M5.5 9.5V20h13V9.5" />
						</svg>
					{:else if item.id === 'category'}
						<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.8'} stroke-linecap="round" stroke-linejoin="round">
							<rect x="3" y="3" width="7" height="7" rx="1.5" />
							<rect x="14" y="3" width="7" height="7" rx="1.5" />
							<rect x="3" y="14" width="7" height="7" rx="1.5" />
							<rect x="14" y="14" width="7" height="7" rx="1.5" />
						</svg>
					{:else}
						<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.8'} stroke-linecap="round" stroke-linejoin="round">
							<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
							<path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
						</svg>
					{/if}
				</span>
				<span class="loft-floating-label">{item.label}</span>
			</a>
		{/each}

		<button
			type="button"
			onpointerdown={prefetchCart}
			onclick={handleCartPress}
			data-nav-item
			aria-label="Cart"
			aria-current={cartActive ? 'page' : undefined}
			class="loft-floating-item {cartActive ? 'is-active' : ''}"
		>
			<span class="loft-floating-icon-wrap relative">
				<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={cartActive ? '2.35' : '1.8'} stroke-linecap="round" stroke-linejoin="round">
					<circle cx="8" cy="21" r="1" />
					<circle cx="19" cy="21" r="1" />
					<path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
				</svg>
				{#if resolvedCartCount > 0}
					<span class="absolute -top-0.5 -right-1 rounded-full bg-[#D3A25D] px-1 text-[8px] leading-tight font-bold text-[#1E251A] tabular-nums">
						{resolvedCartCount}
					</span>
				{/if}
			</span>
			<span class="loft-floating-label">Cart</span>
		</button>

		<a
			href={accountItem.href}
			data-nav-item
			data-sveltekit-preload-data="hover"
			onpointerdown={() => prefetchRoute(accountItem.href)}
			aria-current={accountActive ? 'page' : undefined}
			class="loft-floating-item {accountActive ? 'is-active' : ''}"
		>
			<span class="loft-floating-icon-wrap">
				<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={accountActive ? '2.35' : '1.8'} stroke-linecap="round" stroke-linejoin="round">
					<path d="M20 21a8 8 0 0 0-16 0" />
					<circle cx="12" cy="8" r="4" />
				</svg>
			</span>
			<span class="loft-floating-label">{accountItem.label}</span>
		</a>

		<div
			bind:this={mobileBorderEl}
			aria-hidden="true"
			class="loft-floating-border {mobileBorderReady ? 'is-ready' : 'is-hidden'}"
			style="width: {mobileBorderWidth}px; transform: translate3d({mobileBorderX}px, 0, 0);"
		>
			<svg
				viewBox="0 0 200 28"
				preserveAspectRatio="none"
				shape-rendering="geometricPrecision"
				class="block h-full w-full"
			>
				<path
					d="M0,28 C28,28 46,24 66,13 C82,4 91,0 100,0 C109,0 118,4 134,13 C154,24 172,28 200,28 Z"
					fill="var(--loft-menu-bg)"
				/>
			</svg>
		</div>
	</nav>
</div>

<style>
	.no-scrollbar::-webkit-scrollbar {
		display: none;
	}
	.no-scrollbar {
		-ms-overflow-style: none;
		scrollbar-width: none;
	}

	/* Desktop Floating Notch Nav */
	.loft-desktop-menu {
		--loft-menu-bg: #1e251a;
		--loft-item-active-bg: #faf5ee;
		--loft-item-active-fg: #1e251a;
		--loft-item-fg: rgba(250, 245, 238, 0.78);
		--loft-duration: 0.46s;
		--loft-ease: cubic-bezier(0.22, 1, 0.36, 1);
		position: relative;
		align-items: center;
		gap: 0.25rem;
		height: 2.75rem;
		padding: 0.25rem 0.45rem;
		border-radius: 9999px;
		background-color: var(--loft-menu-bg);
		box-shadow: none;
		filter: none;
	}

	.loft-desktop-menu[data-theme='dark'] {
		--loft-menu-bg: #1d1d27;
	}

	.loft-desktop-item {
		position: relative;
		z-index: 2;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		height: 2.25rem;
		padding: 0 0.85rem;
		border-radius: 9999px;
		color: var(--loft-item-fg);
		font-size: 12px;
		font-weight: 500;
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
		transition: color 0.24s var(--loft-ease);
	}

	.loft-desktop-item:hover {
		color: #faf5ee;
	}

	.loft-desktop-icon-wrap {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 9999px;
		transition:
			transform 0.42s var(--loft-ease) 0.04s,
			background-color 0.35s var(--loft-ease),
			box-shadow 0.35s var(--loft-ease);
	}

	.loft-desktop-icon-wrap::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		border-radius: 9999px;
		background-color: var(--loft-item-active-bg);
		transform: scale(0);
		transition: transform 0.38s var(--loft-ease) 0.04s;
	}

	.loft-desktop-item.is-active {
		color: #faf5ee;
		font-weight: 600;
	}

	.loft-desktop-item.is-active .loft-desktop-icon-wrap {
		color: var(--loft-item-active-fg);
		transform: translate3d(0, -0.15rem, 0);
		box-shadow: 0 4px 10px -3px rgba(0, 0, 0, 0.35);
	}

	.loft-desktop-item.is-active .loft-desktop-icon-wrap::before {
		transform: scale(1);
	}

	.loft-desktop-border {
		position: absolute;
		left: 0;
		top: calc(100% - 2px);
		height: 0.78rem;
		background: transparent;
		pointer-events: none;
		z-index: 20;
		will-change: transform;
		transition:
			transform var(--notch-time-out, var(--loft-duration)) var(--loft-ease),
			width 0.14s ease-out,
			opacity 0.2s ease;
	}

	.loft-desktop-border.is-hidden {
		opacity: 0;
	}

	/* Floating curved-notch mobile bottom nav */
	.loft-floating-nav {
		--loft-menu-bg: #1e251a;
		--loft-item-active-bg: #faf5ee;
		--loft-item-active-fg: #1e251a;
		--loft-item-fg: rgba(250, 245, 238, 0.75);
		--loft-duration: 0.46s;
		--loft-ease: cubic-bezier(0.22, 1, 0.36, 1);
		position: fixed;
		inset-x: 0;
		bottom: 0;
		z-index: 50;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		padding: 0.65rem 0.625rem max(0.55rem, env(safe-area-inset-bottom));
		pointer-events: none;
		-webkit-tap-highlight-color: transparent;
	}

	@media (min-width: 768px) {
		.loft-floating-nav {
			display: none;
		}
	}

	.loft-floating-nav[data-theme='dark'] {
		--loft-menu-bg: #1d1d27;
	}

	.loft-floating-menu {
		position: relative;
		pointer-events: auto;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.125rem;
		width: 100%;
		max-width: 28rem;
		padding: 0.42rem 0.32rem 0.38rem;
		border-radius: 1.15rem;
		background-color: var(--loft-menu-bg);
		box-shadow: 0 12px 28px -10px rgba(30, 37, 26, 0.48);
	}

	.loft-floating-item {
		position: relative;
		z-index: 2;
		flex: 1 1 0;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.28rem;
		padding: 0.1rem 0.05rem;
		color: var(--loft-item-fg);
		text-decoration: none;
		text-align: center;
		cursor: pointer;
		transition: color 0.24s var(--loft-ease);
	}

	.loft-floating-icon-wrap {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.35rem;
		height: 2.35rem;
		border-radius: 9999px;
		transition:
			transform 0.42s var(--loft-ease) 0.04s,
			background-color 0.35s var(--loft-ease),
			box-shadow 0.35s var(--loft-ease);
	}

	.loft-floating-icon-wrap::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		border-radius: 9999px;
		background-color: var(--loft-item-active-bg);
		transform: scale(0);
		transition: transform 0.38s var(--loft-ease) 0.04s;
	}

	.loft-floating-item.is-active {
		color: #faf5ee;
		font-weight: 600;
	}

	.loft-floating-item.is-active .loft-floating-icon-wrap {
		color: var(--loft-item-active-fg);
		transform: translate3d(0, -0.55rem, 0);
		box-shadow: 0 6px 14px -4px rgba(0, 0, 0, 0.35);
	}

	.loft-floating-item.is-active .loft-floating-icon-wrap::before {
		transform: scale(1);
	}

	.loft-floating-label {
		display: block;
		width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		text-align: center;
		font-size: 0.625rem;
		line-height: 1.1;
		letter-spacing: -0.01em;
	}

	.loft-floating-border {
		position: absolute;
		left: 0;
		bottom: calc(100% - 1px);
		height: 0.62rem;
		background: transparent;
		pointer-events: none;
		z-index: 1;
		will-change: transform;
		transition:
			transform var(--notch-time-out, var(--loft-duration)) var(--loft-ease),
			width 0.14s ease-out,
			opacity 0.2s ease;
	}

	.loft-floating-border.is-hidden {
		opacity: 0;
	}

	/* Vertical collapse on mobile without blocking horizontal scrolling */
	.loft-cat-collapse {
		max-height: 12rem;
		overflow: hidden;
		transition: max-height 0.32s cubic-bezier(0.2, 0.85, 0.25, 1);
	}

	.loft-cat-collapse-inner {
		opacity: 1;
		transform: translate3d(0, 0, 0);
		transition:
			opacity 0.22s ease-out,
			transform 0.32s cubic-bezier(0.2, 0.85, 0.25, 1);
	}

	.loft-cat-collapse.is-collapsed {
		max-height: 0;
		transition: max-height 0.28s cubic-bezier(0.32, 0, 0.67, 1);
	}

	.loft-cat-collapse.is-collapsed .loft-cat-collapse-inner {
		opacity: 0;
		transform: translate3d(0, -0.65rem, 0);
		pointer-events: none;
		transition:
			opacity 0.18s ease-in,
			transform 0.28s cubic-bezier(0.32, 0, 0.67, 1);
	}

	.loft-cat-scroller {
		position: relative;
		z-index: 1;
		display: block;
		max-width: 100%;
		overflow-x: scroll;
		overflow-y: hidden;
		touch-action: pan-x;
		-webkit-overflow-scrolling: touch;
		overscroll-behavior-x: contain;
	}

	@media (min-width: 768px) {
		.loft-cat-collapse,
		.loft-cat-collapse.is-collapsed {
			max-height: none;
			overflow: visible;
			transition: none;
		}
		.loft-cat-collapse-inner,
		.loft-cat-collapse.is-collapsed .loft-cat-collapse-inner {
			opacity: 1;
			transform: none;
			pointer-events: auto;
			transition: none;
		}
		.loft-cat-scroller {
			overflow-x: auto;
		}
	}

	.jello-tabs-wrapper {
		--slot-w: 5.25rem;
		--circle-size: 2.85rem;
		--halo-size: 3.45rem;
		--glyph-size: 1.35rem;
		display: flex;
		justify-content: center;
		width: max-content;
		min-width: 100%;
		margin-inline: auto;
		box-sizing: border-box;
		-webkit-tap-highlight-color: transparent;
		touch-action: pan-x;
	}

	@media (min-width: 768px) {
		.jello-tabs-wrapper {
			--slot-w: 6.25rem;
			--circle-size: 3.15rem;
			--halo-size: 3.75rem;
			--glyph-size: 1.45rem;
		}
	}

	.jello-tabs-inner {
		position: relative;
		flex: 0 0 auto;
		width: max-content;
		-webkit-tap-highlight-color: transparent;
		touch-action: pan-x;
	}

	.jello-tabs {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-start;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.jello-tab-slot {
		width: var(--slot-w);
		flex: 0 0 var(--slot-w);
		display: flex;
		justify-content: center;
		-webkit-tap-highlight-color: transparent;
	}

	.jello-tab-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		padding: 0.25rem 0;
		cursor: pointer;
		color: #4e5c46;
		background: transparent;
		box-shadow: none;
		border-radius: 1rem;
		outline: none;
		-webkit-tap-highlight-color: transparent;
		touch-action: pan-x;
		user-select: none;
		transition: color 0.2s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.jello-tab-btn:active {
		background: transparent;
		box-shadow: none;
	}

	.jello-tab-btn:focus-visible {
		outline: 2px solid rgba(46, 59, 41, 0.45);
		outline-offset: 2px;
	}

	.jello-tab-btn:hover,
	.jello-tab-btn.active {
		color: #2e3b29;
	}

	.jello-tab-icon {
		position: relative;
		width: var(--circle-size);
		height: var(--circle-size);
		aspect-ratio: 1 / 1;
		border-radius: 9999px;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 1px solid rgba(30, 37, 26, 0.12);
		background: linear-gradient(180deg, #ffffff 0%, #faf5ee 100%);
		color: #3d4d36;
		box-shadow: none;
		-webkit-tap-highlight-color: transparent;
		transition:
			color 0.2s cubic-bezier(0.22, 1, 0.36, 1),
			border-color 0.2s cubic-bezier(0.22, 1, 0.36, 1),
			background 0.2s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.jello-glyph {
		width: var(--glyph-size);
		height: var(--glyph-size);
		flex-shrink: 0;
	}

	.jello-tab-btn:hover .jello-tab-icon {
		border-color: rgba(46, 59, 41, 0.3);
		color: #2e3b29;
	}

	.jello-tab-btn:active .jello-tab-icon {
		box-shadow: none;
	}

	.jello-tab-btn.active .jello-tab-icon {
		border-color: rgba(46, 59, 41, 0.45);
		background: linear-gradient(145deg, #2e3b29 0%, #3a4a34 100%);
		color: #faf5ee;
	}

	.jello-tab-btn.active .jello-tab-icon.has-image {
		border-color: rgba(46, 59, 41, 0.35);
		background: #e9e3d6;
	}

	.jello-tab-label {
		max-width: calc(var(--slot-w) - 0.5rem);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 11px;
		line-height: 1.25;
		letter-spacing: -0.01em;
		font-weight: 500;
	}

	.jello-tab-btn.active .jello-tab-label {
		color: #2e3b29;
		font-weight: 600;
	}

	@media (min-width: 768px) {
		.jello-tab-label {
			font-size: 12px;
		}
	}

	.jello-slider-track {
		position: absolute;
		top: calc(0.25rem + var(--circle-size) / 2);
		left: 0;
		width: var(--slot-w);
		height: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		pointer-events: none;
		z-index: 0;
		transform: translate3d(calc(var(--active-index, 0) * var(--slot-w)), -50%, 0);
		transition: transform 0.48s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.jello-slider-halo {
		width: var(--halo-size);
		height: var(--halo-size);
		aspect-ratio: 1 / 1;
		border-radius: 9999px;
		background: #e9e3d6;
		border: 1px solid rgba(46, 59, 41, 0.16);
		box-shadow: 0 6px 16px -10px rgba(30, 37, 26, 0.28);
		transform-origin: center;
	}

	.animate-loft-settle {
		animation: loft-settle 0.65s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	@keyframes loft-settle {
		0% {
			transform: scale3d(1, 1, 1);
		}
		30% {
			transform: scale3d(1.11, 0.92, 1);
		}
		54% {
			transform: scale3d(0.96, 1.05, 1);
		}
		78% {
			transform: scale3d(1.03, 0.98, 1);
		}
		100% {
			transform: scale3d(1, 1, 1);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.loft-desktop-item,
		.loft-desktop-icon-wrap,
		.loft-desktop-icon-wrap::before,
		.loft-desktop-border,
		.loft-floating-item,
		.loft-floating-icon-wrap,
		.loft-floating-icon-wrap::before,
		.loft-floating-border,
		.loft-cat-collapse,
		.loft-cat-collapse-inner,
		.jello-slider-track {
			transition-duration: 0.01ms !important;
		}
		.animate-loft-settle {
			animation: none !important;
		}
	}
</style>