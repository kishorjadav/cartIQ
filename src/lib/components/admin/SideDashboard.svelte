<script>
	import { onMount } from 'svelte';
	import { page } from '$app/state';

	const STORAGE_KEY = 'order_loft_sekshop_theme_v3';

	const NAV_ITEMS = [
		{
			id: 'blog',
			label: 'Blog Manag.',
			href: '/admin/products',
			expandable: true,
			children: [
				{ label: 'Categories', href: '/admin/categories' },
				{ label: 'Keyword Builder', href: '/admin/keyword-builder' }
			]
		},
		{ id: 'carasol', label: 'Carasol', href: '/admin/carasol-management' },
		{ id: 'customgift', label: 'Custom Gift', href: '/admin/gifts' },
		{
			id: 'products',
			label: 'Products',
			href: '/admin/product-crud',
			expandable: true,
			children: [{ label: 'Product Categories', href: '/admin/product-categories' }]
		},
		{ id: 'campaigns', label: 'Campaigns', href: '/admin/campaigns' },
		{ id: 'performance', label: 'Performance', href: '/admin/performance' },
		{ id: 'history', label: 'History', href: '/admin/history' }
	];

	let {
		title = 'Dashboard',
		search = $bindable(''),
		admin = { name: 'Admin', email: '' },
		children
	} = $props();

	let mobileNavOpen = $state(false);
	let collapsed = $state(false);
	let expandedGroups = $state({ blog: true, products: true });
	let dark = $state(false);
	let ready = $state(false);

	const adminName = $derived(admin?.name?.trim() || 'Admin');
	const adminEmail = $derived(admin?.email?.trim() || '');
	const adminInitials = $derived(
		adminName
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0].toUpperCase())
			.join('') || 'AD'
	);

	function portalToBody(node) {
		if (typeof document === 'undefined') return {};
		document.body.appendChild(node);
		return {
			destroy() {
				if (node.parentNode) node.parentNode.removeChild(node);
			}
		};
	}

	function closeDrawer() {
		mobileNavOpen = false;
	}

	function openDrawer() {
		mobileNavOpen = true;
	}

	function toggleCollapse() {
		collapsed = !collapsed;
	}

	function toggleGroup(id) {
		expandedGroups = { ...expandedGroups, [id]: !expandedGroups[id] };
	}

	function isExactOrChildActive(href) {
		const path = page.url.pathname;
		if (href === '/admin') return path === '/admin';
		return path === href || path.startsWith(`${href}/`);
	}

	function isGroupActive(item) {
		if (isExactOrChildActive(item.href)) return true;
		return Boolean(item.children?.some((c) => isExactOrChildActive(c.href)));
	}

	onMount(() => {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				dark = Boolean(parsed.dark);
				collapsed = Boolean(parsed.collapsed);
				if (parsed.expandedGroups && typeof parsed.expandedGroups === 'object') {
					expandedGroups = { blog: true, products: true, ...parsed.expandedGroups };
				} else if (typeof parsed.dashboardExpanded === 'boolean') {
					expandedGroups = {
						blog: parsed.dashboardExpanded,
						products: parsed.dashboardExpanded
					};
				}
			}
		} catch {
			// Ignore storage errors
		}
		ready = true;
	});

	$effect(() => {
		if (!ready) return;
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			const prev = raw ? JSON.parse(raw) : {};
			localStorage.setItem(
				STORAGE_KEY,
				JSON.stringify({ ...prev, dark, collapsed, expandedGroups })
			);
		} catch {
			// Ignore quota errors
		}
	});

	$effect(() => {
		if (typeof document === 'undefined') return;
		document.body.style.overflow = mobileNavOpen ? 'hidden' : '';
		function onKeyDown(e) {
			if (e.key === 'Escape' && mobileNavOpen) closeDrawer();
		}
		window.addEventListener('keydown', onKeyDown);
		return () => {
			document.body.style.overflow = '';
			window.removeEventListener('keydown', onKeyDown);
		};
	});
</script>

