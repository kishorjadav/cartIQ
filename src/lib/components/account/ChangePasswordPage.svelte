<script>
	import { enhance } from '$app/forms';

	let { email = '', form = null, embedded = false, onBack = () => {} } = $props();

	let currentPassword = $state('');
	let newPassword = $state('');
	let confirmPassword = $state('');
	let show = $state(false);
	let saving = $state(false);
	let touched = $state({});

	$effect(() => {
		if (form?.passwordSuccess) {
			currentPassword = '';
			newPassword = '';
			confirmPassword = '';
			touched = {};
		}
	});

	const errors = $derived.by(() => {
		const e = {};
		if (!currentPassword.trim()) e.current_password = 'Enter current password.';
		if (!newPassword || newPassword.length < 8) e.new_password = 'Use at least 8 characters.';
		else if (newPassword === currentPassword) e.new_password = 'Must differ from current password.';
		if (confirmPassword !== newPassword) e.confirm_password = 'Passwords do not match.';
		return e;
	});

	function errMsg(name) {
		if (form?.passwordSuccess) return '';
		if (form?.passwordFieldErrors?.[name]) return form.passwordFieldErrors[name];
		return touched[name] ? errors[name] || '' : '';
	}

	function onSubmit(event) {
		touched = { current_password: true, new_password: true, confirm_password: true };
		if (Object.keys(errors).length > 0) event.preventDefault();
	}
</script>

<section
	class={embedded
		? 'max-w-xl rounded-2xl border border-[#ebe5db] bg-[#fcfbf8] p-6'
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
		<h2 class="text-sm font-semibold text-[#2b2720]">Change Password</h2>
		<span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#faf7f2] text-sm text-[#5a4d24]">⛨</span>
	</header>

	<p class="mt-4 text-xs text-[#6f675b]">Signed in as <span class="font-semibold text-[#2b2720]">{email}</span></p>

	{#if form?.passwordMessage}
		<div class={form?.passwordSuccess ? 'mt-3 rounded-xl bg-[#ecfdf5] px-3.5 py-2.5 text-xs font-medium text-[#065f46]' : 'mt-3 rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]'}>
			{form.passwordMessage}
		</div>
	{/if}

	<form
		method="POST"
		action="?/changePassword"
		novalidate
		onsubmit={onSubmit}
		use:enhance={() => {
			saving = true;
			return async ({ update }) => {
				saving = false;
				await update({ reset: false });
			};
		}}
		class="mt-4 space-y-3"
	>
		<label class="block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24]">
			<span class="text-[11.5px] font-medium text-[#6f675b]">Current Password</span>
			<input
				type={show ? 'text' : 'password'}
				name="current_password"
				bind:value={currentPassword}
				onblur={() => (touched = { ...touched, current_password: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#2b2720] outline-none"
			/>
			{#if errMsg('current_password')}<small class="mt-1 block text-xs text-[#b91c1c]">{errMsg('current_password')}</small>{/if}
		</label>

		<label class="block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24]">
			<span class="text-[11.5px] font-medium text-[#6f675b]">New Password</span>
			<input
				type={show ? 'text' : 'password'}
				name="new_password"
				bind:value={newPassword}
				onblur={() => (touched = { ...touched, new_password: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#2b2720] outline-none"
			/>
			{#if errMsg('new_password')}<small class="mt-1 block text-xs text-[#b91c1c]">{errMsg('new_password')}</small>{/if}
		</label>

		<label class="block rounded-2xl border border-[#ebe5db] bg-white px-4 py-2.5 focus-within:border-[#5a4d24]">
			<span class="text-[11.5px] font-medium text-[#6f675b]">Confirm New Password</span>
			<input
				type={show ? 'text' : 'password'}
				name="confirm_password"
				bind:value={confirmPassword}
				onblur={() => (touched = { ...touched, confirm_password: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#2b2720] outline-none"
			/>
			{#if errMsg('confirm_password')}<small class="mt-1 block text-xs text-[#b91c1c]">{errMsg('confirm_password')}</small>{/if}
		</label>

		<label class="flex cursor-pointer items-center justify-between rounded-2xl border border-[#ebe5db] bg-white px-4 py-3 text-sm text-[#2b2720]">
			<span>Show passwords</span>
			<input type="checkbox" bind:checked={show} class="h-4 w-4 accent-[#5a4d24]" />
		</label>

		<div class="pt-1">
			<button
				type="submit"
				disabled={saving}
				class={embedded
					? 'rounded-full bg-[#5a4d24] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#473c1b] disabled:opacity-60'
					: 'w-full rounded-full bg-[#5a4d24] py-3 text-sm font-semibold text-white transition hover:bg-[#473c1b] disabled:opacity-60'}
			>
				{saving ? 'Updating...' : 'Update Password'}
			</button>
		</div>
	</form>
</section>