<script>
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { region } from '$lib/region.js';

	let mobileOpen = $state(false);
	let searchOpen = $state(false);
	let searchText = $state('');

	let activeRegion = $derived($region === 'US' ? 'US' : 'IN');
	let path = $derived(page.url.pathname);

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

<header class="sticky top-0 z-50 w-full px-3 pt-3 sm:px-6 sm:pt-4">
	<div
		class="glass-panel mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between rounded-2xl px-4 sm:px-6"
	>
		<a href="/" class="flex shrink-0 items-center gap-2.5 no-underline">
			<span
				class="flex h-9 w-9 items-center justify-center rounded-xl text-base font-black"
				style="background: rgba(139, 194, 122, 0.16); border: 1px solid rgba(226, 235, 222, 0.24); color: #dcefd4;"
			>
				🌿
			</span>
			<span class="text-base font-extrabold tracking-tight text-[#eef2ec] sm:text-lg">
				Cart IQ<span class="text-[#8bc27a]">.</span> 
			</span>
		</a>

		<nav class="hidden items-center gap-7 text-sm font-medium md:flex">
			<a
				href="/"
				class="no-underline transition {path === '/' ? 'text-[#e8f5e3]' : 'text-[#b2c0ad] hover:text-white'}"
			>
				Home
			</a>
			<a href="/#catalog" class="text-[#b2c0ad] no-underline transition hover:text-white">
				Collections ▾
			</a>
			<a
				href="/routine"
				class="no-underline transition {path.startsWith('/routine') ? 'text-[#e8f5e3]' : 'text-[#b2c0ad] hover:text-white'}"
			>
				Routine Lab
			</a>
			<a
				href="/admin/products"
				class="no-underline transition {path.startsWith('/admin') ? 'text-[#e8f5e3]' : 'text-[#b2c0ad] hover:text-white'}"
			>
				Admin
			</a>
		</nav>

		<div class="flex shrink-0 items-center gap-2 sm:gap-3">
			<button
				type="button"
				onclick={() => (searchOpen = !searchOpen)}
				aria-label="Toggle search"
				class="flex h-9 w-9 items-center justify-center rounded-xl text-sm text-[#eef2ec] transition hover:bg-white/10"
				style="cursor: pointer;"
			>
				🔍
			</button>

			<div
				class="flex items-center rounded-full p-0.5 text-[11px] font-extrabold"
				style="background: rgba(18, 23, 16, 0.8); border: 1px solid rgba(226, 235, 222, 0.18);"
			>
				<button
					type="button"
					onclick={() => setRegion('IN')}
					class="rounded-full px-2.5 py-1 transition"
					style={activeRegion === 'IN'
						? 'background: rgba(139, 194, 122, 0.28); border: 1px solid rgba(199, 240, 184, 0.5); color: #eef2ec; cursor: pointer;'
						: 'color: #9aa696; cursor: pointer;'}
				>
					IN
				</button>
				<button
					type="button"
					onclick={() => setRegion('US')}
					class="rounded-full px-2.5 py-1 transition"
					style={activeRegion === 'US'
						? 'background: rgba(139, 194, 122, 0.28); border: 1px solid rgba(199, 240, 184, 0.5); color: #eef2ec; cursor: pointer;'
						: 'color: #9aa696; cursor: pointer;'}
				>
					US
				</button>
			</div>

			<button
				type="button"
				onclick={() => (mobileOpen = !mobileOpen)}
				aria-label="Toggle menu"
				class="flex h-9 w-9 items-center justify-center rounded-xl text-base text-[#eef2ec] md:hidden"
				style="background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(226, 235, 222, 0.2); cursor: pointer;"
			>
				{mobileOpen ? '✕' : '☰'}
			</button>
		</div>
	</div>

	{#if searchOpen}
		<form
			onsubmit={submitSearch}
			class="glass-panel mx-auto mt-2 flex w-full max-w-[1280px] items-center gap-2 rounded-2xl p-2.5"
		>
			<input
				type="search"
				bind:value={searchText}
				placeholder="Search skincare, actives, brands..."
				class="flex-1 rounded-xl bg-transparent px-3.5 py-2 text-sm text-[#eef2ec] placeholder-[#9aa696]/75 outline-none"
			/>
			<button
				type="submit"
				class="glass-pill-btn rounded-xl px-4 py-2 text-xs font-extrabold text-[#eef2ec]"
				style="cursor: pointer;"
			>
				Search
			</button>
		</form>
	{/if}

	{#if mobileOpen}
		<div class="glass-panel mx-auto mt-2 flex w-full max-w-[1280px] flex-col gap-1 rounded-2xl p-3 md:hidden">
			<a href="/" onclick={() => (mobileOpen = false)} class="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#eef2ec] no-underline hover:bg-white/10">Home</a>
			<a href="/#catalog" onclick={() => (mobileOpen = false)} class="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#eef2ec] no-underline hover:bg-white/10">Catalog</a>
			<a href="/routine" onclick={() => (mobileOpen = false)} class="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#eef2ec] no-underline hover:bg-white/10">Routine Lab</a>
			<a href="/admin/products" onclick={() => (mobileOpen = false)} class="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#dcefd4] no-underline hover:bg-white/10">Admin Products</a>
		</div>
	{/if}
</header>