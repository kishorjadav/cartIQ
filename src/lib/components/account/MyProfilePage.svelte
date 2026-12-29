<script>
	import { enhance } from '$app/forms';

	let { user = null, form = null, embedded = false, onBack = () => {} } = $props();

	const BLOCKED_WORDS = ['test', 'asdf', 'qwerty', 'dummy', 'fake', 'none', 'na', 'n/a'];

	let fullName = $state(user?.full_name || '');
	let phone = $state(user?.phone || '');
	let address = $state(user?.address || '');
	let landmark = $state(user?.landmark || '');
	let city = $state(user?.city || 'Bengaluru');
	let stateName = $state(user?.state || 'Karnataka');
	let pincode = $state(user?.pincode || '');
	let whatsappOptIn = $state(user?.whatsapp_opt_in ?? true);

	let saving = $state(false);
	let touched = $state({});
	let hydratedKey = $state('');

	$effect(() => {
		if (!user) return;
		const key = JSON.stringify([
			user.id,
			user.full_name,
			user.phone,
			user.address,
			user.landmark,
			user.city,
			user.state,
			user.pincode,
			user.whatsapp_opt_in,
			form?.success ? 'ok' : ''
		]);
		if (key !== hydratedKey) {
			hydratedKey = key;
			fullName = user.full_name ?? '';
			phone = user.phone ?? '';
			address = user.address ?? '';
			landmark = user.landmark ?? '';
			city = user.city ?? 'Bengaluru';
			stateName = user.state ?? 'Karnataka';
			pincode = user.pincode ?? '';
			whatsappOptIn = user.whatsapp_opt_in ?? true;
			if (form?.success) touched = {};
		}
	});

	const normPhone = (v) => String(v ?? '').replace(/\D/g, '').slice(0, 10);
	const normPin = (v) => String(v ?? '').replace(/\D/g, '').slice(0, 6);

	const errors = $derived.by(() => {
		const e = {};
		const fn = fullName.trim().replace(/\s+/g, ' ');
		const ph = normPhone(phone);
		const addr = address.trim().replace(/\s+/g, ' ');
		const lm = landmark.trim().replace(/\s+/g, ' ');
		const c = city.trim().replace(/\s+/g, ' ');
		const st = stateName.trim().replace(/\s+/g, ' ');
		const pin = normPin(pincode);

		if (!fn || fn.length < 2 || BLOCKED_WORDS.includes(fn.toLowerCase())) e.full_name = 'Enter your full name.';
		if (!/^[6-9]\d{9}$/.test(ph)) e.phone = 'Enter a valid 10-digit mobile number.';
		if (!addr || addr.length < 8) e.address = 'Enter house, street, and area (min 8 chars).';
		if (lm && lm.length < 3) e.landmark = 'Landmark must be at least 3 chars.';
		if (!/^[1-9]\d{5}$/.test(pin)) e.pincode = 'Enter a valid 6-digit pincode.';
		if (!c || c.length < 2) e.city = 'City is required.';
		if (!st || st.length < 2) e.state = 'State is required.';
		return e;
	});

	function errMsg(name) {
		if (form?.success) return '';
		if (form?.fieldErrors?.[name]) return form.fieldErrors[name];
		return touched[name] ? errors[name] || '' : '';
	}

	function onSubmit(event) {
		touched = { full_name: true, phone: true, address: true, landmark: true, pincode: true, city: true, state: true };
		if (Object.keys(errors).length > 0) event.preventDefault();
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
		<h2 class="text-sm font-semibold text-[#2b2720]">My Profile</h2>
		<span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#faf7f2] text-sm text-[#5a4d24]">★</span>
	</header>

	{#if form?.message && !form?.passwordMessage}
		<div class={form?.success ? 'mt-4 rounded-xl bg-[#ecfdf5] px-3.5 py-2.5 text-xs font-medium text-[#065f46]' : 'mt-4 rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]'}>
			{form.message}
		</div>
	{/if}

	<form
		method="POST"
		action="?/updateProfile"
		novalidate
		onsubmit={onSubmit}
		use:enhance={() => {
			saving = true;
			return async ({ update }) => {
				saving = false;
				await update({ reset: false });
			};
		}}
		class={embedded ? 'mt-5 grid grid-cols-1 gap-4 md:grid-cols-2' : 'mt-5 space-y-3'}
	>
		<label class="block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24]">
			<span class="text-[11.5px] font-medium text-[#6f675b]">Full Name</span>
			<input
				type="text"
				name="full_name"
				bind:value={fullName}
				onblur={() => (touched = { ...touched, full_name: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#2b2720] outline-none"
			/>
			{#if errMsg('full_name')}<small class="mt-1 block text-xs text-[#b91c1c]">{errMsg('full_name')}</small>{/if}
		</label>

		<label class="block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24]">
			<span class="text-[11.5px] font-medium text-[#6f675b]">Phone Number</span>
			<input
				type="tel"
				name="phone"
				inputmode="numeric"
				maxlength="10"
				value={phone}
				oninput={(e) => (phone = normPhone(e.currentTarget.value))}
				onblur={() => (touched = { ...touched, phone: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#2b2720] outline-none"
			/>
			{#if errMsg('phone')}<small class="mt-1 block text-xs text-[#b91c1c]">{errMsg('phone')}</small>{/if}
		</label>

		<label class={embedded ? 'block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24] md:col-span-2' : 'block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24]'}>
			<span class="text-[11.5px] font-medium text-[#6f675b]">Delivery Address</span>
			<input
				type="text"
				name="address"
				placeholder="10#, street, area name"
				bind:value={address}
				onblur={() => (touched = { ...touched, address: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#2b2720] placeholder-[#9c9284] outline-none"
			/>
			{#if errMsg('address')}<small class="mt-1 block text-xs text-[#b91c1c]">{errMsg('address')}</small>{/if}
		</label>

		<label class="block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24]">
			<span class="text-[11.5px] font-medium text-[#6f675b]">Landmark</span>
			<input
				type="text"
				name="landmark"
				bind:value={landmark}
				onblur={() => (touched = { ...touched, landmark: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#2b2720] outline-none"
			/>
			{#if errMsg('landmark')}<small class="mt-1 block text-xs text-[#b91c1c]">{errMsg('landmark')}</small>{/if}
		</label>

		<label class="block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24]">
			<span class="text-[11.5px] font-medium text-[#6f675b]">Pincode</span>
			<input
				type="text"
				name="pincode"
				inputmode="numeric"
				maxlength="6"
				value={pincode}
				oninput={(e) => (pincode = normPin(e.currentTarget.value))}
				onblur={() => (touched = { ...touched, pincode: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#2b2720] outline-none"
			/>
			{#if errMsg('pincode')}<small class="mt-1 block text-xs text-[#b91c1c]">{errMsg('pincode')}</small>{/if}
		</label>

		<label class="block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24]">
			<span class="text-[11.5px] font-medium text-[#6f675b]">City</span>
			<input
				type="text"
				name="city"
				bind:value={city}
				onblur={() => (touched = { ...touched, city: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#2b2720] outline-none"
			/>
			{#if errMsg('city')}<small class="mt-1 block text-xs text-[#b91c1c]">{errMsg('city')}</small>{/if}
		</label>

		<label class="block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24]">
			<span class="text-[11.5px] font-medium text-[#6f675b]">State</span>
			<input
				type="text"
				name="state"
				bind:value={stateName}
				onblur={() => (touched = { ...touched, state: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#2b2720] outline-none"
			/>
			{#if errMsg('state')}<small class="mt-1 block text-xs text-[#b91c1c]">{errMsg('state')}</small>{/if}
		</label>

		<label class={embedded ? 'flex cursor-pointer items-center justify-between rounded-2xl border border-[#ebe5db] bg-white px-4 py-3 text-sm text-[#2b2720] md:col-span-2' : 'flex cursor-pointer items-center justify-between rounded-2xl border border-[#ebe5db] bg-white px-4 py-3 text-sm text-[#2b2720]'}>
			<span>WhatsApp order &amp; video updates</span>
			<input type="checkbox" name="whatsapp_opt_in" bind:checked={whatsappOptIn} class="h-4 w-4 accent-[#5a4d24]" />
		</label>

		<div class={embedded ? 'pt-1 md:col-span-2' : 'pt-1'}>
			<button
				type="submit"
				disabled={saving}
				class={embedded
					? 'rounded-full bg-[#5a4d24] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#473c1b] disabled:opacity-60'
					: 'w-full rounded-full bg-[#5a4d24] py-3 text-sm font-semibold text-white transition hover:bg-[#473c1b] disabled:opacity-60'}
			>
				{saving ? 'Saving...' : 'Save Changes'}
			</button>
		</div>
	</form>
</section>