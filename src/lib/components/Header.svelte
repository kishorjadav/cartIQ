<script>
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { region } from '$lib/region.js';

	let { spacer = false, variant = 'auto' } = $props(); // 'auto' | 'light' | 'dark'

	let searchOpen = $state(false);
	let searchText = $state('');
	let scrolled = $state(false);

	let activeRegion = $derived($region === 'US' ? 'US' : 'IN');
	let path = $derived(page.url.pathname);

	const navItems = [
		{
			id: 'home',
			label: 'Home',
			href: '/home',
			match: (p) => p === '/' || p === '/home'
		},
		{
			id: 'blogs',
			label: 'Blogs',
			href: '/blogs',
			match: (p) => p === '/blogs' || p.startsWith('/blogs/')
		},
		// {
		// 	id: 'gifts',
		// 	label: 'Gifts',
		// 	href: '/gifts',
		// 	match: (p) => p.startsWith('/gifts') || p.startsWith('/routine')
		// },
		// {
		// 	id: 'admin',
		// 	label: 'Admin',
		// 	href: '/admin/products',
		// 	match: (p) => p.startsWith('/admin')
		// },
		
	];

	const mobileNavItems = $derived(navItems.slice(0, 6));

	$effect(() => {
		const onScroll = () => {
			scrolled = window.scrollY > 24;
		};
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	});

	function setRegion(code) {
		region.set(code);
	}

	async function submitSearch(e) {
		e.preventDefault();
		const q = searchText.trim();
		searchOpen = false;
		await goto(q ? `/?q=${encodeURIComponent(q)}#catalog` : '/#catalog');
	}
</script>

<header
	class="pointer-events-none fixed inset-x-0 top-0 z-50 w-full transition-colors duration-200 {scrolled
		? 'border-b border-black/10 bg-[#F7F3EE]/90 backdrop-blur-xl md:border-b-0 md:bg-transparent md:backdrop-blur-none'
		: ''}"
