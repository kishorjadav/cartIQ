<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	const orders = $derived.by(() => (Array.isArray(data?.orders) ? data.orders : []));
	const currentUser = $derived.by(() => (form?.success && form?.user ? form.user : data?.user));

	let fullName = $state(data?.user?.full_name || '');
	let phone = $state(data?.user?.phone || '');
	let addressLine = $state(data?.user?.address || '');
	let landmark = $state(data?.user?.landmark || '');
	let city = $state(data?.user?.city || 'Bengaluru');
	let stateName = $state(data?.user?.state || 'Karnataka');
	let pincode = $state(data?.user?.pincode || '');
	let whatsappOptIn = $state(data?.user?.whatsapp_opt_in ?? true);

	// Change Password state
	let currentPassword = $state('');
	let newPassword = $state('');
	let confirmPassword = $state('');
	let showPasswords = $state(false);
	let changingPassword = $state(false);
	let passwordTouched = $state({
		current_password: false,
		new_password: false,
		confirm_password: false
	});

	let saving = $state(false);
	let activeSection = $state('overview'); // 'overview' | 'profile' | 'orders' | 'refund' | 'security' | 'language'
	let languagePref = $state('English (IN)');
	let expandedOrderId = $state(null);
	let brokenImages = $state(new Set());

	let desktopPhoneEl = $state(null);
	let mobilePhoneEl = $state(null);
	let lastFocusedServerPhoneError = $state('');
	let hydratedUserKey = $state('');

	let touched = $state({
		full_name: false,
		phone: false,
		address: false,
		landmark: false,
		pincode: false,
		city: false,
		state: false
	});

	function applyUserToForm(u) {
		if (!u) return;
		fullName = u.full_name ?? '';
		phone = u.phone ?? '';
		addressLine = u.address ?? '';
		landmark = u.landmark ?? '';
		city = u.city ?? 'Bengaluru';
		stateName = u.state ?? 'Karnataka';
		pincode = u.pincode ?? '';
		whatsappOptIn = u.whatsapp_opt_in ?? true;
	}

	$effect(() => {
		const sourceUser = currentUser;
		if (!sourceUser) return;

		const key = JSON.stringify([
			sourceUser.id,
			sourceUser.full_name,
			sourceUser.phone,
			sourceUser.address,
			sourceUser.landmark,
			sourceUser.city,
			sourceUser.state,
			sourceUser.pincode,
			sourceUser.whatsapp_opt_in,
			form?.success ? 'saved' : ''
		]);

		if (key !== hydratedUserKey) {
			hydratedUserKey = key;
			applyUserToForm(sourceUser);
			if (form?.success) {
				touched = {
					full_name: false,
					phone: false,
					address: false,
					landmark: false,
					pincode: false,
					city: false,
					state: false
				};
			}
		}
	});

	$effect(() => {
		if (form?.passwordSuccess) {
			currentPassword = '';
			newPassword = '';
			confirmPassword = '';
			passwordTouched = {
				current_password: false,
				new_password: false,
				confirm_password: false
			};
		}
	});

	const BLOCKED_WORDS = ['test', 'asdf', 'qwerty', 'dummy', 'fake', 'none', 'na', 'n/a'];

	function normalizePhoneDigits(value) {
		return String(value ?? '').replace(/\D/g, '').slice(0, 10);
	}

	function normalizePincodeDigits(value) {
		return String(value ?? '').replace(/\D/g, '').slice(0, 6);
	}

	function validateProfile() {
		const fn = String(fullName ?? '').trim().replace(/\s+/g, ' ');
		const ph = normalizePhoneDigits(phone);
		const addr = String(addressLine ?? '').trim().replace(/\s+/g, ' ');
		const lm = String(landmark ?? '').trim().replace(/\s+/g, ' ');
		const c = String(city ?? '').trim().replace(/\s+/g, ' ');
		const st = String(stateName ?? '').trim().replace(/\s+/g, ' ');
		const pin = normalizePincodeDigits(pincode);

		const errors = {};

		if (!fn) errors.full_name = 'Full name is required.';
		else if (fn.length < 2) errors.full_name = 'Enter at least 2 characters.';
		else if (fn.length > 80) errors.full_name = 'Full name must be 80 characters or fewer.';
		else if (!/^[A-Za-z][A-Za-z .'-]*$/.test(fn)) {
			errors.full_name = 'Use letters, spaces, dots, or hyphens only.';
		} else if (BLOCKED_WORDS.includes(fn.toLowerCase())) {
			errors.full_name = 'Enter your real full name.';
		}

		if (!ph) errors.phone = 'Phone number is required.';
		else if (!/^[6-9]\d{9}$/.test(ph)) {
			errors.phone = 'Enter a valid 10-digit mobile number starting with 6–9.';
		}

		if (!addr) errors.address = 'Delivery address is required.';
		else if (addr.length < 8) {
			errors.address = 'Include house/plot, street, and area (min 8 chars).';
		} else if (addr.length > 220) {
			errors.address = 'Address must be 220 characters or fewer.';
		} else if (!/[A-Za-z]/.test(addr)) {
			errors.address = 'Address must include street or area names.';
		}

		if (lm) {
			if (lm.length < 3) errors.landmark = 'Landmark must be at least 3 characters.';
			else if (lm.length > 100) errors.landmark = 'Landmark must be 100 characters or fewer.';
		}

		if (!pin) errors.pincode = 'Pincode is required.';
		else if (!/^[1-9]\d{5}$/.test(pin)) {
			errors.pincode = 'Enter a valid 6-digit pincode (cannot start with 0).';
		}

		if (!c) errors.city = 'City is required.';
		else if (c.length < 2 || c.length > 60) errors.city = 'City must be 2–60 characters.';
		else if (!/^[A-Za-z][A-Za-z .'-]*$/.test(c)) {
			errors.city = 'City should contain letters only.';
		}

		if (!st) errors.state = 'State is required.';
		else if (st.length < 2 || st.length > 60) errors.state = 'State must be 2–60 characters.';
		else if (!/^[A-Za-z][A-Za-z .'-]*$/.test(st)) {
			errors.state = 'State should contain letters only.';
		}

		return { valid: Object.keys(errors).length === 0, errors };
	}

	const clientValidation = $derived.by(() => validateProfile());

	function fieldError(name) {
		if (form?.success) return '';
		if (form?.fieldErrors?.[name]) return form.fieldErrors[name];
		if (touched[name]) return clientValidation.errors[name] || '';
		return '';
	}

	const bannerMessage = $derived.by(() => {
		if (!form?.success && form?.fieldErrors?.phone) {
			return `Mobile number issue: ${form.fieldErrors.phone}`;
		}
		return form?.message || '';
	});

	function validatePasswordForm() {
		const errors = {};
		if (!currentPassword.trim()) {
			errors.current_password = 'Enter your current password.';
		}
		if (!newPassword) {
			errors.new_password = 'Enter a new password.';
		} else if (newPassword.length < 8) {
			errors.new_password = 'Use at least 8 characters.';
		} else if (newPassword === currentPassword) {
			errors.new_password = 'New password must be different from current password.';
		}
		if (!confirmPassword) {
			errors.confirm_password = 'Confirm your new password.';
		} else if (confirmPassword !== newPassword) {
			errors.confirm_password = 'Passwords do not match.';
		}
		return { valid: Object.keys(errors).length === 0, errors };
	}

	const passwordValidation = $derived.by(() => validatePasswordForm());

	function passwordFieldError(name) {
		if (form?.passwordSuccess) return '';
		if (form?.passwordFieldErrors?.[name]) return form.passwordFieldErrors[name];
		if (passwordTouched[name]) return passwordValidation.errors[name] || '';
		return '';
	}

	function handlePasswordSubmit(event) {
		passwordTouched = {
			current_password: true,
			new_password: true,
			confirm_password: true
		};
		if (!passwordValidation.valid) {
			event.preventDefault();
		}
	}

	function focusPhoneInput() {
		const target =
			window.innerWidth >= 900
				? desktopPhoneEl || mobilePhoneEl
				: mobilePhoneEl || desktopPhoneEl;
		if (!target) return;
		target.focus();
		target.scrollIntoView({ behavior: 'smooth', block: 'center' });
	}

	$effect(() => {
		const serverPhoneErr = !form?.success ? form?.fieldErrors?.phone || '' : '';
		if (serverPhoneErr && serverPhoneErr !== lastFocusedServerPhoneError) {
			lastFocusedServerPhoneError = serverPhoneErr;
			touched = { ...touched, phone: true };
			activeSection = 'profile';
			queueMicrotask(focusPhoneInput);
		}
	});

	function markTouched(name) {
		touched = { ...touched, [name]: true };
	}

	function handleSubmit(event) {
		touched = {
			full_name: true,
			phone: true,
			address: true,
			landmark: true,
			pincode: true,
			city: true,
			state: true
		};
		if (!clientValidation.valid) {
			event.preventDefault();
			if (clientValidation.errors.phone) {
				queueMicrotask(focusPhoneInput);
			}
		}
	}

	const initials = $derived.by(() => {
		const raw = (currentUser?.full_name || currentUser?.email || 'OL').trim();
		const parts = raw.split(/\s+/).filter(Boolean);
		if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
		return raw.slice(0, 2).toUpperCase();
	});

	const formattedPhone = $derived.by(() => {
		const digits = normalizePhoneDigits(phone || currentUser?.phone || '');
		return digits ? `+91 ${digits}` : currentUser?.email || '';
	});

	const formattedAddress = $derived.by(() =>
		[addressLine, landmark && `Near ${landmark}`, city, stateName, pincode && `- ${pincode}`]
			.filter(Boolean)
			.join(', ')
			.replace(', - ', ' - ')
	);

	function formatCurrency(amount, currency = 'INR') {
		return new Intl.NumberFormat('en-IN', {
			style: 'currency',
			currency: currency || 'INR',
			maximumFractionDigits: 0
		}).format(Number(amount || 0));
	}

	function formatDate(value) {
		if (!value) return '';
		const d = new Date(value);
		if (Number.isNaN(d.getTime())) return String(value);
		return d.toLocaleDateString('en-IN', {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		});
	}

	function normalizeImgUrl(rawVal) {
		if (!rawVal || typeof rawVal !== 'string') return '';
		const trimmed = rawVal.trim();
		if (!trimmed || trimmed === 'null' || trimmed === 'undefined' || trimmed === '[]') return '';
		if (trimmed.startsWith('[')) {
			try {
				const arr = JSON.parse(trimmed);
				if (Array.isArray(arr) && arr.length > 0) {
					return normalizeImgUrl(typeof arr[0] === 'string' ? arr[0] : arr[0]?.url || arr[0]?.src || '');
				}
			} catch {
				return '';
			}
		}
		if (brokenImages.has(trimmed)) return '';
		if (
			trimmed.startsWith('http://') ||
			trimmed.startsWith('https://') ||
			trimmed.startsWith('data:') ||
			trimmed.startsWith('/')
		) {
			return trimmed;
		}
		return `/${trimmed.replace(/^\.?\//, '')}`;
	}

	function markBrokenImage(src) {
		if (!src) return;
		const next = new Set(brokenImages);
		next.add(src);
		brokenImages = next;
	}

	function extractImage(obj, depth = 0) {
		if (!obj || depth > 2) return '';
		if (typeof obj === 'string') {
			const s = obj.trim();
			if (s.startsWith('{') || s.startsWith('[')) {
				try {
					return extractImage(JSON.parse(s), depth + 1);
				} catch {
					return normalizeImgUrl(s);
				}
			}
			return normalizeImgUrl(s);
		}
		if (Array.isArray(obj)) {
			for (const entry of obj) {
				const found = extractImage(entry, depth + 1);
				if (found) return found;
			}
			return '';
		}
		if (typeof obj !== 'object') return '';

		const candidates = [
			obj.image,
			obj.image_url,
			obj.imageUrl,
			obj.thumbnail,
			obj.thumbnail_url,
			obj.thumb_url,
			obj.product_image,
			obj.productImage,
			obj.photo,
			obj.photo_url,
			obj.preview_url,
			obj.previewImage,
			obj.src,
			obj.url,
			obj.storage_path
		];
		for (const c of candidates) {
			const normalized = extractImage(c, depth + 1);
			if (normalized) return normalized;
		}

		const nested = [obj.media, obj.images, obj.photos, obj.metadata, obj.meta, obj.design, obj.frame];
		for (const n of nested) {
			const found = extractImage(n, depth + 1);
			if (found) return found;
		}

		const slugKey = obj.product_slug || obj.slug || obj.sku;
		if (slugKey && data?.catalogImages?.[slugKey]) {
			return normalizeImgUrl(data.catalogImages[slugKey]);
		}
		return '';
	}

	function parseOrderItems(order) {
		const raw = order?.items ?? order?.order_items ?? order?.line_items ?? [];
		let list = raw;
		if (typeof raw === 'string') {
			try {
				list = JSON.parse(raw);
			} catch {
				list = [];
			}
		}
		if (!Array.isArray(list)) return [];
		return list.map((item, idx) => ({
			id: item?.id ?? idx,
			name: item?.name || item?.title || item?.product_name || 'Custom Acrylic Photo Frame',
			variant: item?.variant || item?.size || item?.frame_size || item?.finish || '',
			qty: Number(item?.qty ?? item?.quantity ?? 1) || 1,
			price: item?.price ?? item?.unit_price ?? item?.amount ?? null,
			image: extractImage(item)
		}));
	}

	function toggleOrder(id) {
		expandedOrderId = expandedOrderId === id ? null : id;
	}

	async function handleLogout() {
	try {
		await fetch('/api/auth/logout', { method: 'POST' }); // match your actual route (/logout or /api/auth/logout)
	} finally {
		window.location.href = '/login';
	}
}
</script>

{#snippet overviewRows(compact = false)}
	<div class={compact ? 'mt-2 flex flex-col gap-1' : 'mt-4 flex flex-col gap-1.5'}>
		<button type="button" onclick={() => (activeSection = 'profile')} class="loft-row">
			<span class="loft-badge bg-[#e6f3ff] text-[#0f5c99]">👤</span>
			<span class="loft-row-copy">
				<strong>My Profile</strong>
				<small>{formattedAddress || (compact ? 'Add delivery address' : 'Add delivery address & pincode')}</small>
			</span>
			<span class="loft-chev">›</span>
		</button>

		<button type="button" onclick={() => (activeSection = 'orders')} class="loft-row">
			<span class="loft-badge bg-[#e7f7dc] text-[#1f5c14]">📦</span>
			<span class="loft-row-copy">
				<strong>My Orders</strong>
				<small>{orders.length} order{orders.length === 1 ? '' : 's'}</small>
			</span>
			<span class="loft-chev">›</span>
		</button>

		<button type="button" onclick={() => (activeSection = 'security')} class="loft-row">
			<span class="loft-badge bg-[#fff4d6] text-[#8f5d00]">🔒</span>
			<span class="loft-row-copy"><strong>Change Password</strong></span>
			<span class="loft-chev">›</span>
		</button>
		<form method="POST" action="?/logout">
			<button type="button" onclick={handleLogout} class="loft-row">
				<span class="loft-badge bg-[#fff4d6] text-[#8f5d00]"><img width="30" height="30" src="https://img.icons8.com/arcade/64/exit.png" alt="exit"/></span>
				<span class="loft-row-copy"><strong>Logout</strong></span>
				
			</button>
		</form>
		
	</div>
{/snippet}

{#snippet orderCard(order)}
	{@const items = parseOrderItems(order)}
	{@const isOpen = expandedOrderId === order.id}
	{@const fallbackImage = extractImage(order)}
	{@const fallbackTitle = order?.product_name || order?.title || order?.item_summary || 'Custom Acrylic Photo Frame'}

	<article class="loft-order-card">
		<div class="loft-order-head">
			<div class="min-w-0 flex-1">
				<div class="loft-order-title-row">
					<strong class="loft-order-num">{order.order_number}</strong>
					{#if order.created_at}
						<span class="loft-date-chip">{formatDate(order.created_at)}</span>
					{/if}
				</div>
				<p class="loft-order-sub">
					{formatCurrency(order.total_amount, order.currency)} · Payment: {order.payment_status || 'pending'}
					{#if order.payment_method} · {order.payment_method}{/if}
				</p>
			</div>
			<span class="loft-status">{order.status || 'pending'}</span>
		</div>

		<div class="loft-order-items">
			{#if items.length > 0}
				{#each items as item (item.id)}
					{@const src = item.image || fallbackImage}
					<div class="loft-item-row">
						{#if src}
							<img
								src={src}
								alt={item.name}
								class="loft-thumb"
								onerror={() => markBrokenImage(src)}
							/>
						{:else}
							<div class="loft-thumb fallback" aria-hidden="true">🖼️</div>
						{/if}
						<div class="min-w-0 flex-1">
							<div class="loft-item-title">{item.name}</div>
							<div class="loft-item-meta">
								{#if item.variant}<span>{item.variant}</span>{/if}
								<span>Qty: {item.qty}</span>
								{#if item.price !== null && item.price !== undefined}
									<span>{formatCurrency(item.price, order.currency)}</span>
								{/if}
							</div>
						</div>
					</div>
				{/each}
			{:else}
				<div class="loft-item-row">
					{#if fallbackImage}
						<img
							src={fallbackImage}
							alt={fallbackTitle}
							class="loft-thumb"
							onerror={() => markBrokenImage(fallbackImage)}
						/>
					{:else}
						<div class="loft-thumb fallback" aria-hidden="true">🖼️</div>
					{/if}
					<div class="min-w-0 flex-1">
						<div class="loft-item-title">{fallbackTitle}</div>
						<div class="loft-item-meta">
							{#if order.size || order.frame_size}
								<span>Size: {order.size || order.frame_size}</span>
							{/if}
							<span>Qty: {order.quantity || 1}</span>
						</div>
					</div>
				</div>
			{/if}
		</div>

		<div class="loft-order-footer">
			<button type="button" onclick={() => toggleOrder(order.id)} class="loft-pill-btn">
				{isOpen ? 'Hide Details ▲' : 'Order Details ▼'}
			</button>
			<a
				href={`https://wa.me/919008527266?text=${encodeURIComponent(`Hi Treasure Of Memories, need help with order ${order.order_number}`)}`}
				target="_blank"
				rel="noopener noreferrer"
				class="loft-wa-pill"
			>
				WhatsApp Support
			</a>
		</div>

		{#if isOpen}
			<div class="loft-order-drawer">
				<div><span>Order ID:</span> <strong>{order.order_number}</strong></div>
				<div><span>Fulfillment:</span> <strong>{order.status || 'pending'}</strong></div>
				<div><span>Payment:</span> <strong>{order.payment_status || 'pending'}</strong></div>
				{#if order.tracking_id || order.awb_number}
					<div><span>Tracking:</span> <strong>{order.tracking_id || order.awb_number}</strong></div>
				{/if}
				{#if order.shipping_address || formattedAddress}
					<div class="loft-drawer-span">
						<span>Delivery Address:</span>
						<strong>{order.shipping_address || formattedAddress}</strong>
					</div>
				{/if}
			</div>
		{/if}
	</article>
{/snippet}

{#snippet passwordForm(isDesktop = false)}
	<div class="loft-security-card">
		<p class="loft-security-meta">Signed in as <strong>{currentUser.email}</strong></p>

		{#if form?.passwordMessage}
			<div role="alert" class={['loft-banner mb-4', form?.passwordSuccess ? 'ok' : 'err']}>
				{form.passwordMessage}
			</div>
		{/if}

		<form
			method="POST"
			action="?/changePassword"
			novalidate
			onsubmit={handlePasswordSubmit}
			use:enhance={() => {
				changingPassword = true;
				return async ({ update }) => {
					changingPassword = false;
					await update({ reset: false });
				};
			}}
			class="space-y-4"
		>
			<label class="loft-field">
				<span>Current Password *</span>
				<input
					type={showPasswords ? 'text' : 'password'}
					name="current_password"
					autocomplete="current-password"
					aria-invalid={!!passwordFieldError('current_password')}
					class={[passwordFieldError('current_password') && 'invalid']}
					bind:value={currentPassword}
					onblur={() => (passwordTouched = { ...passwordTouched, current_password: true })}
					required
				/>
				{#if passwordFieldError('current_password')}
					<small role="alert" class="loft-err">{passwordFieldError('current_password')}</small>
				{/if}
			</label>

			<div class={isDesktop ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : 'space-y-4'}>
				<label class="loft-field">
					<span>New Password *</span>
					<input
						type={showPasswords ? 'text' : 'password'}
						name="new_password"
						autocomplete="new-password"
						aria-invalid={!!passwordFieldError('new_password')}
						class={[passwordFieldError('new_password') && 'invalid']}
						bind:value={newPassword}
						onblur={() => (passwordTouched = { ...passwordTouched, new_password: true })}
						required
					/>
					{#if passwordFieldError('new_password')}
						<small role="alert" class="loft-err">{passwordFieldError('new_password')}</small>
					{:else}
						<small class="loft-hint">At least 8 characters.</small>
					{/if}
				</label>

				<label class="loft-field">
					<span>Confirm New Password *</span>
					<input
						type={showPasswords ? 'text' : 'password'}
						name="confirm_password"
						autocomplete="new-password"
						aria-invalid={!!passwordFieldError('confirm_password')}
						class={[passwordFieldError('confirm_password') && 'invalid']}
						bind:value={confirmPassword}
						onblur={() => (passwordTouched = { ...passwordTouched, confirm_password: true })}
						required
					/>
					{#if passwordFieldError('confirm_password')}
						<small role="alert" class="loft-err">{passwordFieldError('confirm_password')}</small>
					{/if}
				</label>
			</div>

			<label class="loft-check">
				<input type="checkbox" bind:checked={showPasswords} />
				<span>Show passwords</span>
			</label>

			<div class="pt-2">
				<button
					type="submit"
					disabled={changingPassword}
					class={isDesktop ? 'loft-cta' : 'loft-cta w-full'}
				>
					{changingPassword ? 'Updating...' : 'Update Password'}
				</button>
			</div>
		</form>
	</div>
{/snippet}

{#snippet languageSelector(maxWidth = false)}
	<div class={maxWidth ? 'max-w-sm space-y-2.5' : 'space-y-2.5'}>
		{#each ['English (IN)', 'Kannada', 'Hindi'] as lang}
			<button
				type="button"
				onclick={() => (languagePref = lang)}
				class={['loft-lang-btn', languagePref === lang && 'is-active']}
			>
				<span>{lang}</span>
				{#if languagePref === lang}<span>✓</span>{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet subHeader(title)}
	<div class="loft-subhead">
		<button
			type="button"
			aria-label="Back to Account Overview"
			onclick={() => (activeSection = 'overview')}
			class="loft-back-arrow"
		>
			←
		</button>
		<h2 class="loft-heading">{title}</h2>
	</div>
{/snippet}

{#snippet profileForm(isDesktop = false)}
	<form
		method="POST"
		action="?/updateProfile"
		novalidate
		onsubmit={handleSubmit}
		use:enhance={() => {
			saving = true;
			return async ({ update }) => {
				saving = false;
				await update({ reset: false });
			};
		}}
		class={isDesktop ? 'grid grid-cols-1 gap-x-6 gap-y-6 md:grid-cols-2' : 'space-y-5'}
	>
		<label class="loft-field">
			<span>Full Name *</span>
			<input type="text" name="full_name" aria-invalid={!!fieldError('full_name')} class={[fieldError('full_name') && 'invalid']} bind:value={fullName} onblur={() => markTouched('full_name')} required />
			{#if fieldError('full_name')}<small role="alert" class="loft-err">{fieldError('full_name')}</small>{/if}
		</label>

		<label class="loft-field">
			<span>Phone Number *</span>
			{#if isDesktop}
				<input bind:this={desktopPhoneEl} type="tel" name="phone" inputmode="numeric" maxlength="10" placeholder="9008527266" aria-invalid={!!fieldError('phone')} aria-describedby="desktop-phone-feedback" class={[fieldError('phone') && 'invalid']} value={phone} oninput={(e) => (phone = normalizePhoneDigits(e.currentTarget.value))} onblur={() => markTouched('phone')} required />
				{#if fieldError('phone')}
					<small id="desktop-phone-feedback" role="alert" class="loft-err">{fieldError('phone')}</small>
				{:else}
					<small id="desktop-phone-feedback" class="loft-hint">10-digit Indian mobile starting with 6, 7, 8, or 9.</small>
				{/if}
			{:else}
				<input bind:this={mobilePhoneEl} type="tel" name="phone" inputmode="numeric" maxlength="10" placeholder="9008527266" aria-invalid={!!fieldError('phone')} class={[fieldError('phone') && 'invalid']} value={phone} oninput={(e) => (phone = normalizePhoneDigits(e.currentTarget.value))} onblur={() => markTouched('phone')} required />
				{#if fieldError('phone')}<small role="alert" class="loft-err">{fieldError('phone')}</small>{/if}
			{/if}
		</label>

		<label class={isDesktop ? 'loft-field md:col-span-2' : 'loft-field'}>
			<span>Delivery Address *</span>
			<input type="text" name="address" placeholder="10#, Challaghatta, Kengeri" aria-invalid={!!fieldError('address')} class={[fieldError('address') && 'invalid']} bind:value={addressLine} onblur={() => markTouched('address')} required />
			{#if fieldError('address')}<small role="alert" class="loft-err">{fieldError('address')}</small>{/if}
		</label>

		<div class={isDesktop ? 'contents' : 'grid grid-cols-2 gap-4'}>
			<label class="loft-field">
				<span>Landmark</span>
				<input type="text" name="landmark" placeholder="Near NICE Road / temple" aria-invalid={!!fieldError('landmark')} class={[fieldError('landmark') && 'invalid']} bind:value={landmark} onblur={() => markTouched('landmark')} />
				{#if fieldError('landmark')}<small role="alert" class="loft-err">{fieldError('landmark')}</small>{/if}
			</label>

			<label class="loft-field">
				<span>Pincode *</span>
				<input type="text" name="pincode" inputmode="numeric" maxlength="6" placeholder="560060" aria-invalid={!!fieldError('pincode')} class={[fieldError('pincode') && 'invalid']} value={pincode} oninput={(e) => (pincode = normalizePincodeDigits(e.currentTarget.value))} onblur={() => markTouched('pincode')} required />
				{#if fieldError('pincode')}<small role="alert" class="loft-err">{fieldError('pincode')}</small>{/if}
			</label>
		</div>

		<div class={isDesktop ? 'contents' : 'grid grid-cols-2 gap-4'}>
			<label class="loft-field">
				<span>City *</span>
				<input type="text" name="city" aria-invalid={!!fieldError('city')} class={[fieldError('city') && 'invalid']} bind:value={city} onblur={() => markTouched('city')} required />
				{#if fieldError('city')}<small role="alert" class="loft-err">{fieldError('city')}</small>{/if}
			</label>

			<label class="loft-field">
				<span>State *</span>
				<input type="text" name="state" aria-invalid={!!fieldError('state')} class={[fieldError('state') && 'invalid']} bind:value={stateName} onblur={() => markTouched('state')} required />
				{#if fieldError('state')}<small role="alert" class="loft-err">{fieldError('state')}</small>{/if}
			</label>
		</div>

		<label class={isDesktop ? 'loft-check md:col-span-2' : 'loft-check'}>
			<input type="checkbox" name="whatsapp_opt_in" bind:checked={whatsappOptIn} />
			<span>Receive WhatsApp order &amp; video-link updates</span>
		</label>

		<div class={isDesktop ? 'pt-3 md:col-span-2' : 'pt-2'}>
			<button type="submit" disabled={saving} class={isDesktop ? 'loft-cta' : 'loft-cta w-full'}>
				{saving ? 'Saving...' : 'Save Changes'}
			</button>
		</div>
	</form>
{/snippet}

<div class="loft-account-root">
	{#if !currentUser}
		<!-- ================= LOGGED OUT DESKTOP (>= 900px) ================= -->
		<div class="loft-desktop hidden min-[900px]:grid">
			<aside class="loft-forest relative flex flex-col justify-between overflow-hidden p-8">
				<div class="geo geo-tl"></div>
				<div class="geo geo-br"></div>
				<div class="relative z-10">
					<p class="text-xs font-semibold tracking-[0.18em] text-[#9fe870] uppercase">Account</p>
					<h1 class="mt-3 text-3xl font-semibold text-white">The Order Loft</h1>
					<p class="mt-2 text-sm text-white/80">
						Manage your delivery address, track orders, and update your password.
					</p>
				</div>
				<div class="relative z-10 text-xs text-white/70">Treasure Of Memories</div>
			</aside>

			<main class="loft-sheet loft-desktop-sheet flex flex-col justify-center p-10">
				<h2 class="loft-heading text-2xl">Not Logged In</h2>
				<p class="mt-2 text-sm text-[#546350]">Sign in to view your profile and orders.</p>
				<div class="mt-6">
					<a href="/login?next=%2Faccount" class="loft-cta">Login →</a>
				</div>
			</main>
		</div>

		<!-- ================= LOGGED OUT MOBILE (< 900px) ================= -->
		<div class="loft-mobile flex min-[900px]:hidden">
			<div class="loft-forest loft-mobile-hero relative overflow-hidden px-5 text-center">
				<div class="geo geo-tl"></div>
				<div class="geo geo-br"></div>
				<p class="relative z-10 text-xs font-semibold tracking-[0.18em] text-[#9fe870] uppercase">Account</p>
				<h1 class="relative z-10 mt-2 text-2xl font-semibold text-white">Not Logged In</h1>
				<p class="relative z-10 mt-1 text-sm text-white/80">Sign in to view your profile and orders.</p>
			</div>
			<div class="loft-sheet loft-sheet-curve relative z-20 flex flex-1 flex-col gap-3 p-6">
				<a href="/login?next=%2Faccount" class="loft-cta w-full text-center">Login →</a>
			</div>
		</div>
	{:else}
		<!-- ================= DESKTOP TWO-COLUMN (>= 900px) ================= -->
		<div class="loft-desktop hidden min-[900px]:grid">
			<aside class="loft-forest relative flex flex-col justify-between gap-7 overflow-hidden p-7">
				<div class="geo geo-tl"></div>
				<div class="geo geo-ml"></div>
				<div class="geo geo-mid"></div>
				<div class="geo geo-br"></div>

				<div class="relative z-10 flex flex-col gap-7">
					<div class="flex flex-col items-center pt-1 text-center">
						<div class="relative">
							<div class="loft-avatar loft-avatar-lg">
								{#if currentUser.avatar_url}
									<img src={currentUser.avatar_url} alt={currentUser.full_name || 'Profile'} />
								{:else}
									{initials}
								{/if}
							</div>
							<button type="button" aria-label="Edit profile" onclick={() => (activeSection = 'profile')} class="loft-edit-badge">✎</button>
						</div>
						<p class="mt-4 text-xl font-semibold text-white">{currentUser.full_name || 'The Order Loft Member'}</p>
						<p class="mt-1 text-xs text-[#cfe8be]">{formattedPhone}</p>
					</div>

					<nav class="flex flex-col gap-1.5" aria-label="Account navigation">
						{#each [
							{ id: 'overview', label: 'Account Overview', count: '' },
							{ id: 'profile', label: 'My Profile', count: '' },
							{ id: 'orders', label: 'My Orders', count: String(orders.length) },
							{ id: 'refund', label: 'Refund', count: '' },
							{ id: 'security', label: 'Change Password', count: '' },
							{ id: 'language', label: 'Change Language', count: '' }
						] as item}
							<button
								type="button"
								onclick={() => (activeSection = item.id)}
								class={['loft-nav-item', activeSection === item.id && 'is-active']}
							>
								<span>{item.label}</span>
								{#if item.count}<span class="loft-nav-count">{item.count}</span>{/if}
							</button>
						{/each}
					</nav>
				</div>

				<!-- <div class="relative z-10 flex items-center justify-between gap-3 border-t border-white/15 pt-4 text-xs text-white/80">
					<span class="leading-relaxed break-words">{formattedAddress || currentUser.email}</span>
					<form method="POST" action="?/logout">
						<button type="button" class="mobile-logout-btn" onclick={handleLogout}>
							Logout
						</button>
					</form>
				</div> -->
			</aside>

			<main class="loft-sheet loft-desktop-sheet p-8 lg:p-11">
				{#if bannerMessage}
					<div role="alert" class={['loft-banner mb-6', form?.success ? 'ok' : 'err']}>{bannerMessage}</div>
				{/if}
				{#if data?.loadError}
					<div role="alert" class="loft-banner err mb-6">{data.loadError}</div>
				{/if}

				{#if activeSection === 'overview'}
					<h2 class="loft-heading">Account Overview</h2>
					{@render overviewRows(false)}
				{:else if activeSection === 'profile'}
					{@render subHeader('Edit Profile & Address')}
					{@render profileForm(true)}
				{:else if activeSection === 'orders'}
					{@render subHeader('My Orders')}
					{#if orders.length === 0}
						<p class="loft-empty">No orders linked to this account yet.</p>
					{:else}
						<div class="space-y-4">
							{#each orders as order (order.id)}
								{@render orderCard(order)}
							{/each}
						</div>
					{/if}
				{:else if activeSection === 'refund'}
					{@render subHeader('Refund Status')}
					<p class="loft-empty">No active refund requests.</p>
				{:else if activeSection === 'security'}
					{@render subHeader('Change Password')}
					{@render passwordForm(true)}
				{:else if activeSection === 'language'}
					{@render subHeader('Change Language')}
					{@render languageSelector(true)}
				{/if}
			</main>
		</div>

		<!-- ================= MOBILE FULL-BLEED (< 900px) ================= -->
		<div class="loft-mobile flex min-[900px]:hidden">
			<header class="loft-forest loft-mobile-hero relative overflow-hidden px-5">
				<div class="geo geo-tl"></div>
				<div class="geo geo-ml"></div>
				<div class="geo geo-mid"></div>
				<div class="geo geo-br"></div>

				<div class="relative z-10 flex flex-col items-center text-center">
					<div class="relative">
						<div class="loft-avatar loft-avatar-sm">
							{#if currentUser.avatar_url}
								<img src={currentUser.avatar_url} alt={currentUser.full_name || 'Profile'} />
							{:else}
								{initials}
							{/if}
						</div>
						<button type="button" aria-label="Edit profile" onclick={() => (activeSection = 'profile')} class="loft-edit-badge">✎</button>
					</div>
					<p class="mt-4 text-lg font-semibold text-white">{currentUser.full_name || 'The Order Loft Member'}</p>
					<p class="mt-1 text-xs text-[#cfe8be]">{formattedPhone}</p>
				</div>
			</header>

			<main class="loft-sheet loft-sheet-curve relative z-20 flex-1">
				{#if bannerMessage}
					<div role="alert" class={['loft-banner mb-5', form?.success ? 'ok' : 'err']}>{bannerMessage}</div>
				{/if}

				{#if activeSection === 'overview'}
					<div class="px-1 pt-0.5 pb-2.5">
						<h2 class="loft-heading">Account Overview</h2>
					</div>
					{@render overviewRows(true)}
				{:else if activeSection === 'profile'}
					{@render subHeader('Edit Profile & Address')}
					{@render profileForm(false)}
				{:else if activeSection === 'orders'}
					{@render subHeader('My Orders')}
					{#if orders.length === 0}
						<p class="loft-empty">No orders linked to this account yet.</p>
					{:else}
						<div class="space-y-4">
							{#each orders as order (order.id)}
								{@render orderCard(order)}
							{/each}
						</div>
					{/if}
				{:else if activeSection === 'refund'}
					{@render subHeader('Refund Status')}
					<p class="loft-empty">No active refund requests.</p>
				{:else if activeSection === 'security'}
					{@render subHeader('Change Password')}
					{@render passwordForm(false)}
				{:else if activeSection === 'language'}
					{@render subHeader('Change Language')}
					{@render languageSelector(false)}
				{/if}
			</main>
		</div>
	{/if}
</div>

<style>
	.loft-account-root,
	.loft-account-root *,
	.loft-account-root *::before,
	.loft-account-root *::after {
		box-sizing: border-box;
	}

	.loft-account-root {
		min-height: 100dvh;
		width: 100%;
		padding: 0;
		background: #16330a;
		color: #132210;
		-webkit-text-fill-color: initial;
		display: flex;
		justify-content: center;
		align-items: stretch;
		overflow-x: clip;
	}

	.loft-mobile {
		display: flex;
		flex-direction: column;
		width: 100%;
		max-width: 100vw;
		min-height: 100dvh;
		background: #fafaf7;
		overflow-x: clip;
	}

	.loft-mobile-hero {
		padding-top: calc(env(safe-area-inset-top, 0px) + 96px);
		padding-bottom: 74px;
	}

	.loft-desktop {
		display: none;
	}

	@media (min-width: 900px) {
		.loft-account-root {
			padding: 104px 28px 72px;
			background: linear-gradient(180deg, #eef3ea 0%, #f5f3ec 100%);
			align-items: flex-start;
		}

		.loft-mobile {
			display: none;
		}

		.loft-desktop {
			display: grid;
			grid-template-columns: 320px minmax(0, 1fr);
			width: 100%;
			max-width: 1100px;
			min-height: 640px;
			border-radius: 36px;
			overflow: hidden;
			box-shadow: 0 28px 70px rgba(19, 34, 16, 0.14);
		}
	}

	.loft-forest {
		background: radial-gradient(circle at 82% 16%, #2b5c19 0%, #16330a 62%, #102607 100%);
		color: #ffffff;
		-webkit-text-fill-color: #ffffff;
	}

	.loft-sheet {
		width: 100%;
		min-width: 0;
		background: #fafaf7;
		color: #132210;
		-webkit-text-fill-color: #132210;
	}

	.loft-sheet-curve {
		margin-top: -38px;
		padding: 38px 22px 112px;
		border-top-left-radius: 36px;
		border-top-right-radius: 36px;
		box-shadow: 0 -16px 36px rgba(19, 34, 16, 0.14);
	}

	.loft-desktop-sheet {
		background: #ffffff;
		border-top-left-radius: 36px;
		border-bottom-left-radius: 36px;
		box-shadow: -10px 0 30px rgba(19, 34, 16, 0.06);
	}

	.loft-subhead {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-bottom: 24px;
	}

	.loft-heading {
		margin: 0;
		font-size: 18px;
		font-weight: 600;
		letter-spacing: -0.02em;
		color: #132210;
		-webkit-text-fill-color: #132210;
	}

	.loft-back-arrow {
		width: 36px;
		height: 36px;
		flex: 0 0 36px;
		border-radius: 9999px;
		border: 1px solid #d7e2d3;
		background: #f4f7f2;
		color: #1f4d18;
		-webkit-text-fill-color: #1f4d18;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-size: 15px;
		font-weight: 700;
		cursor: pointer;
	}

	.loft-back-arrow:hover {
		background: #e7f7dc;
		border-color: #9fe870;
	}

	.loft-ghost-logout {
		border: 1px solid rgba(159, 232, 112, 0.35);
		background: rgba(159, 232, 112, 0.12);
		color: #ffffff;
		-webkit-text-fill-color: #ffffff;
		border-radius: 9999px;
		padding: 6px 14px;
		font-size: 11px;
		font-weight: 600;
		cursor: pointer;
		flex: 0 0 auto;
	}

	.loft-avatar {
		border-radius: 9999px;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #e7f7dc;
		color: #16330a;
		-webkit-text-fill-color: #16330a;
		font-weight: 700;
		box-shadow: 0 0 0 4px #9fe870;
		flex: 0 0 auto;
	}

	.loft-avatar-sm {
		width: 96px;
		height: 96px;
		font-size: 28px;
	}

	.loft-avatar-lg {
		width: 108px;
		height: 108px;
		font-size: 32px;
	}

	.loft-avatar img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.loft-edit-badge {
		position: absolute;
		right: 0;
		bottom: 0;
		width: 32px;
		height: 32px;
		flex: 0 0 32px;
		border-radius: 9999px;
		border: 2px solid #16330a;
		background: #9fe870;
		color: #132210;
		-webkit-text-fill-color: #132210;
		font-size: 13px;
		font-weight: 700;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
	}

	.loft-nav-item {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 12px 16px;
		border-radius: 18px;
		border: 0;
		background: transparent;
		color: #ffffff;
		-webkit-text-fill-color: #ffffff;
		font-size: 13.5px;
		font-weight: 500;
		text-align: left;
		cursor: pointer;
		outline: none;
	}

	.loft-nav-item:hover {
		background: rgba(255, 255, 255, 0.09);
	}

	.loft-nav-item.is-active {
		background: #9fe870;
		color: #132210;
		-webkit-text-fill-color: #132210;
		font-weight: 600;
	}

	.loft-nav-count {
		padding: 2px 9px;
		border-radius: 9999px;
		background: rgba(255, 255, 255, 0.16);
		color: inherit;
		-webkit-text-fill-color: inherit;
		font-size: 11px;
		font-weight: 700;
	}

	.loft-row {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 15px;
		padding: 14px 10px;
		border: 0;
		background: transparent;
		text-align: left;
		cursor: pointer;
		min-width: 0;
		border-radius: 18px;
	}

	.loft-row:hover {
		background: #f3f7f0;
	}

	.loft-badge {
		width: 44px;
		height: 44px;
		flex: 0 0 44px;
		border-radius: 15px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-size: 18px;
	}

	.loft-row-copy {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.loft-row-copy strong {
		font-size: 15px;
		font-weight: 500;
		color: #132210;
		-webkit-text-fill-color: #132210;
	}

	.loft-row-copy small {
		font-size: 12px;
		color: #63725f;
		-webkit-text-fill-color: #63725f;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.loft-chev {
		font-size: 20px;
		color: #7c8d77;
		-webkit-text-fill-color: #7c8d77;
		flex: 0 0 auto;
	}

	.loft-field {
		display: flex;
		flex-direction: column;
		gap: 7px;
		font-size: 12px;
		font-weight: 600;
		color: #263622;
		-webkit-text-fill-color: #263622;
		min-width: 0;
	}

	.loft-field input {
		width: 100%;
		padding: 13px 16px;
		border-radius: 18px;
		border: 1px solid #d7e2d3;
		background: #f6f8f4;
		color: #132210;
		-webkit-text-fill-color: #132210;
		font-size: 14px;
		opacity: 1;
	}

	.loft-field input:focus {
		outline: none;
		border-color: #1f4d18;
		background: #ffffff;
		box-shadow: 0 0 0 3px rgba(159, 232, 112, 0.28);
	}

	.loft-field input.invalid {
		border-color: #dc2626;
		background: #fef2f2;
	}

	.loft-check {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 12.5px;
		font-weight: 500;
		color: #3b4b38;
		-webkit-text-fill-color: #3b4b38;
		cursor: pointer;
	}

	.loft-check input {
		width: 16px;
		height: 16px;
		accent-color: #1f4d18;
		flex: 0 0 auto;
	}

	.loft-err {
		color: #b91c1c;
		-webkit-text-fill-color: #b91c1c;
		font-size: 11.5px;
		font-weight: 500;
	}

	.loft-hint {
		color: #63725f;
		-webkit-text-fill-color: #63725f;
		font-size: 11.5px;
		font-weight: 400;
	}

	.loft-cta {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border: 0;
		border-radius: 9999px;
		padding: 14px 30px;
		min-height: 48px;
		background: #1f4d18;
		color: #ffffff;
		-webkit-text-fill-color: #ffffff;
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
		white-space: nowrap;
		box-shadow: 0 10px 24px rgba(31, 77, 24, 0.22);
	}

	.loft-cta:hover {
		background: #16330a;
	}

	.loft-cta:disabled {
		opacity: 0.65;
		cursor: not-allowed;
	}

	.loft-banner {
		padding: 13px 16px;
		border-radius: 18px;
		font-size: 13px;
		font-weight: 600;
	}

	.loft-banner.ok {
		background: #e7f7dc;
		color: #16330a;
		-webkit-text-fill-color: #16330a;
	}

	.loft-banner.err {
		background: #fee2e2;
		color: #991b1b;
		-webkit-text-fill-color: #991b1b;
	}

	.loft-empty {
		padding: 18px 20px;
		border-radius: 22px;
		background: #f6f8f4;
		border: 1px solid #e2eadf;
		color: #546350;
		-webkit-text-fill-color: #546350;
		font-size: 13px;
	}

	.loft-security-card {
		max-width: 560px;
		padding: 22px;
		border-radius: 24px;
		border: 1px solid #e2eadf;
		background: #ffffff;
		box-shadow: 0 8px 24px rgba(19, 34, 16, 0.04);
	}

	.loft-security-meta {
		margin: 0 0 16px;
		font-size: 13px;
		color: #546350;
		-webkit-text-fill-color: #546350;
	}

	.loft-security-meta strong {
		color: #132210;
		-webkit-text-fill-color: #132210;
	}

	.loft-order-card {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 20px;
		border-radius: 26px;
		border: 1px solid #e2eadf;
		background: #ffffff;
		box-shadow: 0 8px 24px rgba(19, 34, 16, 0.04);
		min-width: 0;
	}

	.loft-order-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
	}

	.loft-order-title-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.loft-order-num {
		font-size: 15px;
		font-weight: 600;
		color: #132210;
		-webkit-text-fill-color: #132210;
	}

	.loft-date-chip {
		display: inline-flex;
		align-items: center;
		border-radius: 9999px;
		background: #f1f5ee;
		padding: 3px 10px;
		font-size: 11px;
		font-weight: 500;
		color: #4a5c45;
		-webkit-text-fill-color: #4a5c45;
	}

	.loft-order-sub {
		margin: 4px 0 0;
		font-size: 12px;
		color: #63725f;
		-webkit-text-fill-color: #63725f;
	}

	.loft-status {
		display: inline-flex;
		align-items: center;
		flex: 0 0 auto;
		border-radius: 9999px;
		border: 1px solid #cde8bc;
		background: #e7f7dc;
		padding: 4px 12px;
		font-size: 12px;
		font-weight: 600;
		text-transform: capitalize;
		color: #1f5c14;
		-webkit-text-fill-color: #1f5c14;
	}

	.loft-order-items {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding-top: 14px;
		border-top: 1px solid #e8eee4;
	}

	.loft-item-row {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
	}

	.loft-thumb {
		width: 48px;
		height: 48px;
		flex: 0 0 48px;
		border-radius: 16px;
		border: 1px solid #dfe8da;
		background: #f4f7f2;
		object-fit: cover;
		display: block;
	}

	.loft-thumb.fallback {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-size: 18px;
	}

	.loft-item-title {
		font-size: 13.5px;
		font-weight: 600;
		color: #132210;
		-webkit-text-fill-color: #132210;
	}

	.loft-item-meta {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 2px;
		font-size: 12px;
		color: #63725f;
		-webkit-text-fill-color: #63725f;
	}

	.loft-order-footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding-top: 4px;
	}

	.loft-pill-btn {
		display: inline-flex;
		align-items: center;
		border-radius: 9999px;
		border: 1px solid #d7e2d3;
		background: #f6f8f4;
		color: #1f4d18;
		-webkit-text-fill-color: #1f4d18;
		padding: 8px 16px;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
	}

	.loft-pill-btn:hover {
		background: #e7f7dc;
		border-color: #9fe870;
	}

	.loft-wa-pill {
		display: inline-flex;
		align-items: center;
		border-radius: 9999px;
		background: #f1f8ec;
		color: #1f5c14;
		-webkit-text-fill-color: #1f5c14;
		padding: 8px 16px;
		font-size: 12px;
		font-weight: 600;
		text-decoration: none;
	}

	.loft-wa-pill:hover {
		background: #e7f7dc;
	}

	.loft-order-drawer {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
		gap: 10px 16px;
		border-radius: 18px;
		background: #f6f8f4;
		padding: 14px 16px;
		font-size: 12px;
		color: #546350;
		-webkit-text-fill-color: #546350;
	}

	.loft-order-drawer strong {
		color: #132210;
		-webkit-text-fill-color: #132210;
	}

	.loft-drawer-span {
		grid-column: 1 / -1;
	}

	.loft-lang-btn {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px 18px;
		border-radius: 18px;
		border: 1px solid #d7e2d3;
		background: #ffffff;
		color: #132210;
		-webkit-text-fill-color: #132210;
		font-size: 13.5px;
		font-weight: 600;
		cursor: pointer;
	}

	.loft-lang-btn.is-active {
		border-color: #1f4d18;
		background: #e7f7dc;
		color: #16330a;
		-webkit-text-fill-color: #16330a;
	}

	.geo {
		position: absolute;
		pointer-events: none;
		background: #33691e;
	}

	.geo-tl { top: -32px; left: -32px; width: 112px; height: 112px; border-radius: 9999px; opacity: 0.7; }
	.geo-ml { top: 108px; left: -40px; width: 96px; height: 96px; border-radius: 9999px; opacity: 0.55; }
	.geo-mid { top: 32px; right: 64px; width: 56px; height: 56px; border-top-left-radius: 9999px; opacity: 0.65; }
	.geo-br { bottom: -24px; right: 16px; width: 104px; height: 104px; border-top-left-radius: 9999px; opacity: 0.65; }
</style>