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
			image_url: imageUrl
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
				image_url: it.image_url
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

<section class="checkout-page">
	<div class="checkout-frame">
		<header class="hero-band">
			<div class="hero-copy">
				<div class="eyebrow-row">
					<a href="/cart" class="back-link">
						<span aria-hidden="true">←</span>
						<span>Cart</span>
					</a>
					<p class="eyebrow">Treasure Of Memories</p>
				</div>
				<h1>Complete Your <span class="accent">Order</span></h1>
				<p class="subtitle">Confirm delivery details and review your custom frame.</p>
			</div>

			{#if data?.user}
				<div class="hero-actions">
					<div class="account-pill">
						<span class="account-name">
							Signed in: <strong>{data.user.full_name || data.user.email}</strong>
						</span>
						<span class="account-email">{data.user.email}</span>
					</div>
				</div>
			{/if}
		</header>

		<div class="body-band">
			{#if orderRef}
				<div class="status-card ok">
					<p class="eyebrow">{paymentDone ? 'Order Paid & Confirmed' : 'Order Saved · Payment Pending'}</p>
					<h2>Reference #{orderRef}</h2>
					<p class="muted">
						Send your reference ID and video on WhatsApp (9008527266) to link playback.
					</p>

					{#if errorMsg}
						<div class="err-banner status-err">{errorMsg}</div>
					{/if}

					<div class="status-actions">
						{#if !paymentDone && payableTotal > 0}
							<button
								type="button"
								class="cta-btn status-cta"
								disabled={paying}
								onclick={() => launchPayment(orderRef)}
							>
								{paying
									? 'Opening Razorpay...'
									: `Pay ₹${payableTotal.toLocaleString('en-IN')} with Razorpay`}
							</button>
						{/if}
						<button type="button" class="secondary-btn" onclick={() => goto('/account')}>
							View My Orders
						</button>
						<button type="button" class="ghost-btn" onclick={() => goto('/')}>
							Continue Shopping →
						</button>
					</div>
				</div>
			{:else if !loaded}
				<p class="muted center">Loading your checkout draft...</p>
			{:else if normalizedItems.length === 0}
				<div class="status-card">
					<h2>No checkout draft found</h2>
					<p class="muted">Add a custom frame to your cart before checking out.</p>
					<a href="/cart" class="cta-btn link-btn status-cta">Return to Cart →</a>
				</div>
			{:else}
				<form class="checkout-stack" novalidate onsubmit={handlePlaceOrder}>
					<div class="panel">
						<h2 class="panel-title">Delivery Details</h2>

						<div class="contact-grid">
							<label class="field">
								<span class="field-label">Full Name</span>
								<input type="text" class="pill-input" bind:value={shipping.fullName} required />
							</label>

							<label class="field">
								<span class="field-label">Phone Number</span>
								<input type="tel" class="pill-input" bind:value={shipping.phone} required />
							</label>
						</div>

						<label class="field">
							<span class="field-label">Email</span>
							<input type="email" class="pill-input" bind:value={shipping.email} required />
						</label>

						<label class="field">
							<span class="field-label">Address</span>
							<input
								type="text"
								class="pill-input"
								placeholder="House / Street / Locality"
								bind:value={shipping.addressLine1}
								required
							/>
						</label>

						<div class="address-grid">
							<label class="field">
								<span class="field-label">City</span>
								<input type="text" class="pill-input" bind:value={shipping.city} required />
							</label>
							<label class="field">
								<span class="field-label">State</span>
								<input type="text" class="pill-input" bind:value={shipping.state} required />
							</label>
							<label class="field">
								<span class="field-label">PIN Code</span>
								<input
									type="text"
									inputmode="numeric"
									maxlength="6"
									placeholder="560071"
									class="pill-input"
									bind:value={shipping.pincode}
									required
								/>
							</label>
						</div>
					</div>

					<aside class="panel summary-panel">
						<div class="summary-head">
							<h2 class="panel-title">Order Summary</h2>
							<span class="count-pill">{itemsCount} {itemsCount === 1 ? 'item' : 'items'}</span>
						</div>

						<ul class="item-list">
							{#each normalizedItems as item, idx (item?.id ?? `${item.sku}-${idx}`)}
								{@const variantLabel = [item.color || item.variant, item.size]
									.filter(Boolean)
									.join(' · ')}
								<li class="item-row">
									{#if item.image_url}
										<img src={item.image_url} alt={item.title} class="thumb" />
									{/if}
									<div class="item-meta">
										<div class="item-title">{item.title}</div>
										<div class="item-sub">
											{variantLabel ? `${variantLabel} · ` : ''}Qty: {item.qty}
										</div>
									</div>
									<div class="item-price">
										₹{(item.price * item.qty).toLocaleString('en-IN')}
									</div>
								</li>
							{/each}
						</ul>

						<div class="summary-divider"></div>

						<div class="meta-line">
							<span>Subtotal</span>
							<span>₹{subtotal.toLocaleString('en-IN')}</span>
						</div>

						<div class="meta-line">
							<span>Delivery</span>
							{#if shippingFee === 0}
								<span class="free-tag">Free</span>
							{:else}
								<span>₹{shippingFee.toLocaleString('en-IN')}</span>
							{/if}
						</div>

						<div class="total-row">
							<span class="total-label">Total</span>
							<strong class="total-value">₹{payableTotal.toLocaleString('en-IN')}</strong>
						</div>

						{#if errorMsg}
							<div class="err-banner">{errorMsg}</div>
						{/if}

						<button type="submit" class="cta-btn" disabled={submitting || paying}>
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

<style>
	.checkout-page {
		min-height: calc(100vh - 64px);
		padding: 88px 14px 64px;
		background:
			radial-gradient(circle at 12% 6%, rgba(252, 232, 229, 0.9), transparent 38%),
			radial-gradient(circle at 90% 14%, rgba(244, 214, 208, 0.45), transparent 40%),
			#f7f3ee;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		box-sizing: border-box;
	}

	.checkout-frame {
		width: 100%;
		max-width: 480px;
		border-radius: 28px;
		background: #ffffff;
		border: 1px solid rgba(28, 30, 27, 0.08);
		box-shadow: 0 20px 48px -24px rgba(28, 30, 27, 0.2);
		overflow: hidden;
		box-sizing: border-box;
		scroll-margin-top: 96px;
	}

	.hero-band {
		padding: 20px 20px 18px;
		background: linear-gradient(180deg, #fce8e5 0%, #fff7f5 100%);
		border-bottom: 1px solid rgba(225, 38, 17, 0.08);
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.hero-copy {
		flex: 1 1 auto;
		min-width: 0;
	}

	.eyebrow-row {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}

	.hero-actions {
		display: flex;
		align-items: center;
		justify-content: flex-start;
	}

	.eyebrow {
		margin: 0;
		font-size: 10.5px;
		font-weight: 700;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: #c82514;
	}

	.back-link {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 11px;
		border-radius: 999px;
		background: #ffffff;
		border: 1px solid rgba(225, 38, 17, 0.18);
		font-size: 11.5px;
		font-weight: 700;
		line-height: 1;
		color: #c82514;
		text-decoration: none;
		white-space: nowrap;
		flex-shrink: 0;
		transition: background-color 0.15s ease, border-color 0.15s ease;
	}

	.back-link:hover {
		background: #fff3f1;
		border-color: rgba(225, 38, 17, 0.35);
	}

	h1 {
		margin: 8px 0 0;
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 30px;
		line-height: 1.15;
		color: #1c1e1b;
	}

	.accent {
		color: #e12611;
	}

	.subtitle {
		margin: 6px 0 0;
		font-size: 13px;
		color: #4b4d48;
	}

	.account-pill {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 10px 14px;
		border-radius: 16px;
		background: #ffffff;
		border: 1px solid rgba(225, 38, 17, 0.14);
		font-size: 12.5px;
	}

	.account-name,
	.account-name strong {
		color: #1c1e1b;
	}

	.account-email {
		color: #5c5e58;
		font-size: 12px;
	}

	.body-band {
		padding: 18px;
	}

	.checkout-stack {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.panel {
		padding: 18px;
		border-radius: 20px;
		background: #faf8f6;
		border: 1px solid rgba(28, 30, 27, 0.08);
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}

	.summary-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.panel-title {
		margin: 0;
		font-size: 15px;
		font-weight: 700;
		color: #1c1e1b;
	}

	.count-pill {
		font-size: 11.5px;
		font-weight: 700;
		color: #c82514;
		background: #fce8e5;
		padding: 4px 10px;
		border-radius: 999px;
	}

	.contact-grid,
	.address-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 12px;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 5px;
		min-width: 0;
	}

	.field-label {
		font-size: 12.5px;
		font-weight: 600;
		color: #1c1e1b;
	}

	.pill-input {
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
		padding: 11px 14px;
		border-radius: 14px;
		border: 1px solid rgba(28, 30, 27, 0.14);
		background: #ffffff;
		font-size: 13.5px;
		color: #1c1e1b;
		outline: none;
	}

	.pill-input:focus {
		border-color: #e12611;
		box-shadow: 0 0 0 3px rgba(225, 38, 17, 0.1);
	}

	.item-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.item-row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px;
		border-radius: 16px;
		background: #ffffff;
		border: 1px solid rgba(28, 30, 27, 0.06);
		min-width: 0;
	}

	.thumb {
		width: 56px;
		height: 56px;
		flex-shrink: 0;
		object-fit: cover;
		border-radius: 12px;
	}

	.item-meta {
		flex: 1;
		min-width: 0;
	}

	.item-title {
		font-size: 14px;
		font-weight: 700;
		color: #1c1e1b;
	}

	.item-sub {
		font-size: 12px;
		color: #5c5e58;
		margin-top: 2px;
	}

	.item-price {
		font-size: 14px;
		font-weight: 700;
		color: #1c1e1b;
		white-space: nowrap;
	}

	.summary-divider {
		height: 1px;
		background: rgba(28, 30, 27, 0.1);
		margin: 2px 0;
	}

	.meta-line,
	.total-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 2px;
	}

	.meta-line {
		font-size: 13px;
		color: #5c5e58;
	}

	.free-tag {
		font-weight: 700;
		color: #15803d;
	}

	.total-label {
		font-size: 14.5px;
		font-weight: 600;
		color: #1c1e1b;
	}

	.total-value {
		font-size: 19px;
		font-weight: 800;
		color: #1c1e1b;
	}

	.err-banner {
		padding: 10px 12px;
		border-radius: 14px;
		background: #fef2f2;
		border: 1px solid rgba(220, 38, 38, 0.25);
		color: #b91c1c;
		font-size: 12.5px;
		font-weight: 600;
	}

	.status-err {
		max-width: 420px;
		margin: 14px auto 0;
	}

	.status-actions {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		margin-top: 16px;
	}

	.secondary-btn,
	.ghost-btn {
		padding: 10px 18px;
		border-radius: 999px;
		font-size: 13.5px;
		font-weight: 700;
		cursor: pointer;
	}

	.secondary-btn {
		background: #ffffff;
		border: 1px solid rgba(28, 30, 27, 0.18);
		color: #1c1e1b;
	}

	.ghost-btn {
		background: transparent;
		border: 0;
		color: #5c5e58;
	}

	.cta-btn {
		margin-top: 4px;
		width: 100%;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 13px 20px;
		border: 0;
		border-radius: 999px;
		background: linear-gradient(90deg, #ef2b12 0%, #c81b09 100%);
		color: #ffffff;
		font-size: 14.5px;
		font-weight: 700;
		cursor: pointer;
		box-shadow: 0 12px 24px -8px rgba(225, 38, 17, 0.55);
		box-sizing: border-box;
	}

	.cta-btn:disabled {
		opacity: 0.65;
	}

	.status-cta {
		max-width: 300px;
		margin: 0 auto;
	}

	.link-btn {
		text-decoration: none;
	}

	.status-card {
		text-align: center;
		padding: 36px 20px;
		border-radius: 20px;
		background: #faf8f6;
	}

	.status-card h2 {
		margin: 8px 0;
		font-size: 20px;
		color: #1c1e1b;
	}

	.muted {
		color: #5c5e58;
		font-size: 13px;
		margin: 0;
	}

	.center {
		text-align: center;
		padding: 32px 0;
	}

	@media (min-width: 860px) {
		.checkout-page {
			padding: 104px 24px 56px;
		}

		.checkout-frame {
			max-width: 1140px;
			border-radius: 28px;
		}

		.hero-band {
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 24px;
			padding: 22px 28px;
		}

		.hero-actions {
			align-items: center;
			justify-content: flex-end;
			flex-shrink: 0;
		}

		h1 {
			font-size: 34px;
		}

		.account-pill {
			align-items: flex-end;
			padding: 11px 16px;
			flex-shrink: 0;
		}

		.body-band {
			padding: 24px 28px 28px;
		}

		.checkout-stack {
			display: grid;
			grid-template-columns: minmax(0, 1.45fr) minmax(350px, 0.9fr);
			gap: 20px;
			align-items: start;
		}

		.panel {
			padding: 22px;
			gap: 14px;
			border-radius: 22px;
		}

		.summary-panel {
			position: sticky;
			top: 96px;
		}

		.contact-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 14px;
		}

		.address-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 14px;
		}
	}
	
</style>