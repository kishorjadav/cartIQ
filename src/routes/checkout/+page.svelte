<script>
	import { onMount } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { payWithRazorpay } from '$lib/client/razorpay.js';

	let { data } = $props();

	const FREE_SHIPPING_THRESHOLD = 600;
	const STANDARD_SHIPPING_FEE = 99;

	let draft = $state(null);
	let loaded = $state(false);
	let submitting = $state(false);
	let paying = $state(false);
	let errorMsg = $state('');
	let orderRef = $state('');
	let paymentDone = $state(false);

	const u = data?.user ?? {};

	let shipping = $state({
		fullName: u.full_name || '',
		phone: u.phone || '',
		email: u.email || '',
		addressLine1: u.address || u.delivery_address || u.address_line1 || '',
		city: u.city || 'Bengaluru',
		state: u.state || 'Karnataka',
		pincode: u.pincode || u.pin_code || ''
	});

	const CART_KEYS = [
		'tol_cart',
		'order_loft_cart',
		'theorderloft_cart',
		'cart',
		'cart_items',
		'cartState',
		'shopping_cart'
	];

	function readDraft() {
		try {
			const raw =
				sessionStorage.getItem('tol_checkout_draft') ??
				localStorage.getItem('tol_checkout_draft');
			if (!raw) return null;
			const parsed = JSON.parse(raw);
			return parsed && typeof parsed === 'object' ? parsed : null;
		} catch {
			return null;
		}
	}

	function clearDraft() {
		try {
			sessionStorage.removeItem('tol_checkout_draft');
			localStorage.removeItem('tol_checkout_draft');

			for (const storage of [sessionStorage, localStorage]) {
				if (!storage) continue;
				for (const key of CART_KEYS) {
					storage.removeItem(key);
				}
			}

			window.dispatchEvent(
				new CustomEvent('tol:cart-updated', { detail: { items: [], count: 0 } })
			);
			window.dispatchEvent(new Event('storage'));
		} catch {
			// Ignore storage errors
		}
	}

	function normalizeCustomFields(raw) {
		if (!raw) return {};
		if (Array.isArray(raw)) {
			return raw
				.map((entry, idx) => ({
					key: String(entry?.key ?? entry?.id ?? entry?.name ?? `field_${idx + 1}`).trim(),
					label: String(entry?.label ?? entry?.name ?? entry?.key ?? `Field ${idx + 1}`).trim(),
					value:
						typeof entry?.value === 'object' && entry?.value !== null
							? JSON.stringify(entry.value)
							: String(entry?.value ?? '').trim()
				}))
				.filter((e) => e.value !== '');
		}
		if (typeof raw === 'object') {
			const out = {};
			for (const [k, v] of Object.entries(raw)) {
				if (v == null) continue;
				const val = typeof v === 'object' ? JSON.stringify(v) : String(v).trim();
				if (val !== '') out[k] = val;
			}
			return out;
		}
		return {};
	}

	function normalizeItem(item) {
		const qty = Math.max(Number(item?.qty ?? item?.quantity ?? 1) || 1, 1);
		const color = String(
			item?.color ?? item?.variant_title ?? item?.variant_name ?? item?.selectedColor ?? ''
		).trim();
		const size = String(item?.size ?? item?.selectedSize ?? '').trim();
		const variant = String(item?.variant ?? '').trim();
		const sku = String(item?.sku ?? item?.variant_sku ?? '').trim();
		const slug = String(item?.slug ?? item?.product_slug ?? '').trim();
		const imageUrl = String(
			item?.image_url ?? item?.preview ?? item?.image ?? item?.thumbnail ?? ''
		).trim();

		const customFields = normalizeCustomFields(
			item?.customFields ?? item?.custom_fields ?? item?.buyer_fields ?? null
		);
		const orderRefVal = String(item?.orderRef ?? item?.order_ref ?? '').trim();
		const mediaNote = String(item?.mediaNote ?? item?.media_note ?? '').trim();

		return {
			id: item?.product_id ?? item?.id ?? null,
			variant_id: item?.variant_id ?? item?.variantId ?? null,
			slug,
			sku,
			title: String(item?.title ?? item?.name ?? 'Photo frame').trim(),
			color,
			size,
			variant,
			qty,
			price: Number(item?.price ?? item?.unitPrice ?? 0) || 0,
			image_url: imageUrl,
			customFields,
			orderRef: orderRefVal,
			mediaNote
		};
	}

	const items = $derived(Array.isArray(draft?.items) ? draft.items : []);
	const normalizedItems = $derived(items.map(normalizeItem));
	const itemsCount = $derived(normalizedItems.reduce((sum, item) => sum + item.qty, 0));
	const subtotal = $derived(normalizedItems.reduce((sum, item) => sum + item.price * item.qty, 0));
	const shippingFee = $derived(
		subtotal <= 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE
	);
	const payableTotal = $derived(subtotal + shippingFee);

	onMount(() => {
		draft = readDraft();
		const saved = draft?.shipping && typeof draft.shipping === 'object' ? draft.shipping : {};
		const user = data?.user ?? {};

		shipping = {
			fullName: saved.fullName?.trim() || user.full_name || shipping.fullName || '',
			phone: saved.phone?.trim() || user.phone || shipping.phone || '',
			email: saved.email?.trim() || user.email || shipping.email || '',
			addressLine1:
				saved.addressLine1?.trim() ||
				saved.address?.trim() ||
				user.address ||
				user.delivery_address ||
				user.address_line1 ||
				'',
			city: saved.city?.trim() || user.city || shipping.city || 'Bengaluru',
			state: saved.state?.trim() || user.state || shipping.state || 'Karnataka',
			pincode:
				saved.pincode?.trim() ||
				saved.pin_code?.trim() ||
				user.pincode ||
				user.pin_code ||
				shipping.pincode ||
				''
		};

		loaded = true;
	});

	async function launchPayment(ref) {
		paying = true;
		errorMsg = '';
		try {
			await payWithRazorpay(ref, async () => {
				paymentDone = true;
				clearDraft();
				await invalidateAll();
			});
		} catch (err) {
			errorMsg =
				err instanceof Error
					? err.message
					: 'Payment could not be completed. You can retry from My Orders.';
		} finally {
			paying = false;
		}
	}

	async function handlePlaceOrder(e) {
		e.preventDefault();
		errorMsg = '';

		const pinDigits = shipping.pincode.replace(/\D/g, '');
		if (
			!shipping.fullName.trim() ||
			!shipping.phone.trim() ||
			!shipping.addressLine1.trim() ||
			pinDigits.length !== 6
		) {
			errorMsg = 'Please enter your name, phone, address, and a valid 6-digit PIN code.';
			return;
		}

		const cleanShipping = {
			full_name: shipping.fullName.trim(),
			phone: shipping.phone.trim(),
			email: shipping.email.trim(),
			address: shipping.addressLine1.trim(),
			city: shipping.city.trim(),
			state: shipping.state.trim(),
			pincode: pinDigits
		};

		const generatedRef = `TOM-${Date.now().toString().slice(-6)}`;
		const itemsSummary = normalizedItems
			.map((it) => {
				const spec = [it.color || it.variant, it.size].filter(Boolean).join(' / ');
				return spec ? `${it.title} (${spec}) x${it.qty}` : `${it.title} x${it.qty}`;
			})
			.join(', ');

		const addressSummary = [
			cleanShipping.address,
			cleanShipping.city,
			cleanShipping.state,
			cleanShipping.pincode
		]
			.filter(Boolean)
			.join(', ');

		const notesSnapshot = JSON.stringify({
			address: addressSummary,
			shipping: cleanShipping,
			pricing: {
				subtotal,
				shipping_fee: shippingFee,
				total_amount: payableTotal
			},
			whatsapp: '9008527266 video link pending',
			items: normalizedItems.map((it) => ({
				id: it.id,
				variant_id: it.variant_id,
				slug: it.slug,
				sku: it.sku,
				title: it.title,
				color: it.color,
				size: it.size,
				variant: it.variant,
				quantity: it.qty,
				image_url: it.image_url,
				customFields: it.customFields,
				orderRef: it.orderRef,
				mediaNote: it.mediaNote
			}))
		});

		submitting = true;
		try {
			const res = await fetch('/api/orders', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					order_number: generatedRef,
					customer_name: cleanShipping.full_name,
					customer_email: cleanShipping.email || null,
					customer_phone: cleanShipping.phone || null,
					shipping_address: addressSummary,
					shipping: cleanShipping,
					subtotal_amount: subtotal,
					shipping_fee: shippingFee,
					total_amount: payableTotal,
					currency: 'INR',
					items_count: Math.max(itemsCount, 1),
					items: normalizedItems,
					notes: notesSnapshot,
					notes_summary: [
						`Address: ${addressSummary}`,
						itemsSummary ? `Items: ${itemsSummary}` : '',
						`Subtotal: ₹${subtotal}, Shipping: ₹${shippingFee}, Total: ₹${payableTotal}`,
						'WhatsApp 9008527266 video link pending'
					]
						.filter(Boolean)
						.join(' | ')
				})
			});

			const payload = await res.json().catch(() => ({}));
			if (!res.ok || !payload?.ok) {
				errorMsg = payload?.message || 'Could not save order to database.';
				return;
			}

			orderRef = payload?.order?.order_number || generatedRef;
			submitting = false;

			if (payableTotal > 0) {
				await launchPayment(orderRef);
			} else {
				paymentDone = true;
				clearDraft();
				await invalidateAll();
			}
		} catch {
			errorMsg = 'Network error while saving order. Please try again.';
		} finally {
			submitting = false;
		}
	}
