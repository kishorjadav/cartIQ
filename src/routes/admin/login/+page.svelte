<script>
	import { enhance } from '$app/forms';

	let { form } = $props();

	let password = $state('');
	let showPassword = $state(false);
	let submitting = $state(false);
</script>

<svelte:head>
	<title>Admin Login</title>
</svelte:head>

<section
	class="relative flex min-h-[calc(100vh-5rem)] items-center justify-center px-4 py-12"
	style="background: radial-gradient(circle at 50% 18%, rgba(126, 152, 114, 0.14), transparent 58%);"
>
	<div
		class="glass-card w-full max-w-md rounded-[28px] p-7 sm:p-8"
		style="background: rgba(255, 255, 255, 0.045); border: 1px solid rgba(226, 235, 222, 0.14); backdrop-filter: blur(22px); box-shadow: 0 28px 60px rgba(0, 0, 0, 0.48);"
	>
		<div class="mb-6">
			<div class="mb-3 flex items-center justify-between gap-3">
				<span
					class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#cbd6c7]"
				>
					<span class="h-1.5 w-1.5 rounded-full bg-[#9bb88d]"></span>
					Console Access
				</span>

				<a
					href="/"
					class="text-xs font-medium text-[#c5d1c1]/75 no-underline transition hover:text-[#f2f6f0]"
				>
					← Storefront
				</a>
			</div>

			<h1 class="text-2xl font-semibold tracking-tight text-[#f3f7f2]">Admin Login </h1>
			<p class="mt-1.5 text-sm leading-relaxed text-[#c6d1c2]/75">
				Manage categories, products, and multi-country Amazon links.
			</p>
		</div>

		<form
			method="POST"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					await update();
					submitting = false;
				};
			}}
			class="space-y-4"
		>
			<div>
				<label
					for="admin-password"
					class="mb-2 block text-xs font-medium uppercase tracking-[0.12em] text-[#c5d1c1]/80"
				>
					Admin password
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
						class="h-12 w-full rounded-2xl border border-white/15 bg-[#0f140d]/70 pl-4 pr-16 text-sm text-[#f3f7f2] placeholder-[#9aa896]/60 outline-none transition focus:border-[#a3be96]/70 focus:ring-2 focus:ring-[#9bb88d]/20"
					/>

					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="absolute right-2.5 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-[#d7e0d3] transition hover:bg-white/[0.12]"
					>
						{showPassword ? 'Hide' : 'Show'}
					</button>
				</div>
			</div>

			{#if form?.error}
				<div
					role="alert"
					class="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-200"
				>
					{form.error}
				</div>
			{/if}

			<button
				type="submit"
				disabled={submitting}
				class="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#c8d8c0]/25 bg-[#e6ede2] text-sm font-semibold text-[#151b12] transition hover:bg-[#f2f6f0] disabled:cursor-not-allowed disabled:opacity-60"
			>
				<span>{submitting ? 'Signing in...' : 'Sign In'}</span>
				<span aria-hidden="true">→</span>
			</button>
		</form>
	</div>
</section>