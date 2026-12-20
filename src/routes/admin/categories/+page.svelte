<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	let name = $state('');
	let parentId = $state('');
	let slug = $state('');
	let creating = $state(false);
	let deletingId = $state(null);

	const parentOptions = $derived(
		[...(data?.categories ?? [])].sort((a, b) => a.name.localeCompare(b.name))
	);

	// Build a clean depth-ordered tree so nested items stay indented predictably
	const treeRows = $derived.by(() => {
		const rows = data?.categories ?? [];
		const byParent = new Map();

		for (const row of rows) {
			const key = row.parent_id ?? null;
			if (!byParent.has(key)) byParent.set(key, []);
			byParent.get(key).push(row);
		}

		for (const list of byParent.values()) {
			list.sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
		}

		const ordered = [];
		const visited = new Set();

		function walk(parentKey, depth) {
			const children = byParent.get(parentKey) ?? [];
			for (const item of children) {
				if (visited.has(item.id)) continue;
				visited.add(item.id);
				ordered.push({ ...item, depth });
				walk(item.id, depth + 1);
			}
		}

		walk(null, 0);

		// Fallback for any orphaned rows
		for (const item of rows) {
			if (!visited.has(item.id)) {
				ordered.push({ ...item, depth: 0 });
			}
		}

		return ordered;
	});
</script>

<svelte:head>
	<title>Categories &amp; Sub-Categories — Admin</title>
</svelte:head>

<section
	class="min-h-[calc(100vh-5rem)] px-4 py-8 sm:px-6 lg:px-8"
	style="background: radial-gradient(circle at 50% 0%, rgba(126, 152, 114, 0.14), transparent 55%);"
