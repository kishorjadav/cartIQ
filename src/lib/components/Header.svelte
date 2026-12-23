<script>
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { region } from '$lib/region.js';

	let { spacer = false, variant = 'auto' } = $props(); // 'auto' | 'light' | 'dark'

	let mobileOpen = $state(false);
	let searchOpen = $state(false);
	let searchText = $state('');
	let scrolled = $state(false);

	let activeRegion = $derived($region === 'US' ? 'US' : 'IN');
	let path = $derived(page.url.pathname);

	const navItems = [
		{ label: 'Home', href: '/home', match: (p) => p === '/' || p === '/home' },
		{ label: 'Blogs', href: '/blogs', match: (p) => p === '/blogs' || p.startsWith('/blogs/') },
		{
			label: 'Custom Gifts',
			href: '/gifts',
			match: (p) => p.startsWith('/gifts') || p.startsWith('/routine')
		},
		{ label: 'Admin', href: '/admin/products', match: (p) => p.startsWith('/admin') }
	];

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
		mobileOpen = false;
		await goto(q ? `/?q=${encodeURIComponent(q)}#catalog` : '/#catalog');
	}
</script>

<header class="pointer-events-none fixed inset-x-0 top-0 z-50 w-full transition-colors duration-300">
	<!-- Only blur/tint once scrolled (avoids the muddy band over dark heroes) -->
	<div
		class="pointer-events-none absolute inset-x-0 top-0 h-20 transition-opacity duration-300 md:h-24 {scrolled
			? 'opacity-100'
			: 'opacity-0'}"
		style="
			background: linear-gradient(to bottom, rgba(247, 243, 238, 0.86), rgba(247, 243, 238, 0));
			backdrop-filter: blur(12px);
			-webkit-backdrop-filter: blur(12px);
			-webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 55%, transparent 100%);
			mask-image: linear-gradient(to bottom, #000 0%, #000 55%, transparent 100%);
		"
		aria-hidden="true"
	></div>

	<div class="relative mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 py-4 md:px-10 md:py-5">
		<!-- Left: Brand Wordmark -->
		<a
			href="/"
			class="pointer-events-auto flex shrink-0 flex-col text-[#1C1E1B] no-underline transition hover:opacity-80"
		>
			<span class="font-serif text-xl leading-none tracking-tight md:text-2xl">
				The Order Loft<span class="opacity-50">.</span>
			</span>
			<span class="mt-1 text-[9px] font-medium uppercase tracking-[0.22em] opacity-65">
				Botanicals · {activeRegion}
			</span>
		</a>

		<!-- Center: Frosted Pill Navigation -->
		<nav
			aria-label="Primary"
			class="pointer-events-auto hidden items-center gap-1 rounded-full border border-black/10 bg-[#F7F3EE]/80 p-1 text-[11px] font-medium tracking-wide text-[#1C1E1B] shadow-[0_2px_12px_rgba(28,30,27,0.06)] backdrop-blur-xl md:flex"
		>
			{#each navItems as item (item.href)}
				{@const active = item.match(path)}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="rounded-full px-4 py-1.5 no-underline transition {active
						? 'bg-[#1C1E1B] font-semibold text-[#F7F3EE] shadow-xs'
						: 'text-[#1C1E1B]/70 hover:bg-black/5 hover:text-[#1C1E1B]'}"
				>
					{item.label}
				</a>
			{/each}
		</nav>

		<!-- Right: Search, Region Toggle & Mobile Menu -->
		<div class="pointer-events-auto flex shrink-0 items-center gap-2">
			<button
				type="button"
				onclick={() => {
					searchOpen = !searchOpen;
					if (searchOpen) mobileOpen = false;
				}}
				aria-label="Toggle search"
				class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-[#F7F3EE]/80 text-[#1C1E1B] backdrop-blur-xl transition hover:bg-white/90"
			>
				<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<circle cx="11" cy="11" r="7" />
					<path d="m20 20-3.5-3.5" />
				</svg>
			</button>

			<div
				class="flex items-center rounded-full border border-black/10 bg-[#F7F3EE]/80 p-0.5 text-[10px] font-semibold tracking-wider text-[#1C1E1B] backdrop-blur-xl"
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
			</div>

			<button
				type="button"
				onclick={() => {
					mobileOpen = !mobileOpen;
					if (mobileOpen) searchOpen = false;
				}}
				aria-label="Toggle menu"
				class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-[#F7F3EE]/80 text-xs text-[#1C1E1B] backdrop-blur-xl transition hover:bg-white/90 md:hidden"
			>
				{mobileOpen ? '✕' : '☰'}
			</button>
		</div>
	</div>

	{#if searchOpen}
		<form
			onsubmit={submitSearch}
			class="pointer-events-auto relative mx-auto mt-1 flex w-full max-w-[540px] items-center gap-2 rounded-full border border-black/10 bg-[#F7F3EE]/90 p-1.5 pl-4 shadow-sm backdrop-blur-xl"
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

	{#if mobileOpen}
		<div
			class="pointer-events-auto relative mx-5 mt-1 flex flex-col gap-1 rounded-2xl border border-black/10 bg-[#F7F3EE]/92 p-2.5 text-[#1C1E1B] shadow-sm backdrop-blur-xl md:hidden"
		>
			{#each navItems as item (item.href)}
				{@const active = item.match(path)}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					onclick={() => (mobileOpen = false)}
					class="rounded-xl px-3.5 py-2.5 text-xs no-underline transition {active
						? 'bg-[#1C1E1B] font-semibold text-[#F7F3EE]'
						: 'font-medium text-[#1C1E1B]/80 hover:bg-black/5'}"
				>
					{item.label}
				</a>
			{/each}
		</div>
	{/if}
</header>

{#if spacer}
	<div class="h-20 md:h-24" aria-hidden="true"></div>
{/if}