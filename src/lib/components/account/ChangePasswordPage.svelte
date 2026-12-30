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
		? 'max-w-xl rounded-2xl border border-[#1E251A]/[0.07] bg-[#FAF5EE] p-6 shadow-[0_6px_20px_-14px_rgba(30,37,26,0.1)]'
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
		<h2 class="text-[15px] font-semibold tracking-[-0.015em] text-[#1E251A]">Change Password</h2>
		<span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#E9E3D6]/80 text-sm text-[#2E3B29]">⛨</span>
	</header>

	<p class="mt-4 text-xs text-[#4E5C46]">
		Signed in as <span class="font-semibold text-[#1E251A]">{email}</span>
	</p>

	{#if form?.passwordMessage}
		<div
			class={form?.passwordSuccess
				? 'mt-3 rounded-xl border border-[#2E3B29]/20 bg-[#E9E3D6]/80 px-3.5 py-2.5 text-xs font-medium text-[#2E3B29]'
				: 'mt-3 rounded-xl border border-[#D6AF91] bg-[#D6AF91]/25 px-3.5 py-2.5 text-xs font-medium text-[#991b1b]'}
		>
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
		<label class="block rounded-2xl border border-[#1E251A]/[0.09] bg-[#FFFFFF] px-4 py-2.5 shadow-[0_1px_4px_rgba(30,37,26,0.03)] transition focus-within:border-[#2E3B29] focus-within:ring-2 focus-within:ring-[#2E3B29]/15">
			<span class="text-xs font-medium text-[#4E5C46]">Current Password</span>
			<input
				type={show ? 'text' : 'password'}
				name="current_password"
				bind:value={currentPassword}
				onblur={() => (touched = { ...touched, current_password: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#1E251A] outline-none"
			/>
			{#if errMsg('current_password')}<small class="mt-1 block text-xs text-[#991b1b]">{errMsg('current_password')}</small>{/if}
		</label>

		<label class="block rounded-2xl border border-[#1E251A]/[0.09] bg-[#FFFFFF] px-4 py-2.5 shadow-[0_1px_4px_rgba(30,37,26,0.03)] transition focus-within:border-[#2E3B29] focus-within:ring-2 focus-within:ring-[#2E3B29]/15">
			<span class="text-xs font-medium text-[#4E5C46]">New Password</span>
			<input
				type={show ? 'text' : 'password'}
				name="new_password"
				bind:value={newPassword}
				onblur={() => (touched = { ...touched, new_password: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#1E251A] outline-none"
			/>
			{#if errMsg('new_password')}<small class="mt-1 block text-xs text-[#991b1b]">{errMsg('new_password')}</small>{/if}
		</label>

		<label class="block rounded-2xl border border-[#1E251A]/[0.09] bg-[#FFFFFF] px-4 py-2.5 shadow-[0_1px_4px_rgba(30,37,26,0.03)] transition focus-within:border-[#2E3B29] focus-within:ring-2 focus-within:ring-[#2E3B29]/15">
			<span class="text-xs font-medium text-[#4E5C46]">Confirm New Password</span>
			<input
				type={show ? 'text' : 'password'}
				name="confirm_password"
				bind:value={confirmPassword}
				onblur={() => (touched = { ...touched, confirm_password: true })}
				class="mt-0.5 w-full bg-transparent text-sm text-[#1E251A] outline-none"
			/>
			{#if errMsg('confirm_password')}<small class="mt-1 block text-xs text-[#991b1b]">{errMsg('confirm_password')}</small>{/if}
		</label>

		<label class="flex cursor-pointer items-center justify-between rounded-2xl border border-[#1E251A]/[0.09] bg-[#FFFFFF] px-4 py-3 text-sm text-[#1E251A]">
			<span>Show passwords</span>
			<input type="checkbox" bind:checked={show} class="h-4 w-4 accent-[#2E3B29]" />
		</label>

		<div class="pt-1">
			<button
				type="submit"
				disabled={saving}
				class={embedded
					? 'cursor-pointer rounded-full bg-[#2E3B29] px-7 py-3 text-sm font-semibold text-[#FAF5EE] shadow-[0_10px_24px_-10px_rgba(46,59,41,0.45)] transition hover:bg-[#4E5C46] disabled:cursor-not-allowed disabled:opacity-60'
					: 'w-full cursor-pointer rounded-full bg-[#2E3B29] py-3 text-sm font-semibold text-[#FAF5EE] shadow-[0_10px_24px_-10px_rgba(46,59,41,0.45)] transition hover:bg-[#4E5C46] disabled:cursor-not-allowed disabled:opacity-60'}
			>
				{saving ? 'Updating...' : 'Update Password'}
			</button>
		</div>
	</form>
</section>