>
	<div class="mx-auto max-w-6xl space-y-6">
		<!-- Header -->
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<div class="mb-2 flex items-center gap-2.5">
					<span
						class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#cbd6c7]"
					>
						<span class="h-1.5 w-1.5 rounded-full bg-[#9bb88d]"></span>
						Taxonomy
					</span>
					<span class="text-xs text-[#c5d1c1]/65">
						{data?.connected ? 'Connected to Neon Postgres' : 'Offline preview'} · {(data?.categories ?? []).length} total
					</span>
				</div>

				<h1 class="text-2xl font-semibold tracking-tight text-[#f3f7f2] sm:text-3xl">
					Categories &amp; Sub-Categories
				</h1>
				<p class="mt-1 text-sm text-[#c6d1c2]/75">
					Create main categories, sub-categories (e.g. Men, Women), and nested items (e.g. Wallet, Shoes, Watches).
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2.5">
				<a
					href="/admin/products"
					class="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-4 text-xs font-medium text-[#e6ede2] no-underline transition hover:border-white/25 hover:bg-white/[0.1]"
				>
					<span aria-hidden="true">←</span>
					<span>Manage Products</span>
				</a>
			</div>
		</div>

		<!-- Feedback banner -->
		{#if form?.error}
			<div
				role="alert"
				class="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 backdrop-blur-md"
			>
				{form.error}
			</div>
		{:else if form?.success}
			<div
				role="status"
				class="rounded-2xl border border-[#9bb88d]/35 bg-[#9bb88d]/12 px-4 py-3 text-sm text-[#dce9d5] backdrop-blur-md"
			>
				Category hierarchy updated.
			</div>
		{/if}

		<!-- Create Category Glass Card -->
		<form
			method="POST"
			action="?/create"
			use:enhance={() => {
				creating = true;
				return async ({ result, update }) => {
					await update();
					creating = false;
					if (result.type === 'success') {
						name = '';
						parentId = '';
						slug = '';
					}
				};
			}}
			class="rounded-[24px] border border-white/12 bg-white/[0.04] p-5 shadow-[0_24px_50px_rgba(0,0,0,0.38)] backdrop-blur-xl sm:p-6"
		>
			<div class="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
				<div class="md:col-span-4">
					<label
						for="cat-name"
						class="mb-2 block text-[11px] font-medium uppercase tracking-[0.14em] text-[#c5d1c1]/75"
					>
						Category Name
					</label>
					<input
						id="cat-name"
						name="name"
						type="text"
						required
						bind:value={name}
						placeholder="e.g. Wallet or Shoes"
						class="h-11 w-full rounded-2xl border border-white/12 bg-[#0f140d]/75 px-4 text-sm text-[#f3f7f2] placeholder-[#9aa896]/55 outline-none transition focus:border-[#9bb88d]/70 focus:ring-2 focus:ring-[#9bb88d]/20"
					/>
				</div>

				<div class="md:col-span-4">
					<label
						for="cat-parent"
						class="mb-2 block text-[11px] font-medium uppercase tracking-[0.14em] text-[#c5d1c1]/75"
					>
						Parent Category
					</label>
					<select
						id="cat-parent"
						name="parent_id"
						bind:value={parentId}
						class="h-11 w-full rounded-2xl border border-white/12 bg-[#0f140d]/75 px-3.5 text-sm text-[#f3f7f2] outline-none transition focus:border-[#9bb88d]/70 focus:ring-2 focus:ring-[#9bb88d]/20"
					>
						<option value="" class="bg-[#151b12] text-[#f3f7f2]">None (Main Category)</option>
						{#each parentOptions as opt (opt.id)}
							<option value={opt.id} class="bg-[#151b12] text-[#f3f7f2]">
								{opt.parent_name ? `${opt.parent_name} › ${opt.name}` : opt.name}
							</option>
						{/each}
					</select>
				</div>

				<div class="md:col-span-2">
					<label
						for="cat-slug"
						class="mb-2 block text-[11px] font-medium uppercase tracking-[0.14em] text-[#c5d1c1]/75"
					>
						Slug (optional)
					</label>
					<input
						id="cat-slug"
						name="slug"
						type="text"
						bind:value={slug}
						placeholder="dress-men-wallet"
						class="h-11 w-full rounded-2xl border border-white/12 bg-[#0f140d]/75 px-3.5 text-sm text-[#f3f7f2] placeholder-[#9aa896]/55 outline-none transition focus:border-[#9bb88d]/70 focus:ring-2 focus:ring-[#9bb88d]/20"
					/>
				</div>

				<div class="md:col-span-2">
					<button
						type="submit"
						disabled={creating}
						class="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#c8d8c0]/25 bg-[#e6ede2] px-5 text-sm font-semibold text-[#151b12] transition hover:bg-[#f2f6f0] disabled:cursor-not-allowed disabled:opacity-60"
					>
						{creating ? 'Adding...' : 'Add Category'}
					</button>
				</div>
			</div>
		</form>

		<!-- Hierarchy Table -->
		<div
			class="overflow-hidden rounded-[24px] border border-white/12 bg-white/[0.035] shadow-[0_24px_50px_rgba(0,0,0,0.4)] backdrop-blur-xl"
		>
			<div class="overflow-x-auto">
				<table class="w-full border-collapse text-left text-sm">
					<thead>
						<tr class="border-b border-white/10 bg-white/[0.03] text-[11px] font-medium uppercase tracking-[0.14em] text-[#b9c6b4]/75">
							<th class="px-5 py-3.5">Hierarchy</th>
							<th class="px-4 py-3.5">Slug</th>
							<th class="px-4 py-3.5">Sub-Cats</th>
							<th class="px-4 py-3.5">Products</th>
							<th class="px-5 py-3.5 text-right">Action</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-white/[0.07]">
						{#if treeRows.length === 0}
							<tr>
								<td colspan="5" class="px-5 py-10 text-center text-sm text-[#c5d1c1]/65">
									No categories yet. Add a main category above to get started.
								</td>
							</tr>
						{:else}
							{#each treeRows as row (row.id)}
								{@const hasChildren = (row.subcat_count ?? 0) > 0 || (row.product_count ?? 0) > 0}
								<tr class="transition hover:bg-white/[0.04]">
									<td class="px-5 py-3.5">
										<div
											class="flex items-center gap-2.5"
											style="padding-left: {row.depth * 22}px;"
										>
											{#if row.depth === 0}
												<span
													class="rounded-full border border-[#9bb88d]/30 bg-[#9bb88d]/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#c7dec0]"
												>
													Main
												</span>
												<span class="font-semibold text-[#f3f7f2]">{row.name}</span>
											{:else}
												<span class="select-none text-xs text-[#9bb88d]/60" aria-hidden="true">↳</span>
												<span class="font-medium text-[#e3ece0]">{row.name}</span>
											{/if}
										</div>
									</td>

									<td class="px-4 py-3.5 font-mono text-xs text-[#b5c2b0]/75">
										{row.slug}
									</td>

									<td class="px-4 py-3.5 tabular-nums text-[#d5dfd1]">
										{row.subcat_count > 0 ? row.subcat_count : '—'}
									</td>

									<td class="px-4 py-3.5 tabular-nums text-[#d5dfd1]">
										{row.product_count ?? 0}
									</td>

									<td class="px-5 py-3.5 text-right">
										<form
											method="POST"
											action="?/delete"
											use:enhance={() => {
												deletingId = row.id;
												return async ({ update }) => {
													await update();
													deletingId = null;
												};
											}}
											class="inline-block"
										>
											<input type="hidden" name="id" value={row.id} />
											<button
												type="submit"
												disabled={hasChildren || deletingId === row.id}
												title={hasChildren
													? 'Remove sub-categories and products first'
													: `Delete ${row.name}`}
												class="inline-flex h-8 items-center rounded-full border border-rose-400/25 bg-rose-500/10 px-3.5 text-xs font-medium text-rose-200 transition hover:border-rose-400/45 hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/[0.03] disabled:text-[#9aa896]/40"
											>
												{deletingId === row.id ? 'Deleting...' : 'Delete'}
											</button>
										</form>
									</td>
								</tr>
							{/each}
						{/if}
					</tbody>
				</table>
			</div>
		</div>
	</div>
</section>