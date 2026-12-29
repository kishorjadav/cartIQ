<script>
	let { orders = [], defaultAddress = '', embedded = false, onBack = () => {} } = $props();

	let openId = $state(null);

	function money(amount, currency = 'INR') {
		return new Intl.NumberFormat('en-IN', {
			style: 'currency',
			currency: currency || 'INR',
			maximumFractionDigits: 0
		}).format(Number(amount || 0));
	}

	function dateText(val) {
		if (!val) return '';
		const d = new Date(val);
		return Number.isNaN(d.getTime())
			? String(val)
			: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
	}

	function itemsOf(order) {
		const raw = order?.items ?? order?.order_items ?? [];
		if (typeof raw === 'string') {
			try {
				return JSON.parse(raw);
			} catch {
				return [];
			}
		}
		return Array.isArray(raw) ? raw : [];
	}
</script>

<section
	class={embedded
		? 'rounded-2xl border border-[#ebe5db] bg-[#fcfbf8] p-6'
		: 'mx-auto max-w-[420px] rounded-[28px] border border-[#ebe5db] bg-white px-5 pt-5 pb-6 shadow-[0_14px_38px_-22px_rgba(43,39,32,0.22)]'}
>
	<header class="flex items-center justify-between">
		<button
			type="button"
			onclick={onBack}
			aria-label="Back"
			class="flex h-10 w-10 items-center justify-center rounded-full border border-[#ebe5db] bg-[#faf7f2] text-lg text-[#2b2720]"
		>
			‹
		</button>
		<h2 class="text-sm font-semibold text-[#2b2720]">My Orders</h2>
		<span class="flex h-10 min-w-10 items-center justify-center rounded-full bg-[#faf7f2] px-2.5 text-xs font-semibold text-[#5a4d24]">
			{orders.length}
		</span>
	</header>

	{#if orders.length === 0}
		<p class="mt-5 rounded-2xl border border-[#ebe5db] bg-white py-10 text-center text-sm text-[#6f675b]">
			No orders found yet.
		</p>
	{:else}
		<div class={embedded ? 'mt-5 grid grid-cols-1 gap-4 md:grid-cols-2' : 'mt-5 space-y-3'}>
			{#each orders as order (order.id)}
				{@const items = itemsOf(order)}
				{@const expanded = openId === order.id}
				<article class="rounded-2xl border border-[#ebe5db] bg-white p-4">
					<div class="flex items-start justify-between gap-2">
						<div>
							<p class="text-sm font-semibold text-[#2b2720]">{order.order_number}</p>
							<p class="text-xs text-[#6f675b]">
								{dateText(order.created_at)} · {money(order.total_amount, order.currency)}
							</p>
						</div>
						<span class="rounded-full bg-[#faf7f2] px-2.5 py-1 text-[11px] font-semibold text-[#5a4d24] capitalize">
							{order.status || 'pending'}
						</span>
					</div>

					{#if items.length > 0}
						<div class="mt-3 space-y-1.5">
							{#each items as item, idx (item?.id ?? idx)}
								<div class="flex items-center justify-between rounded-xl bg-[#faf7f2] px-3 py-2 text-xs text-[#2b2720]">
									<span class="truncate">{item?.name || item?.title || 'Custom Frame'}</span>
									<span class="ml-2 shrink-0 text-[#6f675b]">×{item?.qty ?? item?.quantity ?? 1}</span>
								</div>
							{/each}
						</div>
					{/if}

					<div class="mt-3 flex items-center gap-3 text-xs">
						<button
							type="button"
							onclick={() => (openId = expanded ? null : order.id)}
							class="rounded-full bg-[#faf7f2] px-3 py-1.5 font-medium text-[#2b2720]"
						>
							{expanded ? 'Hide details' : 'Details ›'}
						</button>
						<a
							href={`https://wa.me/919008527266?text=${encodeURIComponent(`Help with order ${order.order_number}`)}`}
							target="_blank"
							rel="noopener noreferrer"
							class="rounded-full bg-[#f3eee5] px-3 py-1.5 font-medium text-[#5a4d24]"
						>
							WhatsApp Support
						</a>
					</div>

					{#if expanded}
						<div class="mt-3 space-y-1 border-t border-[#ebe5db] pt-2.5 text-xs text-[#6f675b]">
							<p>Payment: <span class="font-medium text-[#2b2720]">{order.payment_status || 'pending'}</span></p>
							<p>Address: <span class="font-medium text-[#2b2720]">{order.shipping_address || defaultAddress || 'Saved profile'}</span></p>
						</div>
					{/if}
				</article>
			{/each}
		</div>
	{/if}
</section>