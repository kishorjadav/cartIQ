<script>
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import AuthCard from '$lib/components/AuthCard.svelte';

	let fullName = $state('');
	let phone = $state('');
	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let touched = $state({ fullName: false, phone: false, email: false, password: false });
	let serverError = $state('');
	let loading = $state(false);

	const nextPath = $derived($page.url.searchParams.get('next') || '/checkout');

	function validateName(val) {
		const v = val.trim();
		if (!v) return 'Full name is required.';
		if (v.length < 2) return 'Enter at least 2 characters.';
		return '';
	}

	function validatePhone(val) {
		const digits = val.replace(/\D/g, '');
		if (!digits) return 'Phone number is required.';
		if (digits.length < 10 || digits.length > 15) return 'Enter a valid 10-digit phone number.';
		return '';
	}

	function validateEmail(val) {
		const v = val.trim();
		if (!v) return 'Email is required.';
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid email address.';
		return '';
	}

	function validatePassword(val) {
		if (!val) return 'Password is required.';
		if (val.length < 8) return 'Use at least 8 characters.';
		if (!/[A-Za-z]/.test(val) || !/\d/.test(val)) return 'Include both letters and a number.';
		return '';
	}

	const errors = $derived({
		fullName: validateName(fullName),
		phone: validatePhone(phone),
		email: validateEmail(email),
		password: validatePassword(password)
	});

	async function handleSubmit(e) {
		e.preventDefault();
		touched = { fullName: true, phone: true, email: true, password: true };
		serverError = '';

		if (errors.fullName || errors.phone || errors.email || errors.password) return;

		loading = true;
		try {
			const res = await fetch('/api/auth/signup', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					fullName: fullName.trim(),
					phone: phone.trim(),
					email: email.trim().toLowerCase(),
					password
				})
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				serverError = data?.message || 'Could not create account.';
				return;
			}
			const safeNext =
				nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/checkout';
			await goto(safeNext);
		} catch {
			serverError = 'Network error. Check your connection and retry.';
		} finally {
			loading = false;
		}
	}
</script>

<AuthCard
	eyebrow="The Order Loft"
	title="Create Your "
	accent="Account"
	subtitle="Create your account to get started."
	variant="signup"
	badgeText="Sign Up Today!"
>
	<form novalidate onsubmit={handleSubmit} class="auth-form">
		<div class="section-label">Sign Up Details</div>

		<div class="field-wrap">
			<div class="input-pill" class:input-error={touched.fullName && errors.fullName}>
				<span class="icon" aria-hidden="true">👤</span>
				<input
					type="text"
					autocomplete="name"
					placeholder="Full Name"
					bind:value={fullName}
					onblur={() => (touched.fullName = true)}
				/>
			</div>
			{#if touched.fullName && errors.fullName}
				<p class="err-text">{errors.fullName}</p>
			{/if}
		</div>

		<div class="field-wrap">
			<div class="input-pill" class:input-error={touched.phone && errors.phone}>
				<span class="icon" aria-hidden="true">📞</span>
				<input
					type="tel"
					autocomplete="tel"
					placeholder="Phone Number"
					bind:value={phone}
					onblur={() => (touched.phone = true)}
				/>
			</div>
			{#if touched.phone && errors.phone}
				<p class="err-text">{errors.phone}</p>
			{/if}
		</div>

		<div class="field-wrap">
			<div class="input-pill" class:input-error={touched.email && errors.email}>
				<span class="icon" aria-hidden="true">✉</span>
				<input
					type="email"
					autocomplete="email"
					placeholder="Email"
					bind:value={email}
					onblur={() => (touched.email = true)}
				/>
			</div>
			{#if touched.email && errors.email}
				<p class="err-text">{errors.email}</p>
			{/if}
		</div>

		<div class="field-wrap">
			<div class="input-pill" class:input-error={touched.password && errors.password}>
				<span class="icon" aria-hidden="true">🔒</span>
				<input
					type={showPassword ? 'text' : 'password'}
					autocomplete="new-password"
					placeholder="Password"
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

		{#if serverError}
			<div class="banner-err">{serverError}</div>
		{/if}

		<button type="submit" class="cta-btn" disabled={loading}>
			<span>{loading ? 'Creating Account...' : 'Create Account'}</span>
			<span aria-hidden="true">→</span>
		</button>
	</form>

	{#snippet footer()}
		Already a user?
		<a href={`/login?next=${encodeURIComponent(nextPath)}`} class="accent-link">Login</a>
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