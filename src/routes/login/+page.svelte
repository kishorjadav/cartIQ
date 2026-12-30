<script>
	import { page } from '$app/stores';
	import { goto, invalidateAll } from '$app/navigation';
	import AuthCard from '$lib/components/AuthCard.svelte';

	let identifier = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let touched = $state({ identifier: false, password: false });
	let serverError = $state('');
	let loading = $state(false);

	const explicitNext = $derived(
		$page.url.searchParams.get('next') || $page.url.searchParams.get('redirectTo') || ''
	);
	const resetSuccess = $derived($page.url.searchParams.get('reset') === '1');

	function isSafeRelativePath(path) {
		return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//');
	}

	function hasCartItems() {
		if (typeof window === 'undefined') return false;

		const keys = [
			'tol_cart',
			'order_loft_cart',
			'theorderloft_cart',
			'cart',
			'cart_items',
			'cartState',
			'shopping_cart'
		];

		const stores = [window.localStorage, window.sessionStorage];
		for (const storage of stores) {
			if (!storage) continue;
			for (const key of keys) {
				try {
					const raw = storage.getItem(key);
					if (!raw) continue;
					const parsed = JSON.parse(raw);
					if (Array.isArray(parsed) && parsed.length > 0) return true;
					if (Array.isArray(parsed?.items) && parsed.items.length > 0) return true;
					if (Number(parsed?.count ?? parsed?.totalQty ?? parsed?.total_items ?? 0) > 0) {
						return true;
					}
				} catch {
					// Ignore non-JSON or storage errors
				}
			}
		}

		// Fallback: check the rendered header Cart badge count if present
		const badgeMatch = document.body?.innerText?.match(/\bCart\s+(\d+)\b/i);
		if (badgeMatch && Number(badgeMatch[1]) > 0) return true;

		return false;
	}

	function resolveDestination() {
		if (hasCartItems()) {
			return '/cart';
		}
		if (isSafeRelativePath(explicitNext) && explicitNext !== '/account') {
			return explicitNext;
		}
		return '/home';
	}

	function validateIdentifier(val) {
		const v = val.trim();
		if (!v) return 'Email or phone number is required.';
		const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
		const digits = v.replace(/\D/g, '');
		const isPhone = digits.length >= 10 && digits.length <= 15;
		if (!isEmail && !isPhone) return 'Enter a valid email or 10-digit phone number.';
		return '';
	}

	function validatePassword(val) {
		if (!val) return 'Password is required.';
		if (val.length < 8) return 'Password must be at least 8 characters.';
		return '';
	}

	const errors = $derived({
		identifier: validateIdentifier(identifier),
		password: validatePassword(password)
	});

	async function handleSubmit(e) {
		e.preventDefault();
		touched = { identifier: true, password: true };
		serverError = '';
		if (errors.identifier || errors.password) return;

		loading = true;
		try {
			const res = await fetch('/login', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				credentials: 'include',
				body: JSON.stringify({ identifier: identifier.trim(), password })
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				serverError = data?.message || 'Invalid credentials.';
				return;
			}

			await invalidateAll();
			await goto(resolveDestination(), { replaceState: true, invalidateAll: true });
		} catch {
			serverError = 'Network error. Please retry.';
		} finally {
			loading = false;
		}
	}
</script>

<AuthCard
	eyebrow="The Order Loft"
	title="Welcome "
	accent="Back!"
	subtitle="Login to continue and order your custom pieces."
	variant="login"
	badgeText="Login"
>
	{#if resetSuccess}
		<div class="banner-ok">Password updated. Sign in with your new password.</div>
	{/if}

	<form novalidate onsubmit={handleSubmit} class="auth-form">
		<div class="section-label">Login</div>

		<div class="field-wrap">
			<div class="input-pill" class:input-error={touched.identifier && errors.identifier}>
				<span class="icon" aria-hidden="true">✉</span>
				<input
					type="text"
					autocomplete="username"
					placeholder="Email or Phone number"
					bind:value={identifier}
					onblur={() => (touched.identifier = true)}
				/>
			</div>
			{#if touched.identifier && errors.identifier}
				<p class="err-text">{errors.identifier}</p>
			{/if}
		</div>

		<div class="field-wrap">
			<div class="input-pill" class:input-error={touched.password && errors.password}>
				<span class="icon" aria-hidden="true">🔒</span>
				<input
					type={showPassword ? 'text' : 'password'}
					autocomplete="current-password"
					placeholder="Password"
					bind:value={password}
					onblur={() => (touched.password = true)}
				/>
				<button type="button" class="toggle-btn" onclick={() => (showPassword = !showPassword)}>
					{showPassword ? 'Hide' : 'Show'}
				</button>
			</div>
			<div class="meta-row">
				<span class="err-text">{touched.password ? errors.password : ''}</span>
				<a href="/forgot-password" class="forgot-link">Forgot Password ?</a>
			</div>
		</div>

		{#if serverError}
			<div class="banner-err">{serverError}</div>
		{/if}

		<button type="submit" class="cta-btn" disabled={loading}>
			<span>{loading ? 'Logging in...' : 'Login'}</span>
			<span aria-hidden="true">→</span>
		</button>
	</form>

	{#snippet footer()}
		Do you have an account ?
		<a
			href={isSafeRelativePath(explicitNext)
				? `/signup?next=${encodeURIComponent(explicitNext)}`
				: '/signup'}
			class="accent-link"
		>
			Register
		</a>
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