>
	<!-- Desktop-only masked scroll blur/fade -->
	<div
		class="pointer-events-none absolute inset-x-0 top-0 hidden h-24 transition-opacity duration-300 md:block {scrolled &&
		variant !== 'dark'
			? 'opacity-100'
			: 'opacity-0'}"
		style="
			background: linear-gradient(to bottom, rgba(247, 243, 238, 0.92), rgba(247, 243, 238, 0));
			backdrop-filter: blur(12px);
			-webkit-backdrop-filter: blur(12px);
			-webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 55%, transparent 100%);
			mask-image: linear-gradient(to bottom, #000 0%, #000 55%, transparent 100%);
		"
		aria-hidden="true"
	></div>

	<div class="relative mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-4 pt-3 pb-2 md:gap-4 md:px-10 md:py-5">
		<!-- Left: Brand Wordmark -->
		<a
			href="/"
			class="pointer-events-auto flex shrink-0 flex-col text-[#1C1E1B] no-underline transition hover:opacity-80"
		>
			<span class="font-serif text-xl leading-none tracking-tight md:text-2xl">
				The Order Loft<span class="opacity-50">.</span>
			</span>
			<span class="mt-1 text-[9px] font-medium uppercase tracking-[0.22em] opacity-65">
				smart way to buy · {activeRegion}
			</span>
		</a>

		<!-- Center: Frosted Pill Navigation (Desktop) -->
		<nav
			aria-label="Primary"
			class="pointer-events-auto hidden items-center gap-1 rounded-full border border-black/10 bg-[#F7F3EE]/90 p-1 text-[11px] font-medium tracking-wide text-[#1C1E1B] shadow-[0_2px_12px_rgba(28,30,27,0.06)] backdrop-blur-xl md:flex"
		>
			{#each navItems as item (item.href)}
				{@const active = item.match(path)}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="rounded-full px-4 py-1.5 no-underline transition {active
						? 'bg-[#1C1E1B] font-semibold text-[#F7F3EE]'
						: 'text-[#1C1E1B]/70 hover:bg-black/5 hover:text-[#1C1E1B]'}"
				>
					{item.label}
				</a>
			{/each}
		</nav>

		<!-- Right: Search & Region Toggle -->
		<div class="pointer-events-auto flex min-w-0 flex-1 items-center justify-end gap-2 md:flex-initial">
			<!-- Mobile: direct inline search input -->
			<!-- <form
				onsubmit={submitSearch}
				class="flex h-8 w-full max-w-[165px] items-center gap-1.5 rounded-full border border-black/10 bg-[#F7F3EE]/92 px-3 text-[#1C1E1B] backdrop-blur-xl transition focus-within:border-black/25 focus-within:bg-white sm:max-w-[210px] md:hidden"
			>
				<svg class="h-3.5 w-3.5 shrink-0 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<circle cx="11" cy="11" r="7" />
					<path d="m20 20-3.5-3.5" />
				</svg>
				<input
					type="search"
					bind:value={searchText}
					placeholder="Search..."
					aria-label="Search skincare, actives, brands"
					class="min-w-0 flex-1 bg-transparent text-[11px] text-[#1C1E1B] placeholder-black/45 outline-none"
				/>
			</form> -->

			<!-- Desktop: search toggle button -->
			<!-- <button
				type="button"
				onclick={() => {
					searchOpen = !searchOpen;
				}}
				aria-label="Toggle search"
				aria-expanded={searchOpen}
				class="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-[#F7F3EE]/92 text-[#1C1E1B] backdrop-blur-xl transition hover:bg-white md:flex"
			>
				<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<circle cx="11" cy="11" r="7" />
					<path d="m20 20-3.5-3.5" />
				</svg>
			</button> -->

			<!-- <div
				class="flex shrink-0 items-center rounded-full border border-black/10 bg-[#F7F3EE]/92 p-0.5 text-[10px] font-semibold tracking-wider text-[#1C1E1B] backdrop-blur-xl"
			>
				<button
					type="button"
					onclick={() => setRegion('IN')}
					class="cursor-pointer rounded-full px-2.5 py-1 transition {activeRegion === 'IN'
						? 'bg-[#1C1E1B] text-white'
						: 'opacity-65 hover:opacity-100'}"
				>
					IN
				</button>
				<button
					type="button"
					onclick={() => setRegion('US')}
					class="cursor-pointer rounded-full px-2.5 py-1 transition {activeRegion === 'US'
						? 'bg-[#1C1E1B] text-white'
						: 'opacity-65 hover:opacity-100'}"
				>
					US
				</button>
			</div> -->
		</div>
	</div>

	<!-- Desktop: expandable search drawer -->
	{#if searchOpen}
		<form
			onsubmit={submitSearch}
			class="pointer-events-auto relative mx-auto mt-1 hidden w-full max-w-[540px] items-center gap-2 rounded-full border border-black/10 bg-[#F7F3EE]/95 p-1.5 pl-4 shadow-sm backdrop-blur-xl md:flex"
		>
			<input
				type="search"
				bind:value={searchText}
				placeholder="Search skincare, actives, brands..."
				class="flex-1 bg-transparent text-xs text-[#1C1E1B] placeholder-black/45 outline-none"
			/>
			<button
				type="submit"
				class="cursor-pointer rounded-full bg-[#1C1E1B] px-4 py-1.5 text-[11px] font-medium text-white transition hover:scale-[1.02] active:scale-[0.98]"
			>
				Search
			</button>
		</form>
	{/if}

	<!-- Mobile Navigation (icon up, text below, transparent inside unified header, active tab highlighted by color only) -->
	<nav
		aria-label="Mobile navigation"
		class="pointer-events-auto relative flex w-full items-center justify-around bg-transparent px-2 pt-1 pb-1.5 transition-colors duration-200 md:hidden {scrolled
			? 'text-[#1C1E1B]'
			: variant === 'dark'
				? 'border-b border-white/10 text-[#F7F3EE]'
				: 'border-b border-black/8 text-[#1C1E1B]'}"
	>
		{#each mobileNavItems as item (item.href)}
			{@const active = item.match(path)}
			<a
				href={item.href}
				aria-current={active ? 'page' : undefined}
				class="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-2 py-1 text-center no-underline transition {active
					? variant === 'dark' && !scrolled
						? 'text-white'
						: 'text-[#0F172A]'
					: variant === 'dark' && !scrolled
						? 'text-[#F7F3EE]/55 hover:text-[#F7F3EE]/85'
						: 'text-[#1C1E1B]/45 hover:text-[#1C1E1B]/80'}"
			>
				{#if item.id === 'home'}
					<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.7'} stroke-linecap="round" stroke-linejoin="round">
						<path d="M3 10.5 12 3l9 7.5" />
						<path d="M5.5 9.5V20h13V9.5" />
					</svg>
				{:else if item.id === 'blogs'}
					<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.7'} stroke-linecap="round" stroke-linejoin="round">
						<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
						<path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
					</svg>
				{:else if item.id === 'gifts'}
					<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.7'} stroke-linecap="round" stroke-linejoin="round">
						<rect x="3" y="8" width="18" height="4" rx="1" />
						<path d="M12 8v13" />
						<path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
					</svg>
				{:else}
					<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={active ? '2.35' : '1.7'} stroke-linecap="round" stroke-linejoin="round">
						<circle cx="12" cy="12" r="3" />
						<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
					</svg>
				{/if}

				<span class="truncate text-[10px] leading-none {active ? 'font-semibold' : 'font-medium'}">
					{item.label}
				</span>
			</a>
		{/each}
	</nav>
</header>

{#if spacer}
	<div class="h-28 md:h-24" aria-hidden="true"></div>
{/if}