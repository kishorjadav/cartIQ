<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { region } from '$lib/region.js';

	export let isAdmin = false;

	let drawerOpen = false;
	let paletteOpen = false;
	let query = '';
	let paletteInput;

	let currentPath = page.url.pathname || '/';
	let currentHash = page.url.hash || '';

	$: activeRegion = $region === 'US' ? 'US' : 'IN';

	const activePillStyle =
		'background: #ffffff; color: #0b4f49; box-shadow: 0 2px 8px rgba(18,23,21,0.08);';
	const idlePillStyle = 'color: #59635e;';

	function syncRoute() {
		currentPath = window.location.pathname || page.url.pathname || '/';
		currentHash = window.location.hash || page.url.hash || '';
	}

	function isRouteActive(target, pathname, hash) {
		if (target === '/#routine-lab') return pathname === '/' && hash === '#routine-lab';
		if (target === '/#catalog') return pathname === '/' && hash === '#catalog';
		if (target === '/admin/products') {
			return pathname === '/admin/products' || pathname.startsWith('/admin/products/');
		}
		if (target === '/admin/categories') {
			return pathname === '/admin/categories' || pathname.startsWith('/admin/categories/');
		}
		return pathname === target;
	}

	$: routineActive = isRouteActive('/#routine-lab', currentPath, currentHash);
	$: catalogActive = isRouteActive('/#catalog', currentPath, currentHash);
	$: productsActive = isRouteActive('/admin/products', currentPath, currentHash);
	$: categoriesActive = isRouteActive('/admin/categories', currentPath, currentHash);
	$: homeActive = isRouteActive('/', currentPath, currentHash);

	$: quickDestinations = [
		{ label: 'Home & Geo-Swap', href: '/', tag: 'Storefront' },
		{ label: 'Routine & Conflict Lab', href: '/#routine-lab', tag: 'Tool' },
		{ label: 'Curated Catalog', href: '/#catalog', tag: 'Browse' },
		...(isAdmin
			? [
					{ label: 'Products Admin', href: '/admin/products', tag: 'Admin' },
					{ label: 'Categories Admin', href: '/admin/categories', tag: 'Admin' }
				]
			: [])
	];

	$: matchingDestinations = quickDestinations.filter((item) =>
		item.label.toLowerCase().includes(query.trim().toLowerCase())
	);

	function openPalette() {
		drawerOpen = false;
		paletteOpen = true;
		setTimeout(() => paletteInput?.focus(), 20);
	}

	async function goTo(href) {
		paletteOpen = false;
		drawerOpen = false;
		query = '';
		await goto(href);
		syncRoute();
	}

	function onKeydown(e) {
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			paletteOpen = !paletteOpen;
			if (paletteOpen) setTimeout(() => paletteInput?.focus(), 20);
		} else if (e.key === 'Escape') {
			drawerOpen = false;
			paletteOpen = false;
		}
	}

	afterNavigate(() => {
		syncRoute();
	});

	onMount(() => {
		syncRoute();
		window.addEventListener('keydown', onKeydown);
		window.addEventListener('hashchange', syncRoute);
		return () => {
			window.removeEventListener('keydown', onKeydown);
			window.removeEventListener('hashchange', syncRoute);
		};
	});
</script>

<header
	class="sticky top-3 z-40 mx-auto mt-3 flex w-[min(1200px,calc(100%-1.5rem))] items-center justify-between gap-3 rounded-full px-4 py-2"
	style="background: rgba(255, 255, 255, 0.86); backdrop-filter: blur(16px) saturate(140%); border: 1px solid rgba(18, 23, 21, 0.11); box-shadow: 0 10px 30px rgba(18, 23, 21, 0.06);"
