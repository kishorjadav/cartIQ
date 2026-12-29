<script>
	let { orders = [], defaultAddress = '', embedded = false, onBack = () => {} } = $props();

	let openId = $state(null);
	let brokenImgs = $state({});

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

	function parseMaybeJson(raw) {
		if (typeof raw !== 'string') return raw;
		try {
			return JSON.parse(raw);
		} catch {
			return null;
		}
	}

	function itemsOf(order) {
		const raw = order?.items ?? order?.order_items ?? order?.line_items ?? [];
		const parsed = parseMaybeJson(raw);
		return Array.isArray(parsed) ? parsed : [];
	}

	function itemTitle(item) {
		return item?.title || item?.name || item?.product_name || 'Ordered Product';
	}

	function itemImage(item) {
		const url = item?.image_url || item?.image || item?.thumbnail || '';
		return typeof url === 'string' && /^(https?:\/\/|\/)/.test(url.trim()) ? url.trim() : '';
	}

	function itemQty(item) {
		return Number(item?.quantity ?? item?.qty ?? 1) || 1;
	}

	function markBroken(key) {
		brokenImgs = { ...brokenImgs, [key]: true };
	}

	function supportHref(order, items) {
		const summary = items.map((i) => `${itemTitle(i)} x${itemQty(i)}`).join(', ');
		const text = summary
			? `Help with order ${order.order_number} (${summary})`
			: `Help with order ${order.order_number}`;
		return `https://wa.me/919008527266?text=${encodeURIComponent(text)}`;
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
		<span
			class="flex h-10 min-w-10 items-center justify-center rounded-full bg-[#faf7f2] px-2.5 text-xs font-semibold text-[#5a4d24]"
		>
			{orders.length}
		</span>
	</header>

	{#if orders.length === 0}
		<p class="mt-5 rounded-2xl border border-[#ebe5db] bg-white py-10 text-center text-sm text-[#6f675b]">
			No orders found yet.
		</p>
	{:else}
		<div class={embedded ? 'mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2' : 'mt-5 space-y-3'}>
			{#each orders as order (order.id ?? order.order_number)}
				{@const orderKey = order.id ?? order.order_number}
				{@const items = itemsOf(order)}
				{@const expanded = openId === orderKey}
				<article class="rounded-2xl border border-[#ebe5db] bg-white p-4">
					<div class="flex items-start justify-between gap-2">
						<div>
							<p class="text-sm font-bold text-[#2b2720]">{order.order_number}</p>
							<p class="text-xs text-[#6f675b]">
								{dateText(order.created_at)} · {money(order.total_amount, order.currency)}
							</p>
						</div>
						<span
							class="rounded-full bg-[#faf7f2] px-2.5 py-1 text-[11px] font-semibold text-[#5a4d24] capitalize"
						>
							{order.status || 'pending'}
						</span>
					</div>

					<div class="mt-3 space-y-2">
						{#if items.length > 0}
							{#each items as item, idx (item?.id ?? `${orderKey}-${idx}`)}
								{@const imgKey = `${orderKey}-${idx}`}
								{@const title = itemTitle(item)}
								{@const img = itemImage(item)}
								<div class="flex items-center gap-3 rounded-xl border border-[#ebe5db] bg-[#faf7f2] p-2">
									{#if img && !brokenImgs[imgKey]}
										<img
											src={img}
											alt={title}
											loading="lazy"
											onerror={() => markBroken(imgKey)}
											class="h-12 w-12 shrink-0 rounded-lg border border-[#e5dfd4] bg-white object-cover"
										/>
									{:else}
										<div
											class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[#e5dfd4] bg-white text-[10px] font-semibold text-[#5a4d24]"
										>
											FRAME
										</div>
									{/if}

									<div class="min-w-0 flex-1">
										<p class="truncate text-xs font-semibold text-[#2b2720]">{title}</p>
										{#if item?.size}
											<p class="text-[11px] text-[#6f675b]">Size: {item.size}</p>
										{/if}
									</div>

									<span class="shrink-0 text-xs font-medium text-[#6f675b]">
										×{itemQty(item)}
									</span>
								</div>
							{/each}
						{:else}
							<div
								class="rounded-xl border border-dashed border-[#ebe5db] bg-[#faf7f2] px-3 py-2 text-xs text-[#6f675b]"
							>
								{order.items_count
									? `${order.items_count} item(s) · No item snapshot in notes`
									: 'No item snapshot returned for this order.'}
							</div>
						{/if}
					</div>

					<div class="mt-3 flex flex-wrap items-center gap-2 text-xs">
						<button
							type="button"
							onclick={() => (openId = expanded ? null : orderKey)}
							class="rounded-full bg-[#faf7f2] px-3 py-1.5 font-medium text-[#2b2720]"
						>
							{expanded ? 'Hide details' : 'Details ›'}
						</button>
						<a
							href={supportHref(order, items)}
							target="_blank"
							rel="noopener noreferrer"
							class="rounded-full bg-[#f3eee5] px-3 py-1.5 font-medium text-[#5a4d24]"
						>
							WhatsApp Support
						</a>
					</div>

					{#if expanded}
						<div class="mt-3 space-y-1 border-t border-[#ebe5db] pt-2.5 text-xs text-[#6f675b]">
							<p>
								Payment: <span class="font-medium text-[#2b2720]">{order.payment_status || 'pending'}</span>
							</p>
							{#if order.tracking_number}
								<p>
									Tracking: <span class="font-medium text-[#2b2720]">{order.tracking_number}</span>
								</p>
							{/if}
							<p>
								Address:
								<span class="font-medium text-[#2b2720]">
									{order.shipping_address || defaultAddress || 'Saved profile'}
								</span>
							</p>
							<!-- {#if order.notes}
								<p class="break-words">
									Notes: <span class="font-medium text-[#2b2720]">{order.notes}</span>
								</p>
							{/if} -->
						</div>
					{/if}
				</article>
			{/each}
		</div>
	{/if}
</section>