{#snippet navIcon(id)}
	{#if id === 'blog'}
		<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
			<rect x="3" y="3" width="7" height="9" rx="1.5" />
			<rect x="14" y="3" width="7" height="5" rx="1.5" />
			<rect x="14" y="12" width="7" height="9" rx="1.5" />
			<rect x="3" y="16" width="7" height="5" rx="1.5" />
		</svg>
	{:else if id === 'carasol'}
		<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
			<rect x="2" y="6" width="20" height="12" rx="2" />
			<path d="M7 12h10" />
		</svg>
	{:else if id === 'customgift'}
		<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
			<rect x="3" y="8" width="18" height="13" rx="2" />
			<path d="M12 8v13M3 12h18M12 8a3 3 0 0 1-3-3c0-1.2 1-2 2-2 1.5 0 1 5 1 5Zm0 0a3 3 0 0 0 3-3c0-1.2-1-2-2-2-1.5 0-1 5-1 5Z" />
		</svg>
	{:else if id === 'products'}
		<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
			<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
			<path d="m12 12 8-4.5M12 12v9M12 12 4 7.5" />
		</svg>
	{:else if id === 'campaigns'}
		<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
			<path d="M3 11l18-5v12L3 13v-2z" />
			<path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
		</svg>
	{:else if id === 'performance'}
		<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
			<path d="M3 3v18h18" />
			<path d="m19 9-5 5-4-4-3 3" />
		</svg>
	{:else}
		<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
			<circle cx="12" cy="12" r="9" />
			<path d="M12 7v5l3 3" />
		</svg>
	{/if}
{/snippet}

{#snippet sidebarContent(isDrawer)}
	{@const isCompact = !isDrawer && collapsed}
	<div class="flex flex-col">
		<!-- Brand + Collapse -->
		<div class="mb-5 flex items-center {isCompact ? 'justify-center' : 'justify-between px-1.5'}">
			<a
				href="/admin"
				onclick={closeDrawer}
				class="group flex items-center gap-2.5 rounded-xl py-1 transition"
			>
				<div class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#2c1f17] text-[#faf8f4] shadow-sm transition group-hover:scale-[1.03]">
					<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
						<path d="M5 12h14M12 5l7 7-7 7" />
					</svg>
				</div>
				{#if !isCompact}
					<div class="leading-tight">
						<div class="text-[15px] font-bold tracking-tight">Order Loft</div>
						<div class="text-[10px] font-medium opacity-55">Admin Console</div>
					</div>
				{/if}
			</a>

			{#if isDrawer}
				<button
					type="button"
					onclick={closeDrawer}
					class="sek-control grid h-9 w-9 place-items-center rounded-xl border text-sm font-semibold transition hover:opacity-80"
					aria-label="Close menu"
				>
					✕
				</button>
			{:else}
				<button
					type="button"
					onclick={toggleCollapse}
					class="sek-control grid h-8 w-8 shrink-0 place-items-center rounded-xl border transition hover:opacity-90 {isCompact
						? 'ml-1'
						: ''}"
					aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
					title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
				>
					<svg
						class="h-4 w-4 transition-transform duration-200 {collapsed ? 'rotate-180' : ''}"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
					>
						<path d="m15 18-6-6 6-6" />
					</svg>
				</button>
			{/if}
		</div>

		<!-- Navigation -->
		<nav class="space-y-1" aria-label="Sidebar">
			{#each NAV_ITEMS as item}
				{@const groupActive = isGroupActive(item)}
				{@const selfActive = isExactOrChildActive(item.href)}
				{@const isOpen = Boolean(expandedGroups[item.id])}
				<div class="space-y-0.5">
					<div class="group relative flex items-center gap-1">
						<a
							href={item.href}
							onclick={closeDrawer}
							title={isCompact ? item.label : undefined}
							aria-current={selfActive ? 'page' : undefined}
							class="relative flex flex-1 items-center rounded-xl text-[13px] transition-all duration-150 {isCompact
								? 'justify-center px-2 py-2.5'
								: 'gap-3 px-3 py-2.5'} {selfActive
								? 'sek-nav-active font-semibold opacity-100'
								: groupActive
									? 'font-medium opacity-95 hover:bg-current/[0.05]'
									: 'opacity-75 hover:bg-current/[0.05] hover:opacity-100'}"
						>
							{#if selfActive && !isCompact}
								<span class="sek-active-bar absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full"></span>
							{/if}
							{@render navIcon(item.id)}
							{#if !isCompact}
								<span class="truncate">{item.label}</span>
							{/if}
						</a>

						{#if item.expandable && !isCompact}
							<button
								type="button"
								onclick={() => toggleGroup(item.id)}
								aria-expanded={isOpen}
								aria-label="Toggle {item.label} sub-menu"
								class="sek-control grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-xs opacity-70 transition hover:opacity-100"
							>
								<svg
									class="h-3.5 w-3.5 transition-transform duration-200 {isOpen ? 'rotate-180' : ''}"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
								>
									<path d="m6 9 6 6 6-6" />
								</svg>
							</button>
						{/if}
					</div>

					{#if item.children?.length && isOpen && !isCompact}
						<div class="ml-5 space-y-0.5 border-l border-current/15 py-0.5 pl-3">
							{#each item.children as sub}
								{@const subActive = isExactOrChildActive(sub.href)}
								<a
									href={sub.href}
									onclick={closeDrawer}
									aria-current={subActive ? 'page' : undefined}
									class="block rounded-lg px-2.5 py-1.5 text-xs transition-colors {subActive
										? 'sek-nav-active font-semibold opacity-100'
										: 'opacity-70 hover:bg-current/[0.05] hover:opacity-100'}"
								>
									{sub.label}
								</a>
							{/each}
						</div>
					{/if}
				</div>
			{/each}
		</nav>
	</div>

	<!-- Footer Profile -->
	<div
		title={isCompact ? `${adminName}${adminEmail ? ` (${adminEmail})` : ''}` : undefined}
		class="mt-6 flex items-center rounded-2xl border border-current/10 bg-current/[0.03] transition {isCompact
			? 'justify-center p-2'
			: 'gap-3 p-2.5'}"
	>
		<div class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-200/90 text-xs font-bold text-[#2c1f17]">
			{adminInitials}
		</div>
		{#if !isCompact}
			<div class="min-w-0">
				<div class="truncate text-xs font-semibold">{adminName}</div>
				{#if adminEmail}
					<div class="truncate text-[10px] opacity-65">{adminEmail}</div>
				{/if}
			</div>
		{/if}
	</div>
{/snippet}

<div class="sek-shell h-dvh w-full overflow-hidden" class:is-dark={dark}>
	<div class="flex h-full w-full">
		<!-- Desktop Fixed Collapsible Sidebar -->
		<aside
			class="sek-sidebar sek-scroll sticky top-0 hidden h-full shrink-0 flex-col justify-between overflow-y-auto border-r py-5 transition-[width,padding] duration-200 ease-out lg:flex {collapsed
				? 'w-20 px-2.5'
				: 'w-60 px-3.5'}"
		>
			{@render sidebarContent(false)}
		</aside>

		<!-- Right Column: Fixed Header + Scrollable Content -->
		<div class="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
			<header class="sek-header sticky top-0 z-20 flex shrink-0 flex-col gap-3 border-b px-3 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4 lg:px-6">
				<div class="flex items-center justify-between gap-2.5 sm:justify-start">
					<div class="flex items-center gap-2.5">
						<button
							type="button"
							onclick={openDrawer}
							aria-label="Open menu"
							aria-expanded={mobileNavOpen}
							class="sek-control grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition lg:hidden"
						>
							<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
								<path d="M4 7h16M4 12h16M4 17h16" />
							</svg>
						</button>
						<h1 class="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
					</div>

					<div class="flex items-center gap-2 sm:hidden">
						<button
							type="button"
							aria-label="Notifications"
							class="sek-control grid h-10 w-10 shrink-0 place-items-center rounded-xl border"
						>
							<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
								<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9Z" />
								<path d="M13.73 21a2 2 0 0 1-3.46 0" />
							</svg>
						</button>
						<button
							type="button"
							onclick={() => (dark = !dark)}
							aria-label="Toggle theme"
							class="sek-control grid h-10 w-10 shrink-0 place-items-center rounded-xl border"
						>
							{dark ? '☀️' : '◐'}
						</button>
					</div>
				</div>

				<div class="flex w-full items-center gap-2 sm:w-auto">
					<div class="sek-input-wrap flex min-w-0 flex-1 items-center gap-2 rounded-xl border px-3 py-2 text-xs transition focus-within:ring-2 focus-within:ring-[#2c1f17]/15 sm:w-64 sm:flex-none">
						<svg class="h-3.5 w-3.5 shrink-0 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
							<circle cx="11" cy="11" r="7" />
							<path d="m20 20-3.5-3.5" />
						</svg>
						<input
							type="text"
							bind:value={search}
							placeholder="Search..."
							class="w-full min-w-0 bg-transparent text-xs outline-none"
						/>
					</div>

					<button
						type="button"
						aria-label="Notifications"
						class="sek-control hidden h-9 w-9 shrink-0 place-items-center rounded-xl border transition hover:opacity-85 sm:grid"
					>
						<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
							<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9Z" />
							<path d="M13.73 21a2 2 0 0 1-3.46 0" />
						</svg>
					</button>

					<button
						type="button"
						onclick={() => (dark = !dark)}
						aria-label="Toggle theme"
						class="sek-control hidden h-9 w-9 shrink-0 place-items-center rounded-xl border transition hover:opacity-85 sm:grid"
					>
						{dark ? '☀️' : '◐'}
					</button>
				</div>
			</header>

			<main class="sek-scroll min-w-0 flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:space-y-5 sm:px-4 lg:px-6 lg:py-5">
				{@render children()}
			</main>
		</div>
	</div>
</div>

<!-- Portaled Mobile Drawer -->
<div
	use:portalToBody
	class="sek-drawer-root fixed inset-0 z-[2147483647] transition-opacity duration-200 lg:hidden {mobileNavOpen
		? 'pointer-events-auto opacity-100'
		: 'pointer-events-none opacity-0'}"
	class:is-dark={dark}
	aria-hidden={!mobileNavOpen}
>
	<button
		type="button"
		aria-label="Close navigation"
		onclick={closeDrawer}
		class="fixed inset-0 h-full w-full cursor-default bg-black/45 backdrop-blur-[2px]"
	></button>

	<aside
		class="sek-sidebar sek-scroll fixed inset-y-0 left-0 z-10 flex h-dvh w-72 max-w-[85vw] flex-col justify-between overflow-y-auto border-r px-4 py-5 shadow-2xl transition-transform duration-200 ease-out {mobileNavOpen
			? 'translate-x-0'
			: '-translate-x-full'}"
		onclick={(e) => e.stopPropagation()}
	>
		{@render sidebarContent(true)}
	</aside>
</div>

<style>
	@layer components {
		.sek-shell,
		.sek-drawer-root {
			--theme-bg: #f5efe6;
			--theme-surface: #ffffff;
			--theme-ink: #2c1f17;
			--theme-border: rgba(44, 31, 23, 0.14);
			--theme-control: #ffffff;
			--theme-active-bg: rgba(44, 31, 23, 0.08);
			--theme-accent: #2c1f17;
			padding-top: 0 !important;
			background: var(--theme-bg);
			color: var(--theme-ink);
		}

		.sek-header {
			display: flex !important;
			background-color: var(--theme-bg);
			border-color: var(--theme-border);
		}

		.sek-sidebar,
		.sek-card,
		.sek-rail {
			background-color: var(--theme-surface);
			border-color: var(--theme-border);
			color: var(--theme-ink);
		}

		.sek-nav-active {
			background-color: var(--theme-active-bg);
		}

		.sek-active-bar {
			background-color: var(--theme-accent);
		}

		.sek-input-wrap,
		.sek-control,
		.range-pill {
			background-color: var(--theme-control);
			border-color: var(--theme-border);
			color: var(--theme-ink);
		}

		.sek-input-wrap input {
			color: var(--theme-ink);
			background: transparent;
		}

		.range-pill.range-active {
			background-color: var(--theme-ink);
			border-color: var(--theme-ink);
			color: var(--theme-surface);
			opacity: 1;
		}

		.sek-shell.is-dark,
		.sek-drawer-root.is-dark {
			--theme-bg: #14110f;
			--theme-surface: #1e1916;
			--theme-ink: #f5efe6;
			--theme-border: rgba(245, 239, 230, 0.16);
			--theme-control: #29221e;
			--theme-active-bg: rgba(245, 239, 230, 0.12);
			--theme-accent: #f5efe6;
		}

		.sek-scroll {
			scrollbar-width: thin;
			scrollbar-color: rgba(44, 31, 23, 0.22) transparent;
		}

		.sek-scroll::-webkit-scrollbar {
			width: 7px;
			height: 7px;
		}

		.sek-scroll::-webkit-scrollbar-track {
			background: transparent;
		}

		.sek-scroll::-webkit-scrollbar-thumb {
			background-color: rgba(44, 31, 23, 0.2);
			border-radius: 9999px;
		}

		.sek-scroll::-webkit-scrollbar-thumb:hover {
			background-color: rgba(44, 31, 23, 0.35);
		}

		.sek-shell.is-dark .sek-scroll,
		.sek-drawer-root.is-dark .sek-scroll {
			scrollbar-color: rgba(245, 239, 230, 0.22) transparent;
		}

		.sek-shell.is-dark .sek-scroll::-webkit-scrollbar-thumb,
		.sek-drawer-root.is-dark .sek-scroll::-webkit-scrollbar-thumb {
			background-color: rgba(245, 239, 230, 0.22);
		}

		.sek-shell.is-dark .sek-scroll::-webkit-scrollbar-thumb:hover,
		.sek-drawer-root.is-dark .sek-scroll::-webkit-scrollbar-thumb:hover {
			background-color: rgba(245, 239, 230, 0.38);
		}
	}
</style>