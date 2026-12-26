<script>
	import { enhance } from '$app/forms';
	import SideDashboard from '$lib/components/admin/SideDashboard.svelte';

	let { data, form } = $props();
	let search = $state('');
	let editing = $state(null);
	let selectedParentId = $state('');
	let imagePreviewUrl = $state('');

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

		const rows = [];
		const roots = childrenMap.get('__root__') || [];
		const visited = new Set();

		function collect(node, depth, ancestors) {
			if (visited.has(node.id)) return;
			visited.add(node.id);
			const path = [...ancestors, node.name];
			const kids = childrenMap.get(node.id) || [];
			const childEntries = [];

			for (const child of kids) {
				childEntries.push(...collectNode(child, depth + 1, path));
			}

			const matchesSelf =
				!q ||
				node.name.toLowerCase().includes(q) ||
				node.slug.toLowerCase().includes(q) ||
				(node.default_hsn_code || '').toLowerCase().includes(q) ||
				path.join(' ').toLowerCase().includes(q);

			if (matchesSelf || childEntries.length > 0) {
				rows.push({ ...node, depth, pathLabel: path.join(' › ') });
				rows.push(...childEntries);
			}
		}

		function collectNode(node, depth, ancestors) {
			if (visited.has(node.id)) return [];
			visited.add(node.id);
			const path = [...ancestors, node.name];
			const kids = childrenMap.get(node.id) || [];
			const sub = [];
			for (const child of kids) {
				sub.push(...collectNode(child, depth + 1, path));
			}
			const matchesSelf =
				!q ||
				node.name.toLowerCase().includes(q) ||
				node.slug.toLowerCase().includes(q) ||
				(node.default_hsn_code || '').toLowerCase().includes(q) ||
				path.join(' ').toLowerCase().includes(q);

			if (matchesSelf || sub.length > 0) {
				return [{ ...node, depth, pathLabel: path.join(' › ') }, ...sub];
			}
			return [];
		}

		for (const root of roots) {
			collect(root, 0, []);
		}
		for (const item of list) {
			if (!visited.has(item.id)) {
				collect(item, 0, []);
			}
		}

		return rows;
	}

	const treeRows = $derived(buildTreeRows(data.categories, search));

	const parentOptions = $derived.by(() => {
		const blocked = editing?.id ? getDescendantIds(editing.id, data.categories) : new Set();
		return treeRows.filter((row) => !blocked.has(row.id));
	});

	function startEdit(cat) {
		editing = { ...cat };
		selectedParentId = cat.parent_id || '';
		imagePreviewUrl = cat.image_url || '';
	}

	function startAddSubcategory(parentCat) {
		editing = null;
		selectedParentId = parentCat.id;
		imagePreviewUrl = '';
	}

	function resetForm() {
		editing = null;
		selectedParentId = '';
		imagePreviewUrl = '';
	}
</script>

