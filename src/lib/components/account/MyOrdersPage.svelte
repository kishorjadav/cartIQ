<script>
	import { invalidateAll } from '$app/navigation';
	import { payWithRazorpay } from '$lib/client/razorpay.js';

	let {
		orders = [],
		defaultAddress = '',
		embedded = false,
		onBack = () => {},
		onOrderUpdated = null
	} = $props();

	let openId = $state(null);
	let brokenImgs = $state({});
	let payingOrderKey = $state(null);
	let paymentErrors = $state({});
	let localOverrides = $state({});
	let copiedKey = $state('');

	function mergedOrder(order) {
		const key = String(order?.id ?? order?.order_number ?? '');
		const patch = localOverrides[key];
		return patch ? { ...order, ...patch } : order;
	}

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

	function dateTimeText(val) {
		if (!val) return '';
		const d = new Date(val);
		return Number.isNaN(d.getTime())
			? String(val)
			: d.toLocaleString('en-IN', {
					day: 'numeric',
					month: 'short',
					year: 'numeric',
					hour: '2-digit',
					minute: '2-digit'
				});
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

	function paymentBadgeClass(status) {
		const s = String(status || 'pending').toLowerCase();
		if (s === 'paid') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
		if (s === 'refunded') return 'bg-amber-50 text-amber-800 border-amber-200';
		if (s === 'failed') return 'bg-red-50 text-red-700 border-red-200';
		return 'bg-[#faf7f2] text-[#5a4d24] border-[#ebe5db]';
	}

	function canRetryPayment(order) {
		const p = String(order?.payment_status || 'pending').toLowerCase();
		const s = String(order?.status || 'pending').toLowerCase();
		return (p === 'pending' || p === 'failed') && s !== 'cancelled' && s !== 'refunded';
	}

	function gatewayOrderIdOf(order) {
		return String(
			order?.gateway_order_id ||
				order?.razorpay_order_id ||
				order?.payment?.gateway_order_id ||
				''
		).trim();
	}

	function gatewayPaymentIdOf(order) {
		return String(
			order?.gateway_payment_id ||
				order?.razorpay_payment_id ||
				order?.payment_id ||
				order?.payment?.gateway_payment_id ||
				''
		).trim();
	}

	function refIdOf(order) {
		return gatewayPaymentIdOf(order) || gatewayOrderIdOf(order) || '';
	}

	function providerOf(order) {
		return String(order?.payment_provider || order?.payment?.provider || '').trim();
	}

	async function copyText(value, key) {
		if (!value) return;
		try {
			await navigator.clipboard.writeText(value);
			copiedKey = key;
			setTimeout(() => {
				if (copiedKey === key) copiedKey = '';
			}, 1800);
		} catch {
			// Ignore clipboard permission errors
		}
	}

	async function handlePayNow(order) {
		const key = String(order?.id ?? order?.order_number ?? '');
		if (!order?.order_number || payingOrderKey) return;

		payingOrderKey = key;
		paymentErrors = { ...paymentErrors, [key]: '' };

		try {
			await payWithRazorpay(order.order_number, async (verifiedOrder) => {
				localOverrides = {
					...localOverrides,
					[key]: {
						payment_status: verifiedOrder?.payment_status || 'paid',
						status:
							verifiedOrder?.status ||
							(String(order.status || '').toLowerCase() === 'pending'
								? 'confirmed'
								: order.status),
						payment_provider:
							verifiedOrder?.payment_provider || providerOf(order) || 'razorpay',
						gateway_order_id:
							verifiedOrder?.gateway_order_id || gatewayOrderIdOf(order) || null,
						gateway_payment_id:
							verifiedOrder?.gateway_payment_id || gatewayPaymentIdOf(order) || null,
						paid_at: verifiedOrder?.paid_at || new Date().toISOString()
					}
				};
				if (typeof onOrderUpdated === 'function') {
					await onOrderUpdated(verifiedOrder);
				} else {
					await invalidateAll();
				}
			});
		} catch (err) {
			paymentErrors = {
				...paymentErrors,
				[key]:
					err instanceof Error
						? err.message
						: 'Payment could not be completed. Please try again.'
			};
		} finally {
			payingOrderKey = null;
		}
	}

	function supportHref(order, items) {
		const refId = refIdOf(order);
		const summary = items.map((i) => `${itemTitle(i)} x${itemQty(i)}`).join(', ');
		const parts = [`Help with order ${order.order_number}`];
		if (refId) parts.push(`Ref ID: ${refId}`);
		if (summary) parts.push(`(${summary})`);
		return `https://wa.me/919008527266?text=${encodeURIComponent(parts.join(' · '))}`;
	}
</script>

<section
	class={embedded
		? 'rounded-2xl border border-[#1E251A]/[0.07] bg-[#FAF5EE] p-6 shadow-[0_6px_20px_-14px_rgba(30,37,26,0.1)]'
		: 'rounded-[28px] border border-[#1E251A]/[0.08] bg-[#FFFFFF] px-5 pt-5 pb-6 shadow-[0_14px_38px_-22px_rgba(30,37,26,0.2)]'}
>
	<header class="flex items-center justify-between">
		<button
			type="button"
			onclick={onBack}
			aria-label="Back"
			class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#1E251A]/[0.09] bg-[#FFFFFF] text-lg text-[#1E251A] shadow-[0_2px_8px_rgba(30,37,26,0.04)] transition hover:bg-[#E9E3D6]/70"
		>
			‹
		</button>
		<h2 class="text-[15px] font-semibold tracking-[-0.015em] text-[#1E251A]">My Orders</h2>
		<span
			class="flex h-10 min-w-10 items-center justify-center rounded-full bg-[#E9E3D6]/80 px-2.5 text-xs font-semibold text-[#2E3B29] tabular-nums"
		>
			{orders.length}
		</span>
	</header>

	{#if orders.length === 0}
		<p class="mt-5 rounded-2xl border border-[#1E251A]/[0.07] bg-[#FFFFFF] py-10 text-center text-sm text-[#4E5C46]">
			No orders found yet.
		</p>
	{:else}
		<div class={embedded ? 'mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2' : 'mt-5 space-y-3'}>
			{#each orders as rawOrder (rawOrder.id ?? rawOrder.order_number)}
				{@const order = mergedOrder(rawOrder)}
				{@const orderKey = String(order.id ?? order.order_number)}
				{@const items = itemsOf(order)}
				{@const expanded = openId === orderKey}
				{@const payStatus = String(order.payment_status || 'pending').toLowerCase()}
				{@const provider = providerOf(order)}
				{@const gatewayOrderId = gatewayOrderIdOf(order)}
				{@const refId = refIdOf(order)}
				<article class="rounded-2xl border border-[#1E251A]/[0.08] bg-[#FFFFFF] p-4 shadow-[0_2px_10px_rgba(30,37,26,0.04)]">
					<div class="flex items-start justify-between gap-2">
						<div>
							<p class="text-sm font-bold tracking-[-0.01em] text-[#1E251A]">{order.order_number}</p>
							<p class="mt-0.5 text-xs text-[#4E5C46] tabular-nums">
								{dateText(order.created_at)} · {money(order.total_amount, order.currency)}
							</p>
						</div>
						<div class="flex flex-wrap items-center justify-end gap-1.5">
							<span
								class={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${paymentBadgeClass(payStatus)}`}
							>
								{payStatus}
							</span>
							<span
								class="rounded-full bg-[#E9E3D6]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#2E3B29] capitalize"
							>
								{order.status || 'pending'}
							</span>
						</div>
					</div>

					<div class="mt-3 space-y-2">
						{#if items.length > 0}
							{#each items as item, idx (item?.id ?? `${orderKey}-${idx}`)}
								{@const imgKey = `${orderKey}-${idx}`}
								{@const title = itemTitle(item)}
								{@const img = itemImage(item)}
								<div class="flex items-center gap-3 rounded-xl border border-[#1E251A]/[0.06] bg-[#FAF5EE] p-2">
									{#if img && !brokenImgs[imgKey]}
										<img
											src={img}
											alt={title}
											loading="lazy"
											onerror={() => markBroken(imgKey)}
											class="h-12 w-12 shrink-0 rounded-lg border border-[#1E251A]/[0.08] bg-[#FFFFFF] object-cover"
										/>
									{:else}
										<div
											class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[#1E251A]/[0.08] bg-[#FFFFFF] text-[11px] font-semibold text-[#2E3B29]"
										>
											FRAME
										</div>
									{/if}

									<div class="min-w-0 flex-1">
										<p class="truncate text-xs font-semibold text-[#1E251A]">{title}</p>
										{#if item?.size}
											<p class="text-[11px] text-[#4E5C46]">Size: {item.size}</p>
										{/if}
									</div>

									<span class="shrink-0 text-xs font-semibold text-[#4E5C46] tabular-nums">
										×{itemQty(item)}
									</span>
								</div>
							{/each}
						{:else}
							<div
								class="rounded-xl border border-dashed border-[#1E251A]/[0.14] bg-[#FAF5EE] px-3 py-2 text-xs text-[#4E5C46]"
							>
								{order.items_count
									? `${order.items_count} item(s) · No item snapshot in notes`
									: 'No item snapshot returned for this order.'}
							</div>
						{/if}
					</div>

					{#if paymentErrors[orderKey]}
						<p class="mt-2.5 rounded-xl border border-[#D6AF91] bg-[#D6AF91]/25 px-3 py-1.5 text-xs font-medium text-[#991b1b]">
							{paymentErrors[orderKey]}
						</p>
					{/if}

					<div class="mt-3 flex flex-wrap items-center gap-2 text-xs">
						{#if canRetryPayment(order)}
							<button
								type="button"
								disabled={payingOrderKey === orderKey}
								onclick={() => handlePayNow(order)}
								class="cursor-pointer rounded-full bg-[#2E3B29] px-3.5 py-1.5 font-semibold text-[#FAF5EE] shadow-[0_6px_16px_rgba(46,59,41,0.2)] transition hover:bg-[#4E5C46] disabled:cursor-not-allowed disabled:opacity-60"
							>
								{payingOrderKey === orderKey
									? 'Opening Razorpay...'
									: payStatus === 'failed'
										? 'Retry Payment'
										: `Pay ${money(order.total_amount, order.currency)}`}
							</button>
						{/if}
						<button
							type="button"
							onclick={() => (openId = expanded ? null : orderKey)}
							class="cursor-pointer rounded-full border border-[#1E251A]/[0.09] bg-[#FAF5EE] px-3 py-1.5 font-medium text-[#1E251A] transition hover:bg-[#E9E3D6]/75"
						>
							{expanded ? 'Hide details' : 'Details ›'}
						</button>
						<a
							href={supportHref(order, items)}
							target="_blank"
							rel="noopener noreferrer"
							class="rounded-full bg-[#E9E3D6]/85 px-3 py-1.5 font-medium text-[#2E3B29] transition hover:bg-[#E9E3D6]"
						>
							WhatsApp Support
						</a>
					</div>

					{#if expanded}
						<div class="mt-3 space-y-1.5 border-t border-[#1E251A]/[0.07] pt-2.5 text-xs text-[#4E5C46]">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<p>
									Payment: <span class="font-medium text-[#1E251A] capitalize">{payStatus}</span>
									{#if provider}
										<span class="text-[#4E5C46]/75">({provider})</span>
									{/if}
								</p>
								{#if order.paid_at}
									<span class="text-[11px] text-[#4E5C46] tabular-nums">Paid {dateTimeText(order.paid_at)}</span>
								{/if}
							</div>

							<div class="flex flex-wrap items-center gap-1.5">
								<span>Ref ID:</span>
								{#if refId}
									<span class="font-mono text-xs text-[#1E251A] break-all">{refId}</span>
									<button
										type="button"
										onclick={() => copyText(refId, `ref-${orderKey}`)}
										class="cursor-pointer rounded-full border border-[#1E251A]/[0.12] bg-[#FAF5EE] px-2.5 py-0.5 text-[11px] font-medium text-[#2E3B29] transition hover:bg-[#E9E3D6]"
									>
										{copiedKey === `ref-${orderKey}` ? 'Copied' : 'Copy'}
									</button>
								{:else}
									<span class="text-xs text-[#4E5C46]/70">Not recorded</span>
								{/if}
							</div>

							{#if gatewayOrderId && gatewayOrderId !== refId}
								<p class="break-all">
									Gateway Order:
									<span class="font-mono text-xs text-[#1E251A]">{gatewayOrderId}</span>
								</p>
							{/if}

							{#if order.tracking_number}
								<p>
									Tracking: <span class="font-medium text-[#1E251A]">{order.tracking_number}</span>
								</p>
							{/if}

							<p>
								Address:
								<span class="font-medium text-[#1E251A]">
									{order.shipping_address || defaultAddress || 'Saved profile'}
								</span>
							</p>
						</div>
					{/if}
				</article>
			{/each}
		</div>
	{/if}
</section>