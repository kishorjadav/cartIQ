<script>
	import { page } from '$app/stores';

	const token = $derived($page.url.searchParams.get('token') || '');

	let password = $state('');
	let confirmPassword = $state('');
	let showPassword = $state(false);
	let submitting = $state(false);
	let error = $state('');
	let done = $state(false);

	async function handleSubmit(e) {
		e.preventDefault();
		error = '';

		if (!token) {
			error = 'Missing reset token. Request a new link from Forgot Password.';
			return;
		}
		if (password !== confirmPassword) {
			error = 'Passwords do not match.';
			return;
		}

		submitting = true;
		try {
			const res = await fetch('/api/auth/reset-password', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ token, password })
			});
			const payload = await res.json().catch(() => ({}));
			if (!res.ok) {
				error = payload?.message || 'Could not reset password.';
				return;
			}
			done = true;
		} catch {
			error = 'Network error while resetting password.';
		} finally {
			submitting = false;
		}
	}
</script>

<section class="flex min-h-screen items-center justify-center bg-[#faf7f4] px-4 py-10 text-[#1c1e1b]">
	<div class="w-full max-w-md rounded-3xl border border-[#1c1e1b]/10 bg-white p-7 shadow-sm">
		<p class="text-[11px] font-bold tracking-[0.16em] text-[#c92d14] uppercase">Account Recovery</p>
		<h1 class="mt-1 font-serif text-3xl font-bold">
			Reset <span class="text-[#c92d14]">Password</span>
		</h1>

		{#if done}
			<div class="mt-5 rounded-2xl border border-[#abefc6] bg-[#ecfdf3] p-4 text-sm font-medium text-[#067647]">
				Your password has been updated and older sessions were revoked.
			</div>
			<a
				href="/login"
				class="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#c92d14] text-sm font-semibold text-white hover:bg-[#b22610]"
			>
				Go to Login →
			</a>
		{:else}
			<form class="mt-5 space-y-4" onsubmit={handleSubmit}>
				{#if error}
					<div class="rounded-xl border border-[#fecdca] bg-[#fef3f2] px-3.5 py-2.5 text-xs font-semibold text-[#b42318]">
						{error}
					</div>
				{/if}

				<label class="block space-y-1.5 text-xs font-semibold text-[#363834]">
					<span>New Password</span>
					<div class="relative flex items-center">
						<input
							type={showPassword ? 'text' : 'password'}
							required
							minlength="8"
							bind:value={password}
							placeholder="8+ chars, letter & number"
							class="h-11 w-full rounded-xl border border-[#1c1e1b]/15 bg-white pr-16 pl-3.5 text-sm outline-none focus:border-[#c92d14]"
						/>
						<button
							type="button"
							onclick={() => (showPassword = !showPassword)}
							class="absolute right-2.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#676a64] hover:bg-[#f3efe9]"
						>
							{showPassword ? 'Hide' : 'Show'}
						</button>
					</div>
				</label>

				<label class="block space-y-1.5 text-xs font-semibold text-[#363834]">
					<span>Confirm Password</span>
					<input
						type={showPassword ? 'text' : 'password'}
						required
						minlength="8"
						bind:value={confirmPassword}
						placeholder="Re-enter new password"
						class="h-11 w-full rounded-xl border border-[#1c1e1b]/15 bg-white px-3.5 text-sm outline-none focus:border-[#c92d14]"
					/>
				</label>

				<button
					type="submit"
					disabled={submitting}
					class="h-11 w-full rounded-full bg-[#c92d14] text-sm font-semibold text-white transition hover:bg-[#b22610] disabled:opacity-60"
				>
					{submitting ? 'Updating…' : 'Update Password →'}
				</button>
			</form>
		{/if}
	</div>
</section>