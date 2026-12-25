<script>
	import { onMount } from 'svelte';
	import { page } from '$app/state';

	const STORAGE_KEY = 'order_loft_sekshop_theme_v3';

	const NAV_ITEMS = [
		{
			id: 'blog',
			label: 'Blog Management',
			href: '/admin/products',
			expandable: true,
			children: [
				{ label: 'Categories', href: '/admin/categories' },
				{ label: 'Keyword Builder', href: '/admin/keyword-builder' }
			]
		},
		{ id: 'carasol', label: 'Carasol', href: '/admin/carasol-management' },
		{ id: 'customgift', label: 'Custom Gift', href: '/admin/gifts' },
		{ id: 'message', label: 'Message', href: '/admin/message' },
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
	let dashboardExpanded = $state(true);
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
		if (collapsed) dashboardExpanded = false;
	}

	function isNavActive(href, hasChildren = false) {
		if (href === '/admin') {
			return (
				page.url.pathname === '/admin' ||
				(hasChildren && page.url.pathname.startsWith('/admin/orders'))
			);
		}
		return page.url.pathname.startsWith(href);
	}

	onMount(() => {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				dark = Boolean(parsed.dark);
				collapsed = Boolean(parsed.collapsed);
				if (typeof parsed.dashboardExpanded === 'boolean') {
					dashboardExpanded = parsed.dashboardExpanded;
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
				JSON.stringify({ ...prev, dark, collapsed, dashboardExpanded })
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
			<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
		</svg>
	{:else if id === 'customgift'}
		<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
			<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
			<circle cx="9" cy="7" r="4" />
			<path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
		</svg>
	{:else if id === 'message'}
		<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
			<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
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
	<div>
		<div class="mb-6 flex items-center {isCompact ? 'justify-center px-0' : 'justify-between px-2'}">
			<a href="/admin" onclick={closeDrawer} class="flex items-center gap-2.5">
				<div class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#2c1f17] text-[#faf8f4]">
					<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
						<path d="M5 12h14M12 5l7 7-7 7" />
					</svg>
				</div>
				{#if !isCompact}
					<span class="text-[17px] font-bold tracking-tight">Order Loft</span>
				{/if}
			</a>

			{#if isDrawer}
				<button
					type="button"
					onclick={closeDrawer}
					class="sek-control grid h-9 w-9 place-items-center rounded-lg border text-sm font-semibold"
					aria-label="Close menu"
				>
					✕
				</button>
			{:else}
				<button
					type="button"
					onclick={toggleCollapse}
					class="sek-control grid h-8 w-8 shrink-0 place-items-center rounded-lg border transition {isCompact
						? 'ml-1.5'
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

		<nav class="space-y-1" aria-label="Sidebar">
			{#each NAV_ITEMS as item}
				{@const active = isNavActive(item.href, Boolean(item.children?.length))}
				<div>
					<div class="flex items-center gap-1">
						<a
							href={item.href}
							onclick={closeDrawer}
							title={isCompact ? item.label : undefined}
							class="flex flex-1 items-center {isCompact
								? 'justify-center px-2 py-2.5'
								: 'justify-between px-3 py-2.5'} rounded-xl text-[13px] font-medium transition {active
								? 'bg-[#2c1f17]/10 font-semibold'
								: 'opacity-75 hover:bg-[#2c1f17]/5 hover:opacity-100'}"
						>
							<span class="flex items-center gap-3">
								{@render navIcon(item.id)}
								{#if !isCompact}
									<span>{item.label}</span>
								{/if}
							</span>
						</a>

						{#if item.expandable && !isCompact}
							<button
								type="button"
								onclick={() => (dashboardExpanded = !dashboardExpanded)}
								aria-expanded={dashboardExpanded}
								aria-label="Toggle Dashboard sub-menu"
								class="sek-control grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-xs font-semibold opacity-75 hover:opacity-100"
							>
								{dashboardExpanded ? '−' : '+'}
							</button>
						{/if}
					</div>

					{#if item.children?.length && dashboardExpanded && !isCompact}
						<div class="ml-7 mt-1 space-y-0.5 border-l border-current/15 pl-2.5">
							{#each item.children as sub}
								<a
									href={sub.href}
									onclick={closeDrawer}
									class="block rounded-lg px-2.5 py-1.5 text-xs transition {page.url.pathname === sub.href
										? 'bg-[#2c1f17]/10 font-semibold opacity-100'
										: 'opacity-65 hover:bg-[#2c1f17]/5 hover:opacity-100'}"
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

	<div
		title={isCompact ? `${adminName}${adminEmail ? ` (${adminEmail})` : ''}` : undefined}
		class="mt-6 flex items-center {isCompact
			? 'justify-center p-2'
			: 'gap-3 p-2.5'} rounded-2xl border border-current/10 bg-black/[0.02]"
	>
		<div class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-200/85 text-xs font-bold text-[#2c1f17]">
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
			class="sek-sidebar sek-scroll sticky top-0 hidden h-full shrink-0 flex-col justify-between overflow-y-auto border-r py-6 transition-all duration-200 lg:flex {collapsed
				? 'w-20 px-2.5'
				: 'w-56 px-3.5'}"
		>
			{@render sidebarContent(false)}
		</aside>

		<!-- Right Column: Fixed Header + Scrollable Content -->
		<div class="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
			<header class="sek-header sticky top-0 z-20 flex shrink-0 flex-col gap-3 border-b px-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-4 lg:px-5">
				<div class="flex items-center justify-between gap-2.5 sm:justify-start">
					<div class="flex items-center gap-2.5">
						<button
							type="button"
							onclick={openDrawer}
							aria-label="Open menu"
							aria-expanded={mobileNavOpen}
							class="sek-control grid h-10 w-10 shrink-0 place-items-center rounded-xl border lg:hidden"
						>
							<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
								<path d="M4 7h16M4 12h16M4 17h16" />
							</svg>
						</button>
						<h1 class="text-2xl font-bold tracking-tight sm:text-[28px]">{title}</h1>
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
					<div class="sek-input-wrap flex min-w-0 flex-1 items-center gap-2 rounded-xl border px-3 py-2 text-xs sm:w-60 sm:flex-none">
						<svg class="h-3.5 w-3.5 shrink-0 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
							<circle cx="11" cy="11" r="7" />
							<path d="m20 20-3.5-3.5" />
						</svg>
						<input
							type="text"
							bind:value={search}
							placeholder="Search..."
							class="min-w-0 w-full bg-transparent text-xs outline-none"
						/>
					</div>

					<button
						type="button"
						aria-label="Notifications"
						class="sek-control hidden h-9 w-9 shrink-0 place-items-center rounded-xl border sm:grid"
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
						class="sek-control hidden h-9 w-9 shrink-0 place-items-center rounded-xl border sm:grid"
					>
						{dark ? '☀️' : '◐'}
					</button>
				</div>
			</header>

			<main class="sek-scroll min-w-0 flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:space-y-5 sm:px-4 lg:px-5 lg:py-5">
				{@render children()}
			</main>
		</div>
	</div>
</div>

<!-- Portaled Mobile Drawer -->
{#if mobileNavOpen}
	<div use:portalToBody class="sek-drawer-root fixed inset-0 z-[2147483647] lg:hidden" class:is-dark={dark}>
		<button
			type="button"
			aria-label="Close navigation"
			onclick={closeDrawer}
			class="fixed inset-0 h-full w-full cursor-default bg-black/45 backdrop-blur-[2px]"
		></button>

		<aside
			class="sek-sidebar sek-scroll fixed inset-y-0 left-0 z-10 flex h-dvh w-72 max-w-[85vw] flex-col justify-between overflow-y-auto border-r px-4 py-5 shadow-2xl"
			onclick={(e) => e.stopPropagation()}
		>
			{@render sidebarContent(true)}
		</aside>
	</div>
{/if}

<style>
	@layer components {
		.sek-shell,
		.sek-drawer-root {
			--theme-bg: #f5efe6;
			--theme-surface: #ffffff;
			--theme-ink: #2c1f17;
			--theme-border: rgba(44, 31, 23, 0.14);
			--theme-control: #ffffff;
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