>
	<a
		href="/"
		on:click={() => setTimeout(syncRoute, 0)}
		class="flex shrink-0 items-center gap-2.5 font-extrabold tracking-tight text-[#121715] no-underline"
	>
		<span
			class="grid h-9 w-9 place-items-center rounded-full text-sm text-white"
			style="background: linear-gradient(135deg, #0f6e66, #0b4f49); box-shadow: 0 0 0 2px rgba(15, 110, 102, 0.22);"
		>
			C
		</span>
		<span class="flex flex-col gap-0.5 leading-none">
			<span>The Order Loft</span>
			<span class="text-[10px] font-semibold uppercase tracking-widest text-[#59635e]">Lab</span>
		</span>
	</a>

	<nav
		aria-label="Primary navigation"
		class="hidden items-center gap-1 rounded-full p-1 md:inline-flex"
		style="background: #ece7dc; border: 1px solid rgba(18, 23, 21, 0.06);"
	>
		<a
			href="/#routine-lab"
			aria-current={routineActive ? 'page' : undefined}
			class="rounded-full px-3.5 py-1.5 text-sm font-semibold no-underline transition"
			style={routineActive ? activePillStyle : idlePillStyle}
		>
			Custom Gifts
		</a>
		<a
			href="/#catalog"
			aria-current={catalogActive ? 'page' : undefined}
			class="rounded-full px-3.5 py-1.5 text-sm font-semibold no-underline transition"
			style={catalogActive ? activePillStyle : idlePillStyle}
		>
			Catalog
		</a>
		{#if isAdmin}
			<a
				href="/admin/products"
				aria-current={productsActive ? 'page' : undefined}
				class="rounded-full px-3.5 py-1.5 text-sm font-semibold no-underline transition"
				style={productsActive ? activePillStyle : idlePillStyle}
			>
				Products
			</a>
			<a
				href="/admin/categories"
				aria-current={categoriesActive ? 'page' : undefined}
				class="rounded-full px-3.5 py-1.5 text-sm font-semibold no-underline transition"
				style={categoriesActive ? activePillStyle : idlePillStyle}
			>
				Categories
			</a>
		{/if}
	</nav>

	<div class="flex shrink-0 items-center gap-2 pr-0.5">
		<button
			type="button"
			on:click={openPalette}
			class="hidden h-9 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-[#121715] sm:inline-flex"
			style="border: 1px solid rgba(18, 23, 21, 0.11); cursor: pointer;"
		>
			<span>Jump</span>
			<kbd class="rounded bg-[#ece7dc] px-1.5 py-0.5 text-[10px] text-[#59635e]">⌘K</kbd>
		</button>

		<div
			role="group"
			aria-label="Region selector"
			class="inline-flex items-center rounded-full p-0.5"
			style="background: #ece7dc; border: 1px solid rgba(18, 23, 21, 0.11);"
		>
			<button
				type="button"
				on:click={() => region.set('IN')}
				class="rounded-full px-2.5 py-1 text-xs font-bold transition"
				style={activeRegion === 'IN'
					? 'background: #0f6e66; color: #ffffff; cursor: pointer;'
					: 'color: #59635e; cursor: pointer;'}
			>
				IN
			</button>
			<button
				type="button"
				on:click={() => region.set('US')}
				class="rounded-full px-2.5 py-1 text-xs font-bold transition"
				style={activeRegion === 'US'
					? 'background: #0f6e66; color: #ffffff; cursor: pointer;'
					: 'color: #59635e; cursor: pointer;'}
			>
				US
			</button>
		</div>

		{#if isAdmin}
			<form method="POST" action="/admin/logout" data-sveltekit-reload class="hidden sm:block">
				<button
					type="submit"
					class="h-9 rounded-full px-3.5 text-xs font-bold"
					style="background: #fce8ec; color: #be2e46; border: 1px solid rgba(190, 46, 70, 0.25); cursor: pointer;"
				>
					Logout
				</button>
			</form>
		{/if}

		<button
			type="button"
			aria-expanded={drawerOpen}
			aria-label="Toggle menu"
			on:click={() => (drawerOpen = !drawerOpen)}
			class="grid h-9 w-9 place-items-center rounded-full bg-white text-[#121715] md:hidden"
			style="border: 1px solid rgba(18, 23, 21, 0.11); cursor: pointer;"
		>
			{drawerOpen ? '✕' : '☰'}
		</button>
	</div>
</header>

{#if drawerOpen}
	<div
		role="dialog"
		aria-modal="true"
		aria-label="Mobile menu"
		on:click|self={() => (drawerOpen = false)}
		class="fixed inset-0 z-50 flex justify-end"
		style="background: rgba(18, 23, 21, 0.42); backdrop-filter: blur(4px);"
	>
		<aside
			class="flex h-full w-[min(340px,88vw)] flex-col gap-3 p-5"
			style="background: #f5f2eb; box-shadow: -16px 0 40px rgba(18, 23, 21, 0.18);"
		>
			<div
				class="flex items-center justify-between pb-3"
				style="border-bottom: 1px solid rgba(18, 23, 21, 0.11);"
			>
				<span class="text-base font-bold text-[#121715]">The Order Loft Navigation</span>
				<button
					type="button"
					on:click={() => (drawerOpen = false)}
					class="rounded-full bg-white px-3 py-1 text-xs font-semibold"
					style="border: 1px solid rgba(18, 23, 21, 0.11); cursor: pointer;"
				>
					Close
				</button>
			</div>

			<div class="flex flex-col gap-1.5">
				<a
					href="/" data-sveltekit-preload-data="hover"
					aria-current={homeActive ? 'page' : undefined}
					on:click={() => (drawerOpen = false)}
					class="rounded-xl px-3 py-2 text-sm font-semibold text-[#121715] no-underline hover:bg-white"
				>
					Home
				</a>
				<a
					href="/#routine-lab" data-sveltekit-preload-data="hover"
					aria-current={routineActive ? 'page' : undefined}
					on:click={() => (drawerOpen = false)}
					class="rounded-xl px-3 py-2 text-sm font-semibold text-[#121715] no-underline hover:bg-white"
				>
					Custom Gifts
				</a>
				<a
					href="/#catalog" data-sveltekit-preload-data="hover"
					aria-current={catalogActive ? 'page' : undefined}
					on:click={() => (drawerOpen = false)}
					class="rounded-xl px-3 py-2 text-sm font-semibold text-[#121715] no-underline hover:bg-white"
				>
					Catalog
				</a>
				{#if isAdmin}
					<a
						href="/admin/products" data-sveltekit-preload-data="hover"
						aria-current={productsActive ? 'page' : undefined}
						on:click={() => (drawerOpen = false)}
						class="rounded-xl px-3 py-2 text-sm font-semibold text-[#121715] no-underline hover:bg-white"
					>
						Products Admin
					</a>
					<a
						href="/admin/categories" data-sveltekit-preload-data="hover"
						aria-current={categoriesActive ? 'page' : undefined}
						on:click={() => (drawerOpen = false)}
						class="rounded-xl px-3 py-2 text-sm font-semibold text-[#121715] no-underline hover:bg-white"
					>
						Categories Admin
					</a>
				{/if}
			</div>

			<button
				type="button"
				on:click={openPalette}
				class="rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#121715]"
				style="border: 1px solid rgba(18, 23, 21, 0.11); cursor: pointer;"
			>
				Quick Jump Palette (⌘K)
			</button>

			{#if isAdmin}
				<form method="POST" action="/admin/logout" data-sveltekit-reload class="mt-auto">
					<button
						type="submit"
						class="w-full rounded-full py-2.5 text-xs font-bold"
						style="background: #fce8ec; color: #be2e46; border: 1px solid rgba(190, 46, 70, 0.25); cursor: pointer;"
					>
						Logout Admin
					</button>
				</form>
			{/if}
		</aside>
	</div>
{/if}

{#if paletteOpen}
	<div
		role="dialog"
		aria-modal="true"
		aria-label="Quick jump"
		on:click|self={() => (paletteOpen = false)}
		class="fixed inset-0 z-50 grid place-items-start justify-center pt-[12vh]"
		style="background: rgba(18, 23, 21, 0.48); backdrop-filter: blur(5px);"
	>
		<div
			class="w-[min(540px,calc(100%-1.5rem))] overflow-hidden rounded-2xl bg-white"
			style="border: 1px solid rgba(18, 23, 21, 0.11); box-shadow: 0 24px 64px rgba(18, 23, 21, 0.24);"
		>
			<div
				class="flex items-center gap-2 px-4 py-3"
				style="border-bottom: 1px solid rgba(18, 23, 21, 0.11);"
			>
				<input
					bind:this={paletteInput}
					bind:value={query}
					type="text"
					placeholder="Jump to section or admin route..."
					class="w-full bg-transparent text-sm outline-none"
				/>
				<button
					type="button"
					on:click={() => (paletteOpen = false)}
					class="text-xs font-semibold text-[#59635e]"
					style="cursor: pointer;"
				>
					ESC
				</button>
			</div>

			<ul class="max-h-72 overflow-y-auto divide-y divide-black/10">
				{#each matchingDestinations as item}
					<li>
						<button
							type="button"
							on:click={() => goTo(item.href)}
							class="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-[#f5f2eb]"
							style="cursor: pointer;"
						>
							<span class="font-semibold text-[#121715]">{item.label}</span>
							<span
								class="rounded-full px-2.5 py-0.5 text-xs font-bold"
								style="background: #e3f1ef; color: #0b4f49;"
							>
								{item.tag}
							</span>
						</button>
					</li>
				{:else}
					<li class="px-4 py-6 text-center text-sm text-[#59635e]">No matching destination</li>
				{/each}
			</ul>
		</div>
	</div>
{/if}