</script>

<section class="flex min-h-[calc(100vh-64px)] items-start justify-center bg-[#FAF5EE] px-3.5 pt-[88px] pb-16 text-[#1E251A] md:px-6 md:pt-[104px] md:pb-14">
	<div class="w-full max-w-[480px] scroll-mt-24 overflow-hidden rounded-[28px] border border-[#1E251A]/[0.08] bg-[#FFFFFF] shadow-[0_20px_48px_-24px_rgba(30,37,26,0.2)] lg:max-w-[1140px]">
		<header class="flex flex-col gap-3.5 border-b border-[#1E251A]/[0.07] bg-gradient-to-b from-[#E9E3D6]/75 via-[#FAF5EE]/65 to-[#FFFFFF] px-5 py-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:px-7 lg:py-[22px]">
			<div class="min-w-0 flex-1">
				<div class="flex flex-wrap items-center gap-2.5">
					<a
						href="/cart"
						class="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#1E251A]/[0.12] bg-[#FFFFFF] px-3 py-1.5 text-[11.5px] font-bold leading-none text-[#2E3B29] no-underline transition hover:bg-[#FAF5EE] hover:border-[#2E3B29]/30"
					>
						<span aria-hidden="true">←</span>
						<span>Cart</span>
					</a>
					<p class="m-0 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#4E5C46]">
						Treasure Of Memories
					</p>
				</div>
				<h1 class="mt-2 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] text-[#1E251A] lg:text-[34px]">
					Complete Your <span class="font-normal text-[#2E3B29]">Order</span>
				</h1>
				<p class="mt-1.5 text-[13px] text-[#4E5C46]">
					Confirm delivery details and review your custom frame.
				</p>
			</div>

			{#if data?.user}
				<div class="flex shrink-0 items-center justify-start lg:justify-end">
					<div class="flex flex-col gap-0.5 rounded-2xl border border-[#1E251A]/[0.08] bg-[#FFFFFF] px-3.5 py-2.5 text-[12.5px] shadow-[0_4px_14px_rgba(30,37,26,0.04)] lg:items-end lg:px-4">
						<span class="text-[#4E5C46]">
							Signed in: <strong class="font-semibold text-[#1E251A]">{data.user.full_name || data.user.email}</strong>
						</span>
						<span class="text-xs text-[#4E5C46]/80">{data.user.email}</span>
					</div>
				</div>
			{/if}
		</header>

		<div class="p-[18px] lg:px-7 lg:pt-6 lg:pb-7">
			{#if orderRef}
				<div class="rounded-[22px] border border-[#1E251A]/[0.07] bg-[#FAF5EE] px-5 py-9 text-center shadow-[0_8px_24px_-16px_rgba(30,37,26,0.12)]">
					<p class="m-0 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#2E3B29]">
						{paymentDone ? 'Order Paid & Confirmed' : 'Order Saved · Payment Pending'}
					</p>
					<h2 class="my-2 text-xl font-semibold tracking-[-0.02em] text-[#1E251A]">
						Reference #{orderRef}
					</h2>
					<p class="m-0 text-[13px] text-[#4E5C46]">
						Happy Shopping..
					</p>

					{#if errorMsg}
						<div class="mx-auto mt-3.5 max-w-[420px] rounded-[14px] border border-[#D6AF91] bg-[#D6AF91]/25 px-3.5 py-2.5 text-[12.5px] font-semibold text-[#1E251A]">
							{errorMsg}
						</div>
					{/if}

					<div class="mt-4 flex flex-col items-center gap-2.5">
						{#if !paymentDone && payableTotal > 0}
							<button
								type="button"
								class="mx-auto inline-flex w-full max-w-[300px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2E3B29] px-5 py-[13px] text-[14.5px] font-bold text-[#FAF5EE] shadow-[0_12px_24px_-8px_rgba(46,59,41,0.45)] transition hover:bg-[#4E5C46] disabled:cursor-not-allowed disabled:opacity-65"
								disabled={paying}
								onclick={() => launchPayment(orderRef)}
							>
								{paying
									? 'Opening Razorpay...'
									: `Pay ₹${payableTotal.toLocaleString('en-IN')} with Razorpay`}
							</button>
						{/if}
						<button
							type="button"
							class="cursor-pointer rounded-full border border-[#1E251A]/[0.14] bg-[#FFFFFF] px-[18px] py-2.5 text-[13.5px] font-bold text-[#1E251A] transition hover:bg-[#E9E3D6]/70"
							onclick={() => goto('/account')}
						>
							View My Orders
						</button>
						<button
							type="button"
							class="cursor-pointer rounded-full border-0 bg-transparent px-[18px] py-2.5 text-[13.5px] font-bold text-[#4E5C46] transition hover:text-[#1E251A]"
							onclick={() => goto('/')}
						>
							Continue Shopping →
						</button>
					</div>
				</div>
			{:else if !loaded}
				<p class="py-8 text-center text-[13px] text-[#4E5C46]">Loading your checkout draft...</p>
			{:else if normalizedItems.length === 0}
				<div class="rounded-[22px] border border-[#1E251A]/[0.07] bg-[#FAF5EE] px-5 py-9 text-center">
					<h2 class="my-2 text-xl font-semibold tracking-[-0.02em] text-[#1E251A]">
						No checkout draft found
					</h2>
					<p class="m-0 text-[13px] text-[#4E5C46]">
						Add a custom frame to your cart before checking out.
					</p>
					<a
						href="/cart"
						class="mx-auto mt-4 inline-flex w-full max-w-[300px] items-center justify-center gap-2 rounded-full bg-[#2E3B29] px-5 py-[13px] text-[14.5px] font-bold text-[#FAF5EE] no-underline shadow-[0_12px_24px_-8px_rgba(46,59,41,0.45)] transition hover:bg-[#4E5C46]"
					>
						Return to Cart →
					</a>
				</div>
			{:else}
				<form
					class="flex flex-col gap-3.5 lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(350px,0.9fr)] lg:items-start lg:gap-5"
					novalidate
					onsubmit={handlePlaceOrder}
				>
					<div class="flex min-w-0 flex-col gap-3 rounded-[20px] border border-[#1E251A]/[0.08] bg-[#FAF5EE] p-[18px] shadow-[0_6px_20px_-14px_rgba(30,37,26,0.1)] lg:gap-3.5 lg:rounded-[22px] lg:p-[22px]">
						<h2 class="m-0 text-[15px] font-bold tracking-[-0.015em] text-[#1E251A]">
							Delivery Details
						</h2>

						<div class="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-3.5">
							<label class="flex min-w-0 flex-col gap-1.5">
								<span class="text-[12.5px] font-semibold text-[#1E251A]">Full Name</span>
								<input
									type="text"
									class="w-full min-w-0 rounded-[14px] border border-[#1E251A]/[0.12] bg-[#FFFFFF] px-3.5 py-[11px] text-[13.5px] text-[#1E251A] outline-none transition focus:border-[#2E3B29] focus:ring-[3px] focus:ring-[#2E3B29]/15"
									bind:value={shipping.fullName}
									required
								/>
							</label>

							<label class="flex min-w-0 flex-col gap-1.5">
								<span class="text-[12.5px] font-semibold text-[#1E251A]">Phone Number</span>
								<input
									type="tel"
									class="w-full min-w-0 rounded-[14px] border border-[#1E251A]/[0.12] bg-[#FFFFFF] px-3.5 py-[11px] text-[13.5px] text-[#1E251A] outline-none transition focus:border-[#2E3B29] focus:ring-[3px] focus:ring-[#2E3B29]/15"
									bind:value={shipping.phone}
									required
								/>
							</label>
						</div>

						<label class="flex min-w-0 flex-col gap-1.5">
							<span class="text-[12.5px] font-semibold text-[#1E251A]">Email</span>
							<input
								type="email"
								class="w-full min-w-0 rounded-[14px] border border-[#1E251A]/[0.12] bg-[#FFFFFF] px-3.5 py-[11px] text-[13.5px] text-[#1E251A] outline-none transition focus:border-[#2E3B29] focus:ring-[3px] focus:ring-[#2E3B29]/15"
								bind:value={shipping.email}
								required
							/>
						</label>

						<label class="flex min-w-0 flex-col gap-1.5">
							<span class="text-[12.5px] font-semibold text-[#1E251A]">Address</span>
							<input
								type="text"
								class="w-full min-w-0 rounded-[14px] border border-[#1E251A]/[0.12] bg-[#FFFFFF] px-3.5 py-[11px] text-[13.5px] text-[#1E251A] outline-none transition focus:border-[#2E3B29] focus:ring-[3px] focus:ring-[#2E3B29]/15"
								placeholder="House / Street / Locality"
								bind:value={shipping.addressLine1}
								required
							/>
						</label>

						<div class="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-3.5">
							<label class="flex min-w-0 flex-col gap-1.5">
								<span class="text-[12.5px] font-semibold text-[#1E251A]">City</span>
								<input
									type="text"
									class="w-full min-w-0 rounded-[14px] border border-[#1E251A]/[0.12] bg-[#FFFFFF] px-3.5 py-[11px] text-[13.5px] text-[#1E251A] outline-none transition focus:border-[#2E3B29] focus:ring-[3px] focus:ring-[#2E3B29]/15"
									bind:value={shipping.city}
									required
								/>
							</label>
							<label class="flex min-w-0 flex-col gap-1.5">
								<span class="text-[12.5px] font-semibold text-[#1E251A]">State</span>
								<input
									type="text"
									class="w-full min-w-0 rounded-[14px] border border-[#1E251A]/[0.12] bg-[#FFFFFF] px-3.5 py-[11px] text-[13.5px] text-[#1E251A] outline-none transition focus:border-[#2E3B29] focus:ring-[3px] focus:ring-[#2E3B29]/15"
									bind:value={shipping.state}
									required
								/>
							</label>
							<label class="flex min-w-0 flex-col gap-1.5">
								<span class="text-[12.5px] font-semibold text-[#1E251A]">PIN Code</span>
								<input
									type="text"
									inputmode="numeric"
									maxlength="6"
									placeholder="560071"
									class="w-full min-w-0 rounded-[14px] border border-[#1E251A]/[0.12] bg-[#FFFFFF] px-3.5 py-[11px] text-[13.5px] text-[#1E251A] tabular-nums outline-none transition focus:border-[#2E3B29] focus:ring-[3px] focus:ring-[#2E3B29]/15"
									bind:value={shipping.pincode}
									required
								/>
							</label>
						</div>
					</div>

					<aside class="flex min-w-0 flex-col gap-3 rounded-[20px] border border-[#1E251A]/[0.08] bg-[#FAF5EE] p-[18px] shadow-[0_10px_28px_-16px_rgba(30,37,26,0.14)] lg:sticky lg:top-24 lg:gap-3.5 lg:rounded-[22px] lg:p-[22px]">
						<div class="flex items-center justify-between gap-2">
							<h2 class="m-0 text-[15px] font-bold tracking-[-0.015em] text-[#1E251A]">
								Order Summary
							</h2>
							<span class="rounded-full bg-[#E9E3D6] px-2.5 py-1 text-[11.5px] font-bold text-[#2E3B29] tabular-nums">
								{itemsCount} {itemsCount === 1 ? 'item' : 'items'}
							</span>
						</div>

						<ul class="m-0 flex list-none flex-col gap-2.5 p-0">
							{#each normalizedItems as item, idx (item?.id ?? `${item.sku}-${idx}`)}
								{@const variantLabel = [item.color || item.variant, item.size]
									.filter(Boolean)
									.join(' · ')}
								<li class="flex min-w-0 items-center gap-3 rounded-2xl border border-[#1E251A]/[0.06] bg-[#FFFFFF] p-3 shadow-[0_2px_8px_rgba(30,37,26,0.03)]">
									{#if item.image_url}
										<img
											src={item.image_url}
											alt={item.title}
											class="h-14 w-14 shrink-0 rounded-xl object-cover bg-[#FAF5EE]"
										/>
									{/if}
									<div class="min-w-0 flex-1">
										<div class="truncate text-[14px] font-bold text-[#1E251A]">{item.title}</div>
										<div class="mt-0.5 text-xs text-[#4E5C46]">
											{variantLabel ? `${variantLabel} · ` : ''}Qty: {item.qty}
										</div>
									</div>
									<div class="whitespace-nowrap text-[14px] font-bold text-[#1E251A] tabular-nums">
										₹{(item.price * item.qty).toLocaleString('en-IN')}
									</div>
								</li>
							{/each}
						</ul>

						<div class="my-0.5 h-px bg-[#1E251A]/[0.08]"></div>

						<div class="flex items-center justify-between px-0.5 text-[13px] text-[#4E5C46]">
							<span>Subtotal</span>
							<span class="font-medium text-[#1E251A] tabular-nums">₹{subtotal.toLocaleString('en-IN')}</span>
						</div>

						<div class="flex items-center justify-between px-0.5 text-[13px] text-[#4E5C46]">
							<span>Delivery</span>
							{#if shippingFee === 0}
								<span class="font-bold text-[#2E3B29]">Free</span>
							{:else}
								<span class="font-medium text-[#1E251A] tabular-nums">₹{shippingFee.toLocaleString('en-IN')}</span>
							{/if}
						</div>

						<div class="flex items-center justify-between border-t border-[#1E251A]/[0.08] px-0.5 pt-2.5">
							<span class="text-[14.5px] font-semibold text-[#1E251A]">Total</span>
							<strong class="text-[19px] font-extrabold text-[#1E251A] tabular-nums">
								₹{payableTotal.toLocaleString('en-IN')}
							</strong>
						</div>

						{#if errorMsg}
							<div class="rounded-[14px] border border-[#D6AF91] bg-[#D6AF91]/25 px-3 py-2.5 text-[12.5px] font-semibold text-[#1E251A]">
								{errorMsg}
							</div>
						{/if}

						<button
							type="submit"
							class="mt-1 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2E3B29] px-5 py-[13px] text-[14.5px] font-bold text-[#FAF5EE] shadow-[0_12px_24px_-8px_rgba(46,59,41,0.5)] transition hover:bg-[#4E5C46] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
							disabled={submitting || paying}
						>
							<span>
								{submitting
									? 'Saving Order...'
									: paying
										? 'Opening Razorpay...'
										: `Pay ₹${payableTotal.toLocaleString('en-IN')} & Complete Order`}
							</span>
							<span aria-hidden="true">→</span>
						</button>
					</aside>
				</form>
			{/if}
		</div>
	</div>
</section>