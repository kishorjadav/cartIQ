<script>
	import AuthCard from '$lib/components/AuthCard.svelte';

	let email = $state('');
	let touched = $state(false);
	let error = $state('');
	let sent = $state(false);
	let loading = $state(false);

	function validateEmail(val) {
		const v = val.trim();
		if (!v) return 'Email is required.';
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid email address.';
		return '';
	}

	async function handleSubmit(e) {
		e.preventDefault();
		touched = true;
		error = validateEmail(email);
		if (error) return;

		loading = true;
		try {
			const res = await fetch('/api/auth/forgot-password', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ email: email.trim().toLowerCase() })
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				error = data?.message || 'Could not send reset link.';
				return;
			}
			sent = true;
		} catch {
			error = 'Network error. Check your connection and retry.';
		} finally {
			loading = false;
		}
	}
</script>

<AuthCard
	eyebrow="Account Recovery"
	title="Forgot "
	accent="Password"
	subtitle="Enter your registered email and we will send a reset link."
	variant="login"
	badgeText="Recovery"
>
	{#if sent}
		<div class="banner-ok">
			If an account exists for <strong>{email.trim()}</strong>, a reset link has been sent. It expires in 30 minutes.
		</div>
	{:else}
		<form novalidate onsubmit={handleSubmit} class="auth-form">
			<div class="section-label">Recovery Email</div>

			<div class="field-wrap">
				<div class="input-pill" class:input-error={touched && error}>
					<span class="icon" aria-hidden="true">✉</span>
					<input
						type="email"
						autocomplete="email"
						placeholder="Email address"
						bind:value={email}
						onblur={() => {
							touched = true;
							error = validateEmail(email);
						}}
					/>
				</div>
				{#if touched && error}
					<p class="err-text">{error}</p>
				{/if}
			</div>

			<button type="submit" class="cta-btn" disabled={loading}>
				<span>{loading ? 'Sending...' : 'Send Reset Link'}</span>
				<span aria-hidden="true">→</span>
			</button>
		</form>
	{/if}

	{#snippet footer()}
		Remembered it?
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