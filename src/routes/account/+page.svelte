<script>
	import MyProfilePage from '$lib/components/account/MyProfilePage.svelte';
	import MyOrdersPage from '$lib/components/account/MyOrdersPage.svelte';
	import ChangePasswordPage from '$lib/components/account/ChangePasswordPage.svelte';

	let { data, form } = $props();
	let view = $state('menu'); // 'menu' | 'profile' | 'orders' | 'password'

	const user = $derived(form?.success && form?.user ? form.user : data?.user);
	const orders = $derived(Array.isArray(data?.orders) ? data.orders : []);

	const initials = $derived.by(() => {
		const raw = (user?.full_name || user?.email || 'OL').trim();
		const parts = raw.split(/\s+/).filter(Boolean);
		return parts.length >= 2
			? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
			: raw.slice(0, 2).toUpperCase();
	});

	const formattedAddress = $derived.by(() =>
		[
			user?.address,
			user?.landmark && `Near ${user.landmark}`,
			user?.city,
			user?.state,
			user?.pincode && `- ${user.pincode}`
		]
			.filter(Boolean)
			.join(', ')
			.replace(', - ', ' - ')
	);

	const activeOrdersCount = $derived(
		orders.filter((o) => !['delivered', 'cancelled', 'refunded'].includes(String(o?.status || '').toLowerCase())).length
	);

	const totalSpend = $derived(
		orders.reduce((sum, o) => sum + Number(o?.total_amount || 0), 0)
	);

	const formatINR = (amount) =>
		new Intl.NumberFormat('en-IN', {
			style: 'currency',
			currency: 'INR',
			maximumFractionDigits: 0
		}).format(amount);

	async function logout() {
		try {
			await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
		} finally {
			window.location.href = '/login';
		}
	}
</script>

