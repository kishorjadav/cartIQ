<script>
	import { enhance } from '$app/forms';
	import SideDashboard from '$lib/components/admin/SideDashboard.svelte';

	let { data, form } = $props();
	let search = $state('');
	let editing = $state(null);
	let selectedParentId = $state('');
	let imagePreviewUrl = $state('');
	let imageBroken = $state(false);
	let saving = $state(false);
	let deletingId = $state('');

	const categories = $derived(Array.isArray(data?.categories) ? data.categories : []);

	function getDescendantIds(rootId, list) {
		const blocked = new Set([rootId]);
		let added = true;
		while (added) {
			added = false;
			for (const item of list) {
				if (item.parent_id && blocked.has(item.parent_id) && !blocked.has(item.id)) {
					blocked.add(item.id);
					added = true;
				}
			}
		}
		return blocked;
	}

	function buildTreeRows(list, query = '') {
		const q = query.trim().toLowerCase();
		const childrenMap = new Map();

		for (const item of list) {
			const key = item.parent_id || '__root__';
			if (!childrenMap.has(key)) childrenMap.set(key, []);
			childrenMap.get(key).push(item);
		}

		const visited = new Set();

		function collectSubtree(node, depth, ancestors) {
			if (visited.has(node.id)) return [];
			visited.add(node.id);

			const path = [...ancestors, node.name];
			const kids = childrenMap.get(node.id) || [];
			const descendants = [];

			for (const child of kids) {
				descendants.push(...collectSubtree(child, depth + 1, path));
			}

			const matchesSelf =
				!q ||
				node.name.toLowerCase().includes(q) ||
				node.slug.toLowerCase().includes(q) ||
				(node.default_hsn_code || '').toLowerCase().includes(q) ||
				path.join(' ').toLowerCase().includes(q);

			if (matchesSelf || descendants.length > 0) {
				return [{ ...node, depth, pathLabel: path.join(' › ') }, ...descendants];
			}
			return [];
		}

		const rows = [];
		for (const root of childrenMap.get('__root__') || []) {
			rows.push(...collectSubtree(root, 0, []));
		}
		for (const item of list) {
			if (!visited.has(item.id)) {
				rows.push(...collectSubtree(item, 0, []));
			}
		}

		return rows;
	}

	const treeRows = $derived(buildTreeRows(categories, search));
	const mainCount = $derived(categories.filter((c) => !c.parent_id).length);
	const activeCount = $derived(categories.filter((c) => Boolean(c.is_active)).length);

	const parentOptions = $derived.by(() => {
		const blocked = editing?.id ? getDescendantIds(editing.id, categories) : new Set();
		return treeRows.filter((row) => !blocked.has(row.id));
	});

	function startEdit(cat) {
		editing = { ...cat };
		selectedParentId = cat.parent_id || '';
		imagePreviewUrl = cat.image_url || '';
		imageBroken = false;
	}

	function startAddSubcategory(parentCat) {
		editing = null;
		selectedParentId = parentCat.id;
		imagePreviewUrl = '';
		imageBroken = false;
	}

	function resetForm() {
		editing = null;
		selectedParentId = '';
		imagePreviewUrl = '';
		imageBroken = false;
	}
</script>

