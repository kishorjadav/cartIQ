<script>
	import { applyAction, enhance } from '$app/forms';

	let { form } = $props();

	let email = $state(form?.email ?? '');
	let password = $state('');
	let showPassword = $state(false);
	let submitting = $state(false);
	let errorMessage = $state(form?.error ?? '');

	$effect(() => {
		if (form?.error) {
			errorMessage = form.error;
		}
	});
</script>

<svelte:head>
	<title>Admin Login</title>
</svelte:head>

<section
	class="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12 select-none"
	style="background: radial-gradient(circle at 22% 18%, #F4D5B8 0%, transparent 48%), radial-gradient(circle at 82% 84%, #DCE6D8 0%, transparent 50%), #F5F2EC;"
>
	<div
		class="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
		aria-hidden="true"
	>
		<span
			class="font-serif text-[20vw] font-semibold tracking-[0.14em] uppercase text-[#2c1f17] opacity-[0.035]"
		>
			ADMIN
		</span>
	</div>

	<div
		class="relative z-10 w-full max-w-md rounded-[28px] border border-[#2c1f17]/10 bg-[#FAF8F4]/90 p-7 shadow-[0_24px_60px_rgba(44,31,23,0.08)] backdrop-blur-xl sm:p-9"
	>
		<div class="mb-7">
			<div class="mb-4 flex items-center justify-between gap-3">
				<span
					class="inline-flex items-center gap-2 rounded-full border border-[#2c1f17]/12 bg-white/80 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#2c1f17]/80"
				>
					<span class="h-1.5 w-1.5 rounded-full bg-[#4F8A5B]"></span>
					Console Access
				</span>

				<a
					href="/"
					class="rounded-full border border-[#2c1f17]/12 bg-white/60 px-3 py-1 text-xs font-medium text-[#2c1f17]/75 no-underline transition hover:bg-white hover:text-[#2c1f17]"
				>
					← Storefront
				</a>
			</div>

			<h1 class="font-serif text-3xl font-medium tracking-tight text-[#2c1f17]">
				Admin Login
			</h1>
			<p class="mt-2 text-sm leading-relaxed text-[#2c1f17]/65">
				Manage carousel slides, products, and multi-country Amazon links.
			</p>
		</div>

		<form
			method="POST"
			novalidate
			use:enhance={() => {
				submitting = true;
				errorMessage = '';
				return async ({ result, update }) => {
					console.log('[admin/login] enhance result:', result);

					if (result.type === 'redirect') {
						const target = result.location || '/admin/products';
						window.location.replace(target);
						return;
					}

					if (result.type === 'failure') {
						errorMessage = result.data?.error ?? 'Invalid admin credentials.';
					} else if (result.type === 'error') {
						errorMessage = result.error?.message ?? 'Login failed. Please try again.';
					}

					await applyAction(result);
					await update({ reset: false });
					submitting = false;
				};
			}}
			class="space-y-5"
		>
			<div>
				<label
					for="admin-email"
					class="mb-2 block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#2c1f17]/70"
				>
					Admin Email
				</label>

				<input
					id="admin-email"
					name="email"
					type="email"
					bind:value={email}
					required
					autocomplete="username"
					placeholder="admin@yourdomain.com"
					class="h-12 w-full rounded-full border border-[#2c1f17]/15 bg-white px-5 text-sm text-[#2c1f17] placeholder-[#2c1f17]/35 outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
				/>
			</div>

			<div>
				<label
					for="admin-password"
					class="mb-2 block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#2c1f17]/70"
				>
					Admin Password
				</label>

				<div class="relative flex items-center">
					<input
						id="admin-password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						bind:value={password}
						required
						autocomplete="current-password"
						placeholder="Enter admin password"
						class="h-12 w-full rounded-full border border-[#2c1f17]/15 bg-white pl-5 pr-20 text-sm text-[#2c1f17] placeholder-[#2c1f17]/35 outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>

					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="absolute right-2 rounded-full border border-[#2c1f17]/12 bg-[#F5F2EC] px-3 py-1.5 text-xs font-medium text-[#2c1f17]/80 transition hover:bg-[#ECE7DE] hover:text-[#2c1f17]"
					>
						{showPassword ? 'Hide' : 'Show'}
					</button>
				</div>
			</div>

			{#if errorMessage}
				<div
					role="alert"
					class="flex items-center gap-2.5 rounded-2xl border border-[#C77D72]/35 bg-[#F7E6E3] px-4 py-2.5 text-xs font-medium text-[#8C3B32]"
				>
					<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C04C3E]"></span>
					<span>{errorMessage}</span>
				</div>
			{/if}

			<button
				type="submit"
				disabled={submitting}
				class="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2c1f17] text-sm font-medium tracking-wide text-[#FAF8F4] shadow-[0_8px_20px_rgba(44,31,23,0.18)] transition hover:bg-[#1e1510] disabled:cursor-not-allowed disabled:opacity-60"
			>
				<span>{submitting ? 'Signing in...' : 'Sign In'}</span>
				<span aria-hidden="true">→</span>
			</button>
		</form>

		<div class="mt-7 flex items-center justify-between border-t border-[#2c1f17]/8 pt-4">
			<span class="text-[11px] font-medium tracking-[0.1em] uppercase text-[#2c1f17]/45">
				Protected Workspace
			</span>
			<div class="flex items-center gap-1.5" aria-hidden="true">
				<span class="h-2.5 w-2.5 rounded-full bg-[#E7C19E]"></span>
				<span class="h-2.5 w-2.5 rounded-full bg-[#E2BE47]"></span>
				<span class="h-2.5 w-2.5 rounded-full bg-[#C2D4E6]"></span>
				<span class="h-2.5 w-2.5 rounded-full bg-[#EBBBC8]"></span>
				<span class="h-2.5 w-2.5 rounded-full bg-[#C2D1BC]"></span>
			</div>
		</div>
	</div>
</section>