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

<div class="min-h-screen bg-[#f5f2ec] px-3 pt-20 pb-24 text-[#2b2720] md:px-6 lg:px-8 lg:pt-24 lg:pb-12">
	{#if !user}
		<div class="mx-auto max-w-md rounded-[28px] border border-[#ebe5db] bg-white p-6 text-center shadow-sm">
			<p class="text-xs font-semibold tracking-[0.14em] text-[#6f675b] uppercase">Account</p>
			<h1 class="mt-2 text-xl font-semibold text-[#2b2720]">Not Logged In</h1>
			<p class="mt-1 text-sm text-[#6f675b]">Sign in to view your profile and orders.</p>
			<a
				href="/login?next=%2Faccount"
				class="mt-5 inline-flex w-full items-center justify-center rounded-full bg-[#5a4d24] px-5 py-3 text-sm font-semibold text-white"
			>
				Login
			</a>
		</div>
	{:else}
		<!-- ================= DESKTOP TWO-COLUMN (>= 1024px) ================= -->
		<div class="mx-auto h-[900px] hidden max-w-6xl grid-cols-[340px_minmax(0,1fr)] overflow-hidden rounded-[28px] border border-[#ebe5db] bg-white shadow-[0_18px_46px_-26px_rgba(43,39,32,0.22)] lg:grid">
			<aside class="flex flex-col justify-between border-r border-[#ebe5db] bg-[#fcfbf8] px-6 pt-5 pb-6">
				<div>
					<!-- Top bar with circular buttons -->
					<div class="flex items-center justify-between">
						<a
							href="/"
							aria-label="Back to store"
							class="flex h-10 w-10 items-center justify-center rounded-full border border-[#ebe5db] bg-white text-lg text-[#2b2720] transition hover:bg-[#f5f2ec]"
						>
							‹
						</a>
						<span class="text-xs font-semibold tracking-[0.14em] text-[#6f675b] uppercase">Account</span>
						<button
							type="button"
							onclick={() => (view = 'password')}
							aria-label="Security settings"
							class="flex h-10 w-10 items-center justify-center rounded-full border border-[#ebe5db] bg-white text-[#5a4d24] transition hover:bg-[#f5f2ec]"
						>
							⚙
						</button>
					</div>

					<!-- Centered avatar + olive edit badge -->
					<div class="mt-6 flex flex-col items-center text-center">
						<div class="relative">
							<div class="flex h-22 w-22 items-center justify-center overflow-hidden rounded-full bg-[#efe8dc] text-2xl font-semibold text-[#5a4d24]">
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
								class="absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#5a4d24] text-xs text-white shadow-sm"
							>
								✎
							</button>
						</div>
						<h1 class="mt-3.5 text-lg font-bold text-[#2b2720]">{user?.full_name || 'Account'}</h1>
						<p class="text-xs text-[#6f675b]">{user?.email || ''}</p>
					</div>

					<!-- Navigation rows with sand icon tiles -->
					<nav class="mt-6 space-y-1.5" aria-label="Account sections">
						<button
							type="button"
							onclick={() => (view = 'profile')}
							class={view === 'profile'
								? 'flex w-full items-center gap-3 rounded-2xl bg-[#f3eee5] px-3 py-2.5 text-left text-sm font-semibold text-[#2b2720]'
								: 'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-[#2b2720] hover:bg-[#f5f2ec]'}
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f3eee5] text-[#5a4d24]">★</span>
							<span class="flex-1">My Profile</span>
							<span class="text-[#9c9284]">›</span>
						</button>

						<button
							type="button"
							onclick={() => (view = 'orders')}
							class={view === 'orders'
								? 'flex w-full items-center gap-3 rounded-2xl bg-[#f3eee5] px-3 py-2.5 text-left text-sm font-semibold text-[#2b2720]'
								: 'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-[#2b2720] hover:bg-[#f5f2ec]'}
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f3eee5] text-[#5a4d24]">▤</span>
							<span class="flex-1">My Orders</span>
							<span class="text-xs font-medium text-[#6f675b]">{orders.length}</span>
							<span class="text-[#9c9284]">›</span>
						</button>

						<button
							type="button"
							onclick={() => (view = 'password')}
							class={view === 'password'
								? 'flex w-full items-center gap-3 rounded-2xl bg-[#f3eee5] px-3 py-2.5 text-left text-sm font-semibold text-[#2b2720]'
								: 'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-[#2b2720] hover:bg-[#f5f2ec]'}
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f3eee5] text-[#5a4d24]">⛨</span>
							<span class="flex-1">Change Password</span>
							<span class="text-[#9c9284]">›</span>
						</button>

						<a
							href="/cart"
							class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-[#2b2720] hover:bg-[#f5f2ec]"
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f3eee5] text-[#5a4d24]">🛍</span>
							<span class="flex-1">Shopping Cart</span>
							<span class="text-[#9c9284]">›</span>
						</a>

						<a
							href="https://wa.me/919008527266"
							target="_blank"
							rel="noopener noreferrer"
							class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-[#2b2720] hover:bg-[#f5f2ec]"
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f3eee5] text-[#5a4d24]">◎</span>
							<span class="flex-1">WhatsApp Support</span>
							<span class="text-[#9c9284]">›</span>
						</a>
					</nav>
				</div>

				<div class="mt-6 border-t border-[#ebe5db] pt-3">
					<button
						type="button"
						onclick={logout}
						class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-[#b91c1c] hover:bg-[#fef2f2]"
					>
						<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fef2f2] text-[#b91c1c]">↪</span>
						<span>Logout</span>
					</button>
				</div>
			</aside>

		<main class="flex h-full min-h-0 flex-col overflow-hidden bg-white p-8 xl:p-10">
	<!-- Stat strip stays fixed at top of right pane -->
	<div class="mb-7 grid shrink-0 grid-cols-2 divide-x divide-[#e5dfd4] rounded-2xl border border-[#ebe5db] bg-[#faf7f2] py-4 text-center">
		<button type="button" onclick={() => (view = 'orders')} class="px-3">
			<p class="text-base font-bold text-[#2b2720]">{orders.length}</p>
			<p class="mt-0.5 text-xs text-[#6f675b]">Total Orders</p>
		</button>
		<button type="button" onclick={() => (view = 'orders')} class="px-3">
			<p class="text-base font-bold text-[#2b2720]">{activeOrdersCount}</p>
			<p class="mt-0.5 text-xs text-[#6f675b]">In Progress</p>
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
		<div class="rounded-2xl border border-[#ebe5db] bg-[#fcfbf8] p-6">
			<div class="flex flex-wrap items-center justify-between gap-4">
				<div>
					<p class="text-xs font-semibold tracking-[0.12em] text-[#6f675b] uppercase">Delivery Destination</p>
					<p class="mt-1 text-sm font-medium text-[#2b2720]">{formattedAddress || 'No delivery address saved yet.'}</p>
				</div>
				<div class="flex gap-2.5">
					<button
						type="button"
						onclick={() => (view = 'profile')}
						class="rounded-full bg-[#5a4d24] px-4 py-2 text-xs font-semibold text-white"
					>
						Edit Profile
					</button>
					<a
						href="/checkout"
						class="rounded-full border border-[#ebe5db] bg-white px-4 py-2 text-xs font-semibold text-[#2b2720]"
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
				<div class="max-w-[420px] rounded-[28px] border border-[#ebe5db] bg-white px-5 pt-5 pb-6 shadow-[0_14px_38px_-22px_rgba(43,39,32,0.22)]">
					<div class="flex items-center justify-between">
						<a
							href="/"
							aria-label="Back"
							class="flex h-10 w-10 items-center justify-center rounded-full border border-[#ebe5db] bg-[#fcfbf8] text-lg text-[#2b2720]"
						>
							‹
						</a>
						<span class="text-sm font-semibold text-[#2b2720]">Account</span>
						<button
							type="button"
							onclick={() => (view = 'password')}
							aria-label="Security settings"
							class="flex h-10 w-10 items-center justify-center rounded-full border border-[#ebe5db] bg-[#fcfbf8] text-[#5a4d24]"
						>
							⚙
						</button>
					</div>

					<div class="mt-5 flex flex-col items-center text-center">
						<div class="relative">
							<div class="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#efe8dc] text-2xl font-semibold text-[#5a4d24]">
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
								class="absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#5a4d24] text-xs text-white"
							>
								✎
							</button>
						</div>
						<h1 class="mt-3.5 text-lg font-bold text-[#2b2720]">{user?.full_name || 'Account'}</h1>
						<p class="text-xs text-[#6f675b]">{user?.email || ''}</p>
					</div>

					<div class="mt-5 grid grid-cols-2 divide-x divide-[#e5dfd4] rounded-2xl bg-[#faf7f2] py-3.5 text-center">
						<button type="button" onclick={() => (view = 'orders')} class="px-2">
							<p class="text-sm font-bold text-[#2b2720]">{orders.length}</p>
							<p class="text-[11px] text-[#6f675b]">Orders</p>
						</button>
						<button type="button" onclick={() => (view = 'orders')} class="px-2">
							<p class="text-sm font-bold text-[#2b2720]">{activeOrdersCount}</p>
							<p class="text-[11px] text-[#6f675b]">Active</p>
						</button>
						<!-- <button type="button" onclick={() => (view = 'profile')} class="px-2">
							<p class="text-sm font-bold text-[#2b2720]">{formatINR(totalSpend)}</p>
							<p class="text-[11px] text-[#6f675b]">Spent</p>
						</button> -->
					</div>

					<div class="mt-5 space-y-1.5">
						<button
							type="button"
							onclick={() => (view = 'profile')}
							class="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-left text-sm text-[#2b2720] hover:bg-[#faf7f2]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#faf7f2] text-[#5a4d24]">★</span>
							<span class="flex-1 font-medium">My Profile</span>
							<span class="text-[#9c9284]">›</span>
						</button>

						<button
							type="button"
							onclick={() => (view = 'orders')}
							class="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-left text-sm text-[#2b2720] hover:bg-[#faf7f2]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#faf7f2] text-[#5a4d24]">▤</span>
							<span class="flex-1 font-medium">My Orders</span>
							<span class="text-xs text-[#6f675b]">{orders.length}</span>
							<span class="text-[#9c9284]">›</span>
						</button>

						<button
							type="button"
							onclick={() => (view = 'password')}
							class="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-left text-sm text-[#2b2720] hover:bg-[#faf7f2]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#faf7f2] text-[#5a4d24]">⛨</span>
							<span class="flex-1 font-medium">Change Password</span>
							<span class="text-[#9c9284]">›</span>
						</button>

						<a
							href="/cart"
							class="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-sm text-[#2b2720] hover:bg-[#faf7f2]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#faf7f2] text-[#5a4d24]">🛍</span>
							<span class="flex-1 font-medium">Shopping Cart</span>
							<span class="text-[#9c9284]">›</span>
						</a>

						<a
							href="https://wa.me/919008527266"
							target="_blank"
							rel="noopener noreferrer"
							class="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-sm text-[#2b2720] hover:bg-[#faf7f2]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#faf7f2] text-[#5a4d24]">◎</span>
							<span class="flex-1 font-medium">WhatsApp Support</span>
							<span class="text-[#9c9284]">›</span>
						</a>

						<button
							type="button"
							onclick={logout}
							class="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-left text-sm font-medium text-[#b91c1c] hover:bg-[#fef2f2]"
						>
							<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fef2f2] text-[#b91c1c]">↪</span>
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
	scrollbar-color: #d6cbb8 #faf7f2;
	overscroll-behavior: contain;
}

.orders-scroll::-webkit-scrollbar {
	width: 7px;
}

.orders-scroll::-webkit-scrollbar-track {
	background: #faf7f2;
	border-radius: 9999px;
}

.orders-scroll::-webkit-scrollbar-thumb {
	background: #d6cbb8;
	border-radius: 9999px;
}

.orders-scroll::-webkit-scrollbar-thumb:hover {
	background: #5a4d24;
}
</style>