<div class="flex min-h-screen bg-[#faf7f4] text-[#1c1e1b]">
	<!-- Keep SideDashboard wrapped with children only if its snippet prop is guarded -->
	<!-- <SideDashboard /> -->

	<main class="min-w-0 flex-1 space-y-4 px-4 py-5 sm:px-6 md:py-6">
		<!-- Header -->
		<header class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<p class="text-[11px] font-bold tracking-[0.08em] text-[#9e3b24] uppercase">
					Catalog · Admin
				</p>
				<h1 class="text-2xl font-bold tracking-tight text-[#1c1e1b]">Product Categories</h1>
			</div>
			<div class="flex w-full items-center gap-2 sm:w-auto">
				<input
					type="search"
					bind:value={search}
					placeholder="Search name, slug, HSN…"
					class="h-[38px] w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] text-[#1c1e1b] outline-none transition focus:border-[#c92d14] sm:w-64"
				/>
				{#if search}
					<button
						type="button"
						onclick={() => (search = '')}
						class="h-[38px] shrink-0 rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3 text-xs font-semibold hover:bg-[#eae4dc]"
					>
						Clear
					</button>
				{/if}
			</div>
		</header>

		<!-- Compact KPI Row -->
		<div class="grid grid-cols-3 gap-3">
			<div class="rounded-[14px] border border-[#1c1e1b]/10 bg-white px-4 py-3">
				<span class="text-xs text-[#676a64]">Total</span>
				<strong class="mt-0.5 block text-xl font-bold text-[#1c1e1b]">{categories.length}</strong>
			</div>
			<div class="rounded-[14px] border border-[#1c1e1b]/10 bg-white px-4 py-3">
				<span class="text-xs text-[#676a64]">Main Roots</span>
				<strong class="mt-0.5 block text-xl font-bold text-[#1c1e1b]">{mainCount}</strong>
			</div>
			<div class="rounded-[14px] border border-[#b92d15]/20 bg-[#fff9f7] px-4 py-3">
				<span class="text-xs text-[#676a64]">Active</span>
				<strong class="mt-0.5 block text-xl font-bold text-emerald-700">{activeCount}</strong>
			</div>
		</div>

		{#if data?.dbError || form?.error}
			<div
				class="rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-[13px] font-medium text-[#b42318]"
			>
				{data?.dbError || form?.error}
			</div>
		{/if}

		<div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
			<!-- Form Panel -->
			<form
				method="POST"
				action="?/save"
				use:enhance={() => {
					saving = true;
					return async ({ result, update }) => {
						try {
							await update();
							if (result.type === 'success') resetForm();
						} finally {
							saving = false;
						}
					};
				}}
				class="h-fit space-y-3 rounded-2xl border border-[#1c1e1b]/10 bg-white p-4 sm:p-5 xl:sticky xl:top-5 xl:col-span-4"
			>
				<div class="flex items-center justify-between gap-2 border-b border-[#1c1e1b]/8 pb-2.5">
					<div>
						<p class="text-[10px] font-bold tracking-[0.08em] text-[#9e3b24] uppercase">
							{editing?.id ? 'Edit Mode' : selectedParentId ? 'Sub-Category' : 'New Entry'}
						</p>
						<h2 class="text-sm font-bold text-[#1c1e1b]">
							{editing?.id
								? 'Update Category'
								: selectedParentId
									? 'Add Sub-Category'
									: 'Add Category'}
						</h2>
					</div>
					{#if editing?.id || selectedParentId}
						<button
							type="button"
							onclick={resetForm}
							class="rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-2.5 py-1 text-xs font-semibold hover:bg-[#eae4dc]"
						>
							Reset
						</button>
					{/if}
				</div>

				<input type="hidden" name="id" value={editing?.id || ''} />

				<label class="block space-y-1 text-xs">
					<span class="font-semibold text-[#363834]">Name *</span>
					<input
						name="name"
						required
						value={editing?.name || ''}
						placeholder="e.g. Acrylic Frames or Serums"
						class="h-[38px] w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
					/>
				</label>

				<label class="block space-y-1 text-xs">
					<span class="font-semibold text-[#363834]">Parent Category</span>
					<select
						name="parent_id"
						bind:value={selectedParentId}
						class="h-[38px] w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
					>
						<option value="">None (Main Category)</option>
						{#each parentOptions as opt (opt.id)}
							<option value={opt.id}>
								{opt.depth === 0 ? opt.name : `${'— '.repeat(opt.depth)}└ ${opt.name}`}
							</option>
						{/each}
					</select>
				</label>

				<label class="block space-y-1 text-xs">
					<span class="font-semibold text-[#363834]">Slug</span>
					<input
						name="slug"
						value={editing?.slug || ''}
						placeholder="auto-from-name"
						class="h-[38px] w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
					/>
				</label>

				<label class="block space-y-1 text-xs">
					<span class="font-semibold text-[#363834]">Image URL</span>
					<input
						name="image_url"
						type="text"
						bind:value={imagePreviewUrl}
						oninput={() => (imageBroken = false)}
						placeholder="https://… or /images/women.png"
						class="h-[38px] w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
					/>
					{#if imagePreviewUrl.trim()}
						<div class="mt-1.5 flex items-center gap-2 rounded-xl border border-[#1c1e1b]/10 bg-[#fcfbfa] p-2">
							{#if !imageBroken}
								<img
									src={imagePreviewUrl.trim()}
									alt="Preview"
									loading="lazy"
									referrerpolicy="no-referrer"
									onerror={() => (imageBroken = true)}
									class="h-10 w-10 shrink-0 rounded-lg border border-[#1c1e1b]/10 object-cover"
								/>
							{:else}
								<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#f3efe9] text-[10px] font-semibold text-[#676a64]">
									N/A
								</div>
							{/if}
							<span class="truncate text-[11px] text-[#676a64]">{imagePreviewUrl.trim()}</span>
						</div>
					{/if}
				</label>

				<div class="grid grid-cols-3 gap-2">
					<label class="block space-y-1 text-xs">
						<span class="font-semibold text-[#363834]">HSN</span>
						<input
							name="default_hsn_code"
							value={editing?.default_hsn_code || ''}
							placeholder="4911"
							class="h-[38px] w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white px-2.5 text-[13px] outline-none focus:border-[#c92d14]"
						/>
					</label>
					<label class="block space-y-1 text-xs">
						<span class="font-semibold text-[#363834]">Tax %</span>
						<input
							name="default_tax_rate"
							type="number"
							step="0.01"
							value={editing?.default_tax_rate ?? 0}
							class="h-[38px] w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white px-2.5 text-[13px] outline-none focus:border-[#c92d14]"
						/>
					</label>
					<label class="block space-y-1 text-xs">
						<span class="font-semibold text-[#363834]">Sort</span>
						<input
							name="sort_order"
							type="number"
							value={editing?.sort_order ?? 0}
							class="h-[38px] w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white px-2.5 text-[13px] outline-none focus:border-[#c92d14]"
						/>
					</label>
				</div>

				<label class="block space-y-1 text-xs">
					<span class="font-semibold text-[#363834]">Description</span>
					<textarea
						name="description"
						rows="2"
						value={editing?.description || ''}
						class="w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 py-2 text-[13px] outline-none focus:border-[#c92d14]"
					></textarea>
				</label>

				<label class="flex items-center gap-2 text-xs font-semibold text-[#363834]">
					<input
						type="checkbox"
						name="is_active"
						class="h-4 w-4 accent-[#c92d14]"
						checked={editing ? Boolean(editing.is_active) : true}
					/>
					<span>Active</span>
				</label>

				<button
					type="submit"
					disabled={saving}
					class="h-10 w-full rounded-[10px] bg-[#c92d14] px-4 text-[13px] font-semibold text-white transition hover:bg-[#b22610] disabled:opacity-60"
				>
					{saving ? 'Saving…' : editing?.id ? 'Update Category' : 'Create Category'}
				</button>
			</form>

			<!-- Clean 4-Column Hierarchy List -->
			<div class="min-w-0 overflow-hidden rounded-2xl border border-[#1c1e1b]/10 bg-white xl:col-span-8">
				<div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c1e1b]/10 bg-[#fcfbfa] px-4 py-3 text-xs">
					<span class="font-semibold text-[#1c1e1b]">
						Hierarchy ({treeRows.length} of {categories.length})
					</span>
					<span class="text-[#676a64]">Main → Sub → Nested</span>
				</div>

				{#if treeRows.length === 0}
					<div class="px-4 py-10 text-center text-xs text-[#676a64]">
						No categories match your filter.
					</div>
				{:else}
					<div class="divide-y divide-[#1c1e1b]/8">
						{#each treeRows as cat (cat.id)}
							<div
								class="flex flex-col gap-2.5 px-4 py-3 transition hover:bg-[#fcfbfa] sm:flex-row sm:items-center sm:justify-between"
								style="padding-left: {16 + Math.min(cat.depth, 4) * 18}px"
							>
								<div class="flex min-w-0 items-center gap-2.5">
									{#if cat.image_url}
										<img
											src={cat.image_url}
											alt={cat.name}
											loading="lazy"
											referrerpolicy="no-referrer"
											class="h-9 w-9 shrink-0 rounded-lg border border-[#1c1e1b]/10 object-cover"
										/>
									{/if}
									<div class="min-w-0">
										<div class="flex flex-wrap items-center gap-1.5">
											{#if cat.depth === 0}
												<span class="rounded bg-[#2c1f17]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#2c1f17]">
													MAIN
												</span>
											{:else}
												<span class="text-xs text-[#676a64]">└─</span>
											{/if}
											<span class="truncate text-sm font-semibold text-[#1c1e1b]">
												{cat.name}
											</span>
											<span
												class={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
													cat.is_active
														? 'bg-[#ecfdf3] text-[#067647]'
														: 'bg-[#f3efe9] text-[#363834]'
												}`}
											>
												{cat.is_active ? 'Active' : 'Inactive'}
											</span>
										</div>
										<div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#676a64]">
											<span class="truncate">/{cat.slug}</span>
											<span>·</span>
											<span>HSN {cat.default_hsn_code || '—'} ({cat.default_tax_rate ?? 0}%)</span>
											<span>·</span>
											<span>{cat.subcat_count || 0} sub · {cat.product_count || 0} items</span>
										</div>
									</div>
								</div>

								<div class="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
									<button
										type="button"
										onclick={() => startAddSubcategory(cat)}
										class="h-[30px] rounded-[10px] bg-[#f3efe9] px-2.5 text-xs font-semibold text-[#1c1e1b] hover:bg-[#eae4dc]"
									>
										+ Sub
									</button>
									<button
										type="button"
										onclick={() => startEdit(cat)}
										class="h-[30px] rounded-[10px] bg-[#f3efe9] px-2.5 text-xs font-semibold text-[#1c1e1b] hover:bg-[#eae4dc]"
									>
										Edit
									</button>
									<form
										method="POST"
										action="?/delete"
										use:enhance={() => {
											deletingId = cat.id;
											return async ({ update }) => {
												try {
													await update();
												} finally {
													deletingId = '';
												}
											};
										}}
										onsubmit={(e) => {
											if (!window.confirm(`Delete category "${cat.name}"?`)) e.preventDefault();
										}}
									>
										<input type="hidden" name="id" value={cat.id} />
										<button
											type="submit"
											disabled={deletingId === cat.id}
											class="h-[30px] rounded-[10px] bg-[#fff1f0] px-2.5 text-xs font-semibold text-[#b42318] hover:bg-[#ffe3e0] disabled:opacity-50"
										>
											{deletingId === cat.id ? '…' : 'Delete'}
										</button>
									</form>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</div>
	</main>
</div>