<div class="min-h-screen bg-[#FAF5EE] px-3 pt-20 pb-24 text-[#1E251A] md:px-6 lg:px-8 lg:pt-24 lg:pb-12">
	{#if !user}
		<div class="mx-auto max-w-md rounded-[28px] border border-[#1E251A]/[0.08] bg-[#FFFFFF] p-6 text-center shadow-[0_14px_38px_-22px_rgba(30,37,26,0.18)]">
			<p class="text-[10.5px] font-bold tracking-[0.18em] text-[#4E5C46] uppercase">Account</p>
			<h1 class="mt-2 text-[22px] font-semibold tracking-[-0.025em] text-[#1E251A]">Not Logged In</h1>
			<p class="mt-1.5 text-sm text-[#4E5C46]">Sign in to view your profile and orders.</p>
			<a
				href="/login?next=%2Faccount"
				class="mt-5 inline-flex w-full items-center justify-center rounded-full bg-[#2E3B29] px-5 py-3 text-sm font-semibold text-[#FAF5EE] shadow-[0_10px_24px_-10px_rgba(46,59,41,0.45)] transition hover:bg-[#4E5C46]"
			>
				Login
			</a>
		</div>
	{:else}
		<!-- ================= DESKTOP TWO-COLUMN (>= 1024px) ================= -->
		<div class="mx-auto hidden h-[900px] max-w-6xl grid-cols-[340px_minmax(0,1fr)] overflow-hidden rounded-[28px] border border-[#1E251A]/[0.08] bg-[#FFFFFF] shadow-[0_20px_48px_-24px_rgba(30,37,26,0.2)] lg:grid">
			<aside class="flex flex-col justify-between border-r border-[#1E251A]/[0.07] bg-[#FAF5EE]/75 px-6 pt-5 pb-6">
				<div>
					<!-- Top bar with circular buttons -->
					<div class="flex items-center justify-between">
						<a
							href="/"
							aria-label="Back to store"
							class="flex h-10 w-10 items-center justify-center rounded-full border border-[#1E251A]/[0.09] bg-[#FFFFFF] text-lg text-[#1E251A] shadow-[0_2px_8px_rgba(30,37,26,0.04)] transition hover:bg-[#E9E3D6]/70"
						>
							‹
						</a>
						<span class="text-[10.5px] font-bold tracking-[0.18em] text-[#4E5C46] uppercase">Account</span>
						<button
							type="button"
							onclick={() => (view = 'password')}
							aria-label="Security settings"
							class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#1E251A]/[0.09] bg-[#FFFFFF] text-[#2E3B29] shadow-[0_2px_8px_rgba(30,37,26,0.04)] transition hover:bg-[#E9E3D6]/70"
						>
							⚙
						</button>
					</div>

					<!-- Centered avatar + forest edit badge -->
					<div class="mt-6 flex flex-col items-center text-center">
						<div class="relative">
							<div class="flex h-22 w-22 items-center justify-center overflow-hidden rounded-full bg-[#E9E3D6] text-2xl font-semibold text-[#2E3B29] ring-1 ring-[#1E251A]/[0.08]">
								{#if user?.avatar_url}
									<img src={user.avatar_url} alt={user.full_name || 'Profile'} class="h-full w-full object-cover" />
								{:else}
									{initials}
								{/if}
							</div>
							<button
								type="button"
								onclick={() => (view = 'profile')}
								aria-label="Edit profile"
								class="absolute right-0 bottom-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-[#FFFFFF] bg-[#2E3B29] text-xs text-[#FAF5EE] shadow-sm transition hover:bg-[#4E5C46]"
							>
								✎
							</button>
						</div>
						<h1 class="mt-3.5 text-lg font-semibold tracking-[-0.02em] text-[#1E251A]">{user?.full_name || 'Account'}</h1>
						<p class="mt-0.5 text-xs text-[#4E5C46]">{user?.email || ''}</p>
					</div>

					<!-- Navigation rows with warm icon tiles -->
					<nav class="mt-6 space-y-1.5" aria-label="Account sections">
						<button
							type="button"
							onclick={() => (view = 'profile')}
							class={view === 'profile'
								? 'flex w-full cursor-pointer items-center gap-3 rounded-2xl bg-[#E9E3D6]/85 px-3 py-2.5 text-left text-sm font-semibold text-[#1E251A]'
								: 'flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-[#1E251A] transition hover:bg-[#E9E3D6]/50'}
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#2E3B29] shadow-[0_1px_4px_rgba(30,37,26,0.04)]">★</span>
							<span class="flex-1">My Profile</span>
							<span class="text-[#4E5C46]/60">›</span>
						</button>

						<button
							type="button"
							onclick={() => (view = 'orders')}
							class={view === 'orders'
								? 'flex w-full cursor-pointer items-center gap-3 rounded-2xl bg-[#E9E3D6]/85 px-3 py-2.5 text-left text-sm font-semibold text-[#1E251A]'
								: 'flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-[#1E251A] transition hover:bg-[#E9E3D6]/50'}
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#2E3B29] shadow-[0_1px_4px_rgba(30,37,26,0.04)]">▤</span>
							<span class="flex-1">My Orders</span>
							<span class="rounded-full bg-[#FFFFFF] px-2 py-0.5 text-xs font-semibold text-[#2E3B29] tabular-nums">{orders.length}</span>
							<span class="text-[#4E5C46]/60">›</span>
						</button>

						<button
							type="button"
							onclick={() => (view = 'password')}
							class={view === 'password'
								? 'flex w-full cursor-pointer items-center gap-3 rounded-2xl bg-[#E9E3D6]/85 px-3 py-2.5 text-left text-sm font-semibold text-[#1E251A]'
								: 'flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-[#1E251A] transition hover:bg-[#E9E3D6]/50'}
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#2E3B29] shadow-[0_1px_4px_rgba(30,37,26,0.04)]">⛨</span>
							<span class="flex-1">Change Password</span>
							<span class="text-[#4E5C46]/60">›</span>
						</button>

						<a
							href="/cart"
							class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-[#1E251A] transition hover:bg-[#E9E3D6]/50"
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#2E3B29] shadow-[0_1px_4px_rgba(30,37,26,0.04)]">🛍</span>
							<span class="flex-1">Shopping Cart</span>
							<span class="text-[#4E5C46]/60">›</span>
						</a>

						<a
							href="/blogs"
							class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-[#1E251A] transition hover:bg-[#E9E3D6]/50"
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#2E3B29] shadow-[0_1px_4px_rgba(30,37,26,0.04)]">🛍</span>
							<span class="flex-1">Blog</span>
							<span class="text-[#4E5C46]/60">›</span>
						</a>

						<a
							href="https://wa.me/919008527266"
							target="_blank"
							rel="noopener noreferrer"
							class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-[#1E251A] transition hover:bg-[#E9E3D6]/50"
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#2E3B29] shadow-[0_1px_4px_rgba(30,37,26,0.04)]">◎</span>
							<span class="flex-1">WhatsApp Support</span>
							<span class="text-[#4E5C46]/60">›</span>
						</a>
					</nav>
				</div>

				<div class="mt-6 border-t border-[#1E251A]/[0.07] pt-3">
					<button
						type="button"
						onclick={logout}
						class="flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-[#991b1b] transition hover:bg-[#D6AF91]/25"
					>
						<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D6AF91]/25 text-[#991b1b]">↪</span>
						<span>Logout</span>
					</button>
				</div>
			</aside>

			<main class="flex h-full min-h-0 flex-col overflow-hidden bg-[#FFFFFF] p-8 xl:p-10">
				<!-- Stat strip stays fixed at top of right pane -->
				<div class="mb-7 grid shrink-0 grid-cols-2 divide-x divide-[#1E251A]/[0.08] rounded-2xl border border-[#1E251A]/[0.07] bg-[#FAF5EE] py-4 text-center">
					<button type="button" onclick={() => (view = 'orders')} class="cursor-pointer px-3 transition hover:opacity-80">
						<p class="text-lg font-bold text-[#1E251A] tabular-nums">{orders.length}</p>
						<p class="mt-0.5 text-xs text-[#4E5C46]">Total Orders</p>
					</button>
					<button type="button" onclick={() => (view = 'orders')} class="cursor-pointer px-3 transition hover:opacity-80">
						<p class="text-lg font-bold text-[#2E3B29] tabular-nums">{activeOrdersCount}</p>
						<p class="mt-0.5 text-xs text-[#4E5C46]">In Progress</p>
					</button>
				</div>

				{#if view === 'profile'}
					<div class="min-h-0 flex-1 overflow-y-auto pr-1">
						<MyProfilePage {user} {form} embedded={true} onBack={() => (view = 'menu')} />
					</div>
				{:else if view === 'orders'}
					<div class="orders-scroll min-h-0 flex-1 overflow-y-auto pr-1">
						<MyOrdersPage {orders} defaultAddress={formattedAddress} embedded={true} onBack={() => (view = 'menu')} />
					</div>
				{:else if view === 'password'}
					<div class="min-h-0 flex-1 overflow-y-auto pr-1">
						<ChangePasswordPage email={user?.email || ''} {form} embedded={true} onBack={() => (view = 'menu')} />
					</div>
				{:else}
					<div class="rounded-2xl border border-[#1E251A]/[0.07] bg-[#FAF5EE] p-6">
						<div class="flex flex-wrap items-center justify-between gap-4">
							<div>
								<p class="text-[10.5px] font-bold tracking-[0.16em] text-[#4E5C46] uppercase">Delivery Destination</p>
								<p class="mt-1 text-sm font-medium text-[#1E251A]">{formattedAddress || 'No delivery address saved yet.'}</p>
							</div>
							<div class="flex gap-2.5">
								<button
									type="button"
									onclick={() => (view = 'profile')}
									class="cursor-pointer rounded-full bg-[#2E3B29] px-4 py-2 text-xs font-semibold text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.2)] transition hover:bg-[#4E5C46]"
								>
									Edit Profile
								</button>
								<a
									href="/checkout"
									class="rounded-full border border-[#1E251A]/[0.12] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#1E251A] transition hover:bg-[#E9E3D6]/70"
								>
									Checkout
								</a>
							</div>
						</div>
					</div>
				{/if}
			</main>
		</div>

		<!-- ================= MOBILE SHEET (< 1024px) ================= -->
		<div class="lg:hidden">
			{#if view === 'profile'}
				<MyProfilePage {user} {form} onBack={() => (view = 'menu')} />
			{:else if view === 'orders'}
				<MyOrdersPage {orders} defaultAddress={formattedAddress} onBack={() => (view = 'menu')} />
			{:else if view === 'password'}
				<ChangePasswordPage email={user?.email || ''} {form} onBack={() => (view = 'menu')} />
			{:else}
				<div class="rounded-[28px] border border-[#1E251A]/[0.08] bg-[#FFFFFF] px-5 pt-5 pb-6 shadow-[0_14px_38px_-22px_rgba(30,37,26,0.2)]">
					<div class="flex items-center justify-between">
						<a
							href="/"
							aria-label="Back"
							class="flex h-10 w-10 items-center justify-center rounded-full border border-[#1E251A]/[0.09] bg-[#FAF5EE] text-lg text-[#1E251A]"
						>
							‹
						</a>
						<span class="text-sm font-semibold tracking-[-0.015em] text-[#1E251A]">Account</span>
						<button
							type="button"
							onclick={() => (view = 'password')}
							aria-label="Security settings"
							class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#1E251A]/[0.09] bg-[#FAF5EE] text-[#2E3B29]"
						>
							⚙
						</button>
					</div>

					<div class="mt-5 flex flex-col items-center text-center">
						<div class="relative">
							<div class="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#E9E3D6] text-2xl font-semibold text-[#2E3B29] ring-1 ring-[#1E251A]/[0.08]">
								{#if user?.avatar_url}
									<img src={user.avatar_url} alt={user.full_name || 'Profile'} class="h-full w-full object-cover" />
								{:else}
									{initials}
								{/if}
							</div>
							<button
								type="button"
								onclick={() => (view = 'profile')}
								aria-label="Edit profile"
								class="absolute right-0 bottom-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-[#FFFFFF] bg-[#2E3B29] text-xs text-[#FAF5EE]"
							>
								✎
							</button>
						</div>
						<h1 class="mt-3.5 text-lg font-semibold tracking-[-0.02em] text-[#1E251A]">{user?.full_name || 'Account'}</h1>
						<p class="mt-0.5 text-xs text-[#4E5C46]">{user?.email || ''}</p>
					</div>

					<div class="mt-5 grid grid-cols-2 divide-x divide-[#1E251A]/[0.08] rounded-2xl bg-[#FAF5EE] py-3.5 text-center">
						<button type="button" onclick={() => (view = 'orders')} class="cursor-pointer px-2">
							<p class="text-sm font-bold text-[#1E251A] tabular-nums">{orders.length}</p>
							<p class="text-[11px] text-[#4E5C46]">Orders</p>
						</button>
						<button type="button" onclick={() => (view = 'orders')} class="cursor-pointer px-2">
							<p class="text-sm font-bold text-[#2E3B29] tabular-nums">{activeOrdersCount}</p>
							<p class="text-[11px] text-[#4E5C46]">Active</p>
						</button>
					</div>

					<div class="mt-5 space-y-1.5">
						<button
							type="button"
							onclick={() => (view = 'profile')}
							class="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-2 py-2.5 text-left text-sm text-[#1E251A] transition hover:bg-[#FAF5EE]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF5EE] text-[#2E3B29]">★</span>
							<span class="flex-1 font-medium">My Profile</span>
							<span class="text-[#4E5C46]/60">›</span>
						</button>

						<button
							type="button"
							onclick={() => (view = 'orders')}
							class="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-2 py-2.5 text-left text-sm text-[#1E251A] transition hover:bg-[#FAF5EE]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF5EE] text-[#2E3B29]">▤</span>
							<span class="flex-1 font-medium">My Orders</span>
							<span class="rounded-full bg-[#FAF5EE] px-2 py-0.5 text-xs font-semibold text-[#2E3B29] tabular-nums">{orders.length}</span>
							<span class="text-[#4E5C46]/60">›</span>
						</button>

						<button
							type="button"
							onclick={() => (view = 'password')}
							class="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-2 py-2.5 text-left text-sm text-[#1E251A] transition hover:bg-[#FAF5EE]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF5EE] text-[#2E3B29]">⛨</span>
							<span class="flex-1 font-medium">Change Password</span>
							<span class="text-[#4E5C46]/60">›</span>
						</button>

						<a
							href="/cart"
							class="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-sm text-[#1E251A] transition hover:bg-[#FAF5EE]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF5EE] text-[#2E3B29]">🛍</span>
							<span class="flex-1 font-medium">Shopping Cart</span>
							<span class="text-[#4E5C46]/60">›</span>
						</a>

						<a
							href="/blogs"
							class="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-sm text-[#1E251A] transition hover:bg-[#FAF5EE]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF5EE] text-[#2E3B29]">🛍</span>
							<span class="flex-1 font-medium">Blogs</span>
							<span class="text-[#4E5C46]/60">›</span>
						</a>

						<a
							href="https://wa.me/919008527266"
							target="_blank"
							rel="noopener noreferrer"
							class="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-sm text-[#1E251A] transition hover:bg-[#FAF5EE]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF5EE] text-[#2E3B29]">◎</span>
							<span class="flex-1 font-medium">WhatsApp Support</span>
							<span class="text-[#4E5C46]/60">›</span>
						</a>

						<button
							type="button"
							onclick={logout}
							class="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-2 py-2.5 text-left text-sm font-medium text-[#991b1b] transition hover:bg-[#D6AF91]/25"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D6AF91]/25 text-[#991b1b]">↪</span>
							<span>Logout</span>
						</button>
					</div>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.orders-scroll {
		scrollbar-width: thin;
		scrollbar-color: #d6af91 #faf5ee;
		overscroll-behavior: contain;
	}

	.orders-scroll::-webkit-scrollbar {
		width: 7px;
	}

	.orders-scroll::-webkit-scrollbar-track {
		background: #faf5ee;
		border-radius: 9999px;
	}

	.orders-scroll::-webkit-scrollbar-thumb {
		background: #d6af91;
		border-radius: 9999px;
	}

	.orders-scroll::-webkit-scrollbar-thumb:hover {
		background: #2e3b29;
	}
</style>