<script>
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import AuthCard from '$lib/components/AuthCard.svelte';

	let password = $state('');
	let confirmPassword = $state('');
	let showPassword = $state(false);
	let touched = $state({ password: false, confirm: false });
	let serverError = $state('');
	let loading = $state(false);

	const token = $derived($page.url.searchParams.get('token') || '');

	function validatePassword(val) {
		if (!val) return 'New password is required.';
		if (val.length < 8) return 'Use at least 8 characters.';
		if (!/[A-Za-z]/.test(val) || !/\d/.test(val)) return 'Include both letters and a number.';
		return '';
	}

	function validateConfirm(val) {
		if (!val) return 'Confirm your password.';
		if (val !== password) return 'Passwords do not match.';
		return '';
	}

	const errors = $derived({
		password: validatePassword(password),
		confirm: validateConfirm(confirmPassword)
	});

	async function handleSubmit(e) {
		e.preventDefault();
		touched = { password: true, confirm: true };
		serverError = '';

		if (!token) {
			serverError = 'Missing or invalid reset token.';
			return;
		}
		if (errors.password || errors.confirm) return;

		loading = true;
		try {
			const res = await fetch('/api/auth/reset-password', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ token, password })
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				serverError = data?.message || 'Reset link is invalid or expired.';
				return;
			}
			await goto('/login?reset=1');
		} catch {
			serverError = 'Network error. Check your connection and retry.';
		} finally {
			loading = false;
		}
	}
</script>

<AuthCard
	eyebrow="Account Recovery"
	title="Reset "
	accent="Password"
	subtitle="Choose a new password for your account."
	variant="signup"
	badgeText="New Pass"
>
	{#if !token}
		<div class="banner-err">
			Reset token is missing. Request a new link from
			<a href="/forgot-password" class="accent-link">Forgot Password</a>.
		</div>
	{:else}
		<form novalidate onsubmit={handleSubmit} class="auth-form">
			<div class="section-label">Set New Password</div>

			<div class="field-wrap">
				<div class="input-pill" class:input-error={touched.password && errors.password}>
					<span class="icon" aria-hidden="true">🔒</span>
					<input
						type={showPassword ? 'text' : 'password'}
						autocomplete="new-password"
						placeholder="New Password"
						bind:value={password}
						onblur={() => (touched.password = true)}
					/>
					<button type="button" class="toggle-btn" onclick={() => (showPassword = !showPassword)}>
						{showPassword ? 'Hide' : 'Show'}
					</button>
				</div>
				{#if touched.password && errors.password}
					<p class="err-text">{errors.password}</p>
				{/if}
			</div>

			<div class="field-wrap">
				<div class="input-pill" class:input-error={touched.confirm && errors.confirm}>
					<span class="icon" aria-hidden="true">🔒</span>
					<input
						type={showPassword ? 'text' : 'password'}
						autocomplete="new-password"
						placeholder="Confirm New Password"
						bind:value={confirmPassword}
						onblur={() => (touched.confirm = true)}
					/>
				</div>
				{#if touched.confirm && errors.confirm}
					<p class="err-text">{errors.confirm}</p>
				{/if}
			</div>

			{#if serverError}
				<div class="banner-err">{serverError}</div>
			{/if}

			<button type="submit" class="cta-btn" disabled={loading}>
				<span>{loading ? 'Updating...' : 'Update Password'}</span>
				<span aria-hidden="true">→</span>
			</button>
		</form>
	{/if}

	{#snippet footer()}
		<a href="/login" class="accent-link">Back to Login</a>
	{/snippet}
</AuthCard>

<style>
	.auth-form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}

	.section-label {
		font-size: 14px;
		font-weight: 700;
		color: #1E251A;
	}

	.field-wrap {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.input-pill {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 14px;
		border-radius: 16px;
		background: #FAF5EE;
		border: 1px solid rgba(30, 37, 26, 0.1);
		box-shadow: 0 4px 12px rgba(30, 37, 26, 0.03);
	}

	.input-pill:focus-within {
		background: #FFFFFF;
		border-color: #2E3B29;
		box-shadow: 0 0 0 3px rgba(46, 59, 41, 0.12);
	}

	.input-error {
		border-color: #991b1b !important;
		background: rgba(214, 175, 145, 0.25) !important;
	}

	.input-pill input {
		flex: 1;
		min-width: 0;
		border: 0;
		background: transparent;
		font-size: 13.5px;
		color: #1E251A;
		outline: none;
	}

	.icon {
		font-size: 13px;
		color: #4E5C46;
		opacity: 0.7;
	}

	.toggle-btn {
		border: 0;
		background: transparent;
		font-size: 11px;
		font-weight: 700;
		color: rgba(78, 92, 70, 0.85);
		cursor: pointer;
	}

	.err-text {
		margin: 0;
		padding-left: 4px;
		font-size: 11px;
		font-weight: 600;
		color: #991b1b;
	}

	.banner-err {
		padding: 10px 12px;
		border-radius: 14px;
		background: rgba(214, 175, 145, 0.25);
		border: 1px solid #D6AF91;
		color: #991b1b;
		font-size: 12px;
		font-weight: 600;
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
		background: linear-gradient(90deg, #2E3B29 0%, #4E5C46 100%);
		color: #FAF5EE;
		font-size: 14px;
		font-weight: 700;
		cursor: pointer;
		box-shadow: 0 12px 24px -8px rgba(46, 59, 41, 0.55);
	}

	.cta-btn:disabled {
		opacity: 0.65;
	}

	.accent-link {
		color: #2E3B29;
		font-weight: 700;
		text-decoration: none;
	}

	.accent-link:hover {
		color: #4E5C46;
		text-decoration: underline;
	}
</style>