<div class="flex min-h-screen">
	

	<main class="flex-1 space-y-4 p-4 md:p-6">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h1 class="text-lg font-bold">Product Categories</h1>
			<input
				type="search"
				bind:value={search}
				placeholder="Search categories, slugs, HSN..."
				class="sek-input-wrap w-full rounded-xl border px-3 py-2 text-xs sm:w-64"
			/>
		</div>

		{#if data.dbError || form?.error}
			<div class="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
				{data.dbError || form?.error}
			</div>
		{/if}

		<div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
			<form
				method="POST"
				action="?/save"
				use:enhance={() => {
					return async ({ result, update }) => {
						await update();
						if (result.type === 'success') resetForm();
					};
				}}
				class="sek-card space-y-3 rounded-2xl border p-4 xl:col-span-4"
			>
				<div class="flex items-center justify-between">
					<h2 class="text-sm font-bold">
						{editing?.id
							? 'Edit Category'
							: selectedParentId
								? 'Add Sub-Category'
								: 'Add Category / Sub-Category'}
					</h2>
					{#if editing?.id || selectedParentId}
						<button type="button" onclick={resetForm} class="text-xs underline opacity-75">Reset</button>
					{/if}
				</div>

				<input type="hidden" name="id" value={editing?.id || ''} />

				<label class="block space-y-1 text-xs">
					<span class="font-medium">Name *</span>
					<input
						name="name"
						required
						value={editing?.name || ''}
						placeholder="e.g. Sunscreen or Serums"
						class="sek-input-wrap w-full rounded-xl border px-3 py-2"
					/>
				</label>

				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<label class="block space-y-1 text-xs">
						<span class="font-medium">Slug</span>
						<input
							name="slug"
							value={editing?.slug || ''}
							placeholder="auto-from-name"
							class="sek-input-wrap w-full rounded-xl border px-3 py-2"
						/>
					</label>

					<label class="block space-y-1 text-xs">
						<span class="font-medium">Parent Category</span>
						<select
							name="parent_id"
							bind:value={selectedParentId}
							class="sek-input-wrap w-full rounded-xl border px-3 py-2"
						>
							<option value="">None (Main Category)</option>
							{#each parentOptions as opt}
								<option value={opt.id}>
									{opt.depth === 0 ? opt.name : `${'— '.repeat(opt.depth)}└ ${opt.name}`}
								</option>
							{/each}
						</select>
					</label>
				</div>

				<label class="block space-y-1 text-xs">
					<span class="font-medium">Category Image URL</span>
					<input
						name="image_url"
						type="text"
						bind:value={imagePreviewUrl}
						placeholder="https://... or /images/women.png"
						class="sek-input-wrap w-full rounded-xl border px-3 py-2"
					/>
					{#if imagePreviewUrl.trim()}
						<div class="mt-2 flex items-center gap-2.5 rounded-xl border border-current/10 p-2">
							<img
								src={imagePreviewUrl.trim()}
								alt="Preview"
								loading="lazy"
								referrerpolicy="no-referrer"
								class="h-12 w-12 rounded-lg object-cover"
							/>
							<span class="truncate text-[11px] opacity-70">{imagePreviewUrl.trim()}</span>
						</div>
					{/if}
				</label>

				<div class="grid grid-cols-3 gap-2.5">
					<label class="block space-y-1 text-xs">
						<span class="font-medium">HSN</span>
						<input
							name="default_hsn_code"
							value={editing?.default_hsn_code || ''}
							placeholder="4911"
							class="sek-input-wrap w-full rounded-xl border px-2.5 py-2"
						/>
					</label>
					<label class="block space-y-1 text-xs">
						<span class="font-medium">Tax %</span>
						<input
							name="default_tax_rate"
							type="number"
							step="0.01"
							value={editing?.default_tax_rate ?? 0}
							class="sek-input-wrap w-full rounded-xl border px-2.5 py-2"
						/>
					</label>
					<label class="block space-y-1 text-xs">
						<span class="font-medium">Sort</span>
						<input
							name="sort_order"
							type="number"
							value={editing?.sort_order ?? 0}
							class="sek-input-wrap w-full rounded-xl border px-2.5 py-2"
						/>
					</label>
				</div>

				<label class="block space-y-1 text-xs">
					<span class="font-medium">Description</span>
					<textarea
						name="description"
						rows="2"
						value={editing?.description || ''}
						class="sek-input-wrap w-full rounded-xl border px-3 py-2"
					></textarea>
				</label>

				<label class="flex items-center gap-2 text-xs">
					<input
						type="checkbox"
						name="is_active"
						checked={editing ? Boolean(editing.is_active) : true}
					/>
					<span>Active</span>
				</label>

				<button
					type="submit"
					class="w-full rounded-xl bg-[#2c1f17] px-4 py-2.5 text-xs font-semibold text-[#faf8f4]"
				>
					{editing?.id ? 'Update Category' : 'Create Category'}
				</button>
			</form>

			<div class="sek-card overflow-hidden rounded-2xl border xl:col-span-8">
				<div class="flex items-center justify-between border-b border-current/10 px-4 py-3 text-xs">
					<span class="font-semibold">Hierarchy ({data.categories.length} total)</span>
					<span class="opacity-65">Main → Sub-Category → Nested</span>
				</div>

				<div class="overflow-x-auto">
					<table class="w-full text-left text-xs">
						<thead class="border-b border-current/10 opacity-70">
							<tr>
								<th class="px-4 py-3">Hierarchy</th>
								<th class="px-4 py-3">Slug</th>
								<th class="px-4 py-3">HSN / Tax</th>
								<th class="px-4 py-3 text-center">Sub-Cats</th>
								<th class="px-4 py-3 text-center">Products</th>
								<th class="px-4 py-3">Status</th>
								<th class="px-4 py-3 text-right">Actions</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-current/10">
							{#each treeRows as cat (cat.id)}
								<tr class="hover:bg-black/[0.02]">
									<td class="px-4 py-3">
										<div class="flex items-center gap-2" style="padding-left: {cat.depth * 18}px">
											{#if cat.image_url}
												<img
													src={cat.image_url}
													alt={cat.name}
													loading="lazy"
													referrerpolicy="no-referrer"
													class="h-8 w-8 shrink-0 rounded-md border border-current/10 object-cover"
												/>
											{/if}
											{#if cat.depth === 0}
												<span class="rounded-md bg-[#2c1f17]/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide">
													MAIN
												</span>
											{:else}
												<span class="opacity-45">└─</span>
											{/if}
											<div class="min-w-0">
												<div class="truncate font-semibold">{cat.name}</div>
												{#if cat.depth > 0}
													<div class="truncate text-[10px] opacity-55">{cat.pathLabel}</div>
												{/if}
											</div>
										</div>
									</td>
									<td class="px-4 py-3 opacity-75">/{cat.slug}</td>
									<td class="px-4 py-3 whitespace-nowrap">
										{cat.default_hsn_code || '—'} · {cat.default_tax_rate ?? 0}%
									</td>
									<td class="px-4 py-3 text-center font-medium">{cat.subcat_count || '—'}</td>
									<td class="px-4 py-3 text-center font-medium">{cat.product_count || 0}</td>
									<td class="px-4 py-3">
										<span
											class="rounded-full px-2 py-0.5 text-[11px] {cat.is_active
												? 'bg-emerald-500/15 text-emerald-800'
												: 'bg-black/10'}"
										>
											{cat.is_active ? 'Active' : 'Inactive'}
										</span>
									</td>
									<td class="px-4 py-3 text-right whitespace-nowrap">
										<div class="inline-flex gap-1.5">
											<button
												type="button"
												onclick={() => startAddSubcategory(cat)}
												class="sek-control rounded-lg border px-2 py-1 font-medium"
											>
												+ Sub
											</button>
											<button
												type="button"
												onclick={() => startEdit(cat)}
												class="sek-control rounded-lg border px-2.5 py-1 font-medium"
											>
												Edit
											</button>
											<form method="POST" action="?/delete" use:enhance>
												<input type="hidden" name="id" value={cat.id} />
												<button
													type="submit"
													class="rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 font-medium text-red-700"
												>
													Delete
												</button>
											</form>
										</div>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	</main>
</div>