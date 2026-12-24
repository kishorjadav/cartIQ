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
	class="relative min-h-screen w-full overflow-x-hidden px-4 py-8 text-[#2c1f17] sm:px-6 lg:px-8 mt-20"
	style="background: radial-gradient(circle at 12% 8%, #F4D5B8 0%, transparent 42%), radial-gradient(circle at 88% 92%, #DCE6D8 0%, transparent 44%), #F5F2EC;"
>
	<div class="relative z-10 mx-auto max-w-6xl space-y-6">
		<!-- Header -->
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<div class="mb-2 flex flex-wrap items-center gap-2.5">
					<span
						class="inline-flex items-center gap-2 rounded-full border border-[#2c1f17]/12 bg-white/75 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2c1f17]/75"
					>
						<span class="h-1.5 w-1.5 rounded-full bg-[#4F8A5B]"></span>
						Taxonomy
					</span>
					<span class="text-xs font-medium text-[#2c1f17]/60">
						{data?.connected ? 'Connected to Neon Postgres' : 'Offline preview'} · {(data?.categories ?? []).length} total
					</span>
				</div>

				<h1 class="font-serif text-3xl font-medium tracking-tight text-[#2c1f17] sm:text-4xl">
					Categories &amp; Sub-Categories
				</h1>
				<p class="mt-1.5 text-sm text-[#2c1f17]/65">
					Create main categories, sub-categories (e.g. Men, Women), and nested items (e.g. Wallet, Shoes, Watches).
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2.5">
				<a
					href="/admin/products"
					class="inline-flex h-10 items-center gap-2 rounded-full border border-[#2c1f17]/15 bg-white/75 px-4 text-xs font-medium text-[#2c1f17]/80 no-underline backdrop-blur-md transition hover:bg-white hover:text-[#2c1f17]"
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
				class="flex items-center gap-2.5 rounded-2xl border border-[#C77D72]/35 bg-[#F7E6E3] px-4 py-3 text-sm font-medium text-[#8C3B32]"
			>
				<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C04C3E]"></span>
				<span>{form.error}</span>
			</div>
		{:else if form?.success}
			<div
				role="status"
				class="flex items-center gap-2.5 rounded-2xl border border-[#4F8A5B]/25 bg-[#DCE6D8]/75 px-4 py-3 text-sm font-medium text-[#2c1f17]"
			>
				<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#4F8A5B]"></span>
				<span>Category hierarchy updated.</span>
			</div>
		{/if}

		<!-- Create Category Card -->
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
			class="rounded-[28px] border border-[#2c1f17]/10 bg-[#FAF8F4]/90 p-5 shadow-[0_20px_50px_rgba(44,31,23,0.06)] backdrop-blur-xl sm:p-6"
		>
			<div class="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
				<div class="md:col-span-4">
					<label
						for="cat-name"
						class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2c1f17]/70"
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
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm text-[#2c1f17] placeholder-[#2c1f17]/35 outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</div>

				<div class="md:col-span-4">
					<label
						for="cat-parent"
						class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2c1f17]/70"
					>
						Parent Category
					</label>
					<select
						id="cat-parent"
						name="parent_id"
						bind:value={parentId}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm text-[#2c1f17] outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					>
						<option value="">None (Main Category)</option>
						{#each parentOptions as opt (opt.id)}
							<option value={opt.id}>
								{opt.parent_name ? `${opt.parent_name} › ${opt.name}` : opt.name}
							</option>
						{/each}
					</select>
				</div>

				<div class="md:col-span-2">
					<label
						for="cat-slug"
						class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2c1f17]/70"
					>
						Slug (optional)
					</label>
					<input
						id="cat-slug"
						name="slug"
						type="text"
						bind:value={slug}
						placeholder="dress-men-wallet"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm text-[#2c1f17] placeholder-[#2c1f17]/35 outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</div>

				<div class="md:col-span-2">
					<button
						type="submit"
						disabled={creating}
						class="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[#2c1f17] px-5 text-sm font-medium tracking-wide text-[#FAF8F4] shadow-[0_8px_20px_rgba(44,31,23,0.16)] transition hover:bg-[#1e1510] disabled:cursor-not-allowed disabled:opacity-55"
					>
						{creating ? 'Adding...' : 'Add Category'}
					</button>
				</div>
			</div>
		</form>

		<!-- Hierarchy Table -->
		<div
			class="overflow-hidden rounded-[28px] border border-[#2c1f17]/10 bg-[#FAF8F4]/90 shadow-[0_20px_50px_rgba(44,31,23,0.06)] backdrop-blur-xl"
		>
			<div class="overflow-x-auto">
				<table class="w-full border-collapse text-left text-sm">
					<thead>
						<tr
							class="border-b border-[#2c1f17]/10 bg-[#F5F2EC]/80 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#2c1f17]/60"
						>
							<th class="px-5 py-3.5">Hierarchy</th>
							<th class="px-4 py-3.5">Slug</th>
							<th class="px-4 py-3.5">Sub-Cats</th>
							<th class="px-4 py-3.5">Products</th>
							<th class="px-5 py-3.5 text-right">Action</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-[#2c1f17]/8">
						{#if treeRows.length === 0}
							<tr>
								<td colspan="5" class="px-5 py-10 text-center text-sm text-[#2c1f17]/55">
									No categories yet. Add a main category above to get started.
								</td>
							</tr>
						{:else}
							{#each treeRows as row (row.id)}
								{@const hasChildren = (row.subcat_count ?? 0) > 0 || (row.product_count ?? 0) > 0}
								<tr class="transition hover:bg-white/60">
									<td class="px-5 py-3.5">
										<div
											class="flex items-center gap-2.5"
											style="padding-left: {row.depth * 22}px;"
										>
											{#if row.depth === 0}
												<span
													class="rounded-full border border-[#2c1f17]/12 bg-[#DCE6D8]/75 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#2c1f17]"
												>
													Main
												</span>
												<span class="font-semibold text-[#2c1f17]">{row.name}</span>
											{:else}
												<span class="select-none text-xs text-[#2c1f17]/40" aria-hidden="true">↳</span>
												<span class="font-medium text-[#2c1f17]/85">{row.name}</span>
											{/if}
										</div>
									</td>

									<td class="px-4 py-3.5 font-mono text-xs text-[#2c1f17]/60">
										{row.slug}
									</td>

									<td class="px-4 py-3.5 tabular-nums text-[#2c1f17]/75">
										{row.subcat_count > 0 ? row.subcat_count : '—'}
									</td>

									<td class="px-4 py-3.5 tabular-nums text-[#2c1f17]/75">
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
												class="inline-flex h-8 cursor-pointer items-center rounded-full border border-[#C77D72]/30 bg-[#F7E6E3]/80 px-3.5 text-xs font-medium text-[#8C3B32] transition hover:bg-[#F7E6E3] disabled:cursor-not-allowed disabled:border-[#2c1f17]/10 disabled:bg-[#F5F2EC] disabled:text-[#2c1f17]/35"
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