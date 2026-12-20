<script>
	import { enhance } from '$app/forms';

	/** @type {import('./$types').PageData} */
	export let data;
	/** @type {import('./$types').ActionData} */
	export let form;

	let searchQuery = '';
	let categoryFilter = 'all';
	let page = 1;
	const pageSize = 10;

	let showCreate = false;
	let createForm = {
		name: '',
		slug: '',
		category: 'frames',
		kicker: 'TREASURE OF MEMORIES · ACRYLIC',
		badge: 'India (₹)',
		price_inr: '',
		spec: '',
		image_url: '',
		gallery_urls: '',
		alt: '',
		sort_order: '0',
		is_active: true
	};

	/** @type {Record<string, any> | null} */
	let editingMemory = null;
	let editForm = {
		id: '',
		name: '',
		slug: '',
		category: 'frames',
		kicker: '',
		badge: '',
		price_inr: '',
		spec: '',
		image_url: '',
		gallery_urls: '',
		alt: '',
		sort_order: '0',
		is_active: true
	};

	$: memories = Array.isArray(data?.memories) ? data.memories : [];

	$: filtered = memories.filter((item) => {
		if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
		const q = searchQuery.trim().toLowerCase();
		if (!q) return true;
		return `${item.name || ''} ${item.slug || ''} ${item.category || ''} ${item.kicker || ''} ${item.spec || ''}`
			.toLowerCase()
			.includes(q);
	});

	$: totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
	$: paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

	$: createPreviewUrls = String(createForm.gallery_urls || '')
		.split(/[\n,]+/)
		.map((s) => s.trim())
		.filter(Boolean);

	$: editPreviewUrls = String(editForm.gallery_urls || '')
		.split(/[\n,]+/)
		.map((s) => s.trim())
		.filter(Boolean);

	/** @param {number} amount */
	function formatINR(amount) {
		return new Intl.NumberFormat('en-IN', {
			style: 'currency',
			currency: 'INR',
			maximumFractionDigits: 0
		}).format(Number(amount || 0));
	}

	function openCreate() {
		createForm = {
			name: '',
			slug: '',
			category: 'frames',
			kicker: 'TREASURE OF MEMORIES · ACRYLIC',
			badge: 'India (₹)',
			price_inr: '',
			spec: '',
			image_url: '',
			gallery_urls: '',
			alt: '',
			sort_order: '0',
			is_active: true
		};
		showCreate = true;
	}

	function closeCreate() {
		showCreate = false;
	}

	/** @param {Record<string, any>} item */
	function openEdit(item) {
		editingMemory = item;
		editForm = {
			id: String(item.id),
			name: item.name || '',
			slug: item.slug || '',
			category: item.category || 'frames',
			kicker: item.kicker || 'TREASURE OF MEMORIES',
			badge: item.badge || 'India (₹)',
			price_inr: String(item.price_inr ?? ''),
			spec: item.spec || '',
			image_url: item.image_url || '',
			gallery_urls: item.gallery_urls_text || '',
			alt: item.alt || '',
			sort_order: String(item.sort_order ?? 0),
			is_active: Boolean(item.is_active)
		};
	}

	function closeEdit() {
		editingMemory = null;
	}
</script>

<section class="mx-auto my-8 w-[min(1180px,calc(100%-1.5rem))] space-y-5">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-2xl font-black text-[#eef4ec]">Manage Treasure Of Memories</h1>
			<p class="text-xs text-[#9eb09b]">
				Neon Postgres · <code>memory_products</code> · {memories.length} total · India (₹) only
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				on:click={openCreate}
				class="rounded-full px-4 py-2 text-xs font-extrabold"
				style="background: #8bc27a; color: #0f1510; cursor: pointer;"
			>
				+ Add Memory Item
			</button>
			<a
				href="/gifts"
				class="inline-flex h-10 items-center rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 text-xs font-medium text-emerald-100 no-underline transition hover:bg-emerald-500/20"
			>
				View Memory Studio →
			</a>
			<a
				href="/admin/products"
				class="inline-flex h-10 items-center rounded-full border border-white/15 bg-white/5 px-4 text-xs font-medium text-[#d8e8d2] no-underline transition hover:bg-white/10"
			>
				Catalog Products
			</a>
		</div>
	</div>

	{#if form?.error}
		<div
			class="rounded-2xl px-4 py-3 text-xs font-bold"
			style="background: rgba(235, 94, 118, 0.16); color: #ff9eb0; border: 1px solid rgba(235, 94, 118, 0.32);"
		>
			{form.error}
		</div>
	{/if}

	<div class="flex flex-wrap items-center gap-2">
		<input
			type="search"
			bind:value={searchQuery}
			on:input={() => (page = 1)}
			placeholder="Search name, slug, kicker, spec..."
			class="min-w-[240px] flex-1 rounded-2xl px-4 py-2.5 text-sm text-[#eef4ec] outline-none"
			style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.16);"
		/>
		<select
			bind:value={categoryFilter}
			on:change={() => (page = 1)}
			class="rounded-2xl px-4 py-2.5 text-xs font-bold text-[#eef4ec] outline-none"
			style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.16);"
		>
			<option value="all">All Categories</option>
			<option value="frames">Frames</option>
			<option value="albums">Albums</option>
			<option value="brochures">Brochures</option>
		</select>
	</div>

	<div
		class="overflow-x-auto rounded-3xl"
		style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.14);"
	>
		<table class="w-full text-left text-sm">
			<thead style="background: #121a13; border-bottom: 1px solid rgba(216, 232, 210, 0.12);">
				<tr>
					<th class="px-4 py-3 text-xs font-bold text-[#9eb09b]">Memory Item</th>
					<th class="px-4 py-3 text-xs font-bold text-[#9eb09b]">Category / Badge</th>
					<th class="px-4 py-3 text-xs font-bold text-[#9eb09b]">Price (₹)</th>
					<th class="px-4 py-3 text-xs font-bold text-[#9eb09b]">Order / Status</th>
					<th class="px-4 py-3 text-right text-xs font-bold text-[#9eb09b]">Action</th>
				</tr>
			</thead>
			<tbody>
				{#each paginated as item (item.id)}
					<tr style="border-bottom: 1px solid rgba(216, 232, 210, 0.07);">
						<td class="px-4 py-3">
							<div class="flex items-center gap-3">
								{#if item.image_url}
									<img
										src={item.image_url}
										alt={item.alt || item.name}
										class="h-10 w-10 shrink-0 rounded-xl object-cover"
									/>
								{:else}
									<div
										class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-black text-[#8bc27a]"
										style="background: #0f1510;"
									>
										{(item.name || 'TM').slice(0, 2).toUpperCase()}
									</div>
								{/if}
								<div>
									<a
										href={`/gifts/${encodeURIComponent(item.slug)}`}
										class="font-bold text-[#eef4ec] no-underline hover:underline"
									>
										{item.name}
									</a>
									<div class="text-xs text-[#9eb09b]">
										/{item.slug}
										{#if item.gallery_urls?.length}
											· +{item.gallery_urls.length} gallery
										{/if}
									</div>
								</div>
							</div>
						</td>
						<td class="px-4 py-3 text-xs text-[#d8e8d2]">
							<span class="capitalize">{item.category}</span> · {item.badge}
						</td>
						<td class="px-4 py-3 text-xs font-bold text-[#8bc27a]">
							{formatINR(item.price_inr)}
						</td>
						<td class="px-4 py-3 text-xs text-[#9eb09b]">
							#{item.sort_order} · {item.is_active ? 'Active' : 'Hidden'}
						</td>
						<td class="px-4 py-3 text-right">
							<div class="inline-flex items-center justify-end gap-2">
								<button
									type="button"
									on:click={() => openEdit(item)}
									class="rounded-full px-3.5 py-1.5 text-xs font-bold text-[#eef4ec]"
									style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.25); cursor: pointer;"
								>
									Edit
								</button>

								<form
									method="POST"
									action="?/delete"
									use:enhance={({ cancel }) => {
										if (!confirm(`Delete "${item.name}"?`)) {
											cancel();
											return;
										}
										return async ({ update }) => {
											await update();
											if (editingMemory?.id === item.id) closeEdit();
										};
									}}
									class="inline"
								>
									<input type="hidden" name="id" value={item.id} />
									<button
										type="submit"
										class="rounded-full px-3.5 py-1.5 text-xs font-bold"
										style="background: rgba(235, 94, 118, 0.16); color: #ff9eb0; cursor: pointer;"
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

	<div class="flex items-center justify-between text-xs text-[#9eb09b]">
		<span>Page {page} of {totalPages} ({filtered.length} total)</span>
		<div class="flex gap-2">
			<button
				type="button"
				disabled={page <= 1}
				on:click={() => (page -= 1)}
				class="rounded-xl px-3.5 py-1.5 font-bold text-[#eef4ec] disabled:opacity-40"
				style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.18); cursor: pointer;"
			>
				Previous
			</button>
			<button
				type="button"
				disabled={page >= totalPages}
				on:click={() => (page += 1)}
				class="rounded-xl px-3.5 py-1.5 font-bold text-[#eef4ec] disabled:opacity-40"
				style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.18); cursor: pointer;"
			>
				Next
			</button>
		</div>
	</div>
</section>

{#if showCreate}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center p-4"
		style="background: rgba(7, 11, 8, 0.78); backdrop-filter: blur(6px);"
	>
		<form
			method="POST"
			action="?/create"
			use:enhance={() => {
				return async ({ result, update }) => {
					await update();
					if (result.type === 'success') {
						page = 1;
						closeCreate();
					}
				};
			}}
			class="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl p-6 text-[#eef4ec]"
			style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.2); box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);"
		>
			<div class="flex items-center justify-between">
				<h2 class="text-lg font-extrabold">Add Memory Item</h2>
				<button type="button" on:click={closeCreate} aria-label="Close modal" class="text-base text-[#9eb09b]" style="cursor: pointer;">✕</button>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Name *</span>
					<input type="text" name="name" required bind:value={createForm.name} placeholder="e.g. Acrylic Frame · 12×18&quot;" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Slug (auto if blank)</span>
					<input type="text" name="slug" bind:value={createForm.slug} placeholder="acrylic-frame-12x18" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Category</span>
					<select name="category" bind:value={createForm.category} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);">
						<option value="frames">frames</option>
						<option value="albums">albums</option>
						<option value="brochures">brochures</option>
					</select>
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Price (₹) *</span>
					<input type="number" name="price_inr" required min="1" bind:value={createForm.price_inr} placeholder="2499" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Kicker</span>
					<input type="text" name="kicker" bind:value={createForm.kicker} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Badge</span>
					<input type="text" name="badge" bind:value={createForm.badge} placeholder="MOST POPULAR" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Primary Image URL</span>
					<input type="url" name="image_url" bind:value={createForm.image_url} placeholder="https://..." class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Secondary / Gallery URLs</span>
					<input type="text" name="gallery_urls" bind:value={createForm.gallery_urls} placeholder="https://.../2.jpg, https://.../3.jpg" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
			</div>

			{#if createForm.image_url || createPreviewUrls.length > 0}
				<div class="flex flex-wrap items-center gap-3 rounded-2xl p-3" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.14);">
					{#if createForm.image_url}
						<div class="flex flex-col items-center gap-1">
							<img src={createForm.image_url} alt="Primary preview" class="h-14 w-14 rounded-xl object-cover" style="border: 2px solid #8bc27a;" />
							<span class="text-[10px] font-bold text-[#8bc27a]">Primary</span>
						</div>
					{/if}
					{#each createPreviewUrls as url, i}
						<div class="flex flex-col items-center gap-1">
							<img src={url} alt={`Gallery preview ${i + 1}`} class="h-14 w-14 rounded-xl object-cover" style="border: 1px solid rgba(216, 232, 210, 0.22);" />
							<span class="text-[10px] text-[#9eb09b]">#{i + 2}</span>
						</div>
					{/each}
				</div>
			{/if}

			<label class="block space-y-1 text-xs font-bold text-[#d8e8d2]">
				<span>Spec</span>
				<textarea name="spec" rows="2" bind:value={createForm.spec} placeholder="Wall-mount acrylic print with replaceable video link..." class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);"></textarea>
			</label>

			<div class="grid gap-3 sm:grid-cols-3">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Alt Text</span>
					<input type="text" name="alt" bind:value={createForm.alt} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Sort Order</span>
					<input type="number" name="sort_order" bind:value={createForm.sort_order} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="flex items-center gap-2 pt-6 text-xs font-bold text-[#d8e8d2]">
					<input type="checkbox" name="is_active" bind:checked={createForm.is_active} />
					<span>Active in storefront</span>
				</label>
			</div>

			<div class="flex justify-end gap-2 pt-2">
				<button type="button" on:click={closeCreate} class="rounded-full px-4 py-2 text-xs font-bold text-[#eef4ec]" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.22); cursor: pointer;">Cancel</button>
				<button type="submit" class="rounded-full px-5 py-2 text-xs font-extrabold" style="background: #8bc27a; color: #0f1510; cursor: pointer;">Create Item</button>
			</div>
		</form>
	</div>
{/if}

{#if editingMemory}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center p-4"
		style="background: rgba(7, 11, 8, 0.78); backdrop-filter: blur(6px);"
	>
		<form
			method="POST"
			action="?/update"
			use:enhance={() => {
				return async ({ result, update }) => {
					await update();
					if (result.type === 'success') closeEdit();
				};
			}}
			class="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl p-6 text-[#eef4ec]"
			style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.2); box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);"
		>
			<input type="hidden" name="id" value={editForm.id} />

			<div class="flex items-center justify-between">
				<h2 class="text-lg font-extrabold">Edit Memory Item</h2>
				<button type="button" on:click={closeEdit} aria-label="Close modal" class="text-base text-[#9eb09b]" style="cursor: pointer;">✕</button>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Name *</span>
					<input type="text" name="name" required bind:value={editForm.name} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Slug *</span>
					<input type="text" name="slug" required bind:value={editForm.slug} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Category</span>
					<select name="category" bind:value={editForm.category} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);">
						<option value="frames">frames</option>
						<option value="albums">albums</option>
						<option value="brochures">brochures</option>
					</select>
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Price (₹) *</span>
					<input type="number" name="price_inr" required min="1" bind:value={editForm.price_inr} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Kicker</span>
					<input type="text" name="kicker" bind:value={editForm.kicker} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Badge</span>
					<input type="text" name="badge" bind:value={editForm.badge} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Primary Image URL</span>
					<input type="url" name="image_url" bind:value={editForm.image_url} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Secondary / Gallery URLs</span>
					<input type="text" name="gallery_urls" bind:value={editForm.gallery_urls} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
			</div>

			{#if editForm.image_url || editPreviewUrls.length > 0}
				<div class="flex flex-wrap items-center gap-3 rounded-2xl p-3" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.14);">
					{#if editForm.image_url}
						<div class="flex flex-col items-center gap-1">
							<img src={editForm.image_url} alt="Primary preview" class="h-14 w-14 rounded-xl object-cover" style="border: 2px solid #8bc27a;" />
							<span class="text-[10px] font-bold text-[#8bc27a]">Primary</span>
						</div>
					{/if}
					{#each editPreviewUrls as url, i}
						<div class="flex flex-col items-center gap-1">
							<img src={url} alt={`Gallery preview ${i + 1}`} class="h-14 w-14 rounded-xl object-cover" style="border: 1px solid rgba(216, 232, 210, 0.22);" />
							<span class="text-[10px] text-[#9eb09b]">#{i + 2}</span>
						</div>
					{/each}
				</div>
			{/if}

			<label class="block space-y-1 text-xs font-bold text-[#d8e8d2]">
				<span>Spec</span>
				<textarea name="spec" rows="2" bind:value={editForm.spec} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);"></textarea>
			</label>

			<div class="grid gap-3 sm:grid-cols-3">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Alt Text</span>
					<input type="text" name="alt" bind:value={editForm.alt} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Sort Order</span>
					<input type="number" name="sort_order" bind:value={editForm.sort_order} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="flex items-center gap-2 pt-6 text-xs font-bold text-[#d8e8d2]">
					<input type="checkbox" name="is_active" bind:checked={editForm.is_active} />
					<span>Active in storefront</span>
				</label>
			</div>

			<div class="flex justify-end gap-2 pt-2">
				<button type="button" on:click={closeEdit} class="rounded-full px-4 py-2 text-xs font-bold text-[#eef4ec]" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.22); cursor: pointer;">Cancel</button>
				<button type="submit" class="rounded-full px-5 py-2 text-xs font-extrabold" style="background: #8bc27a; color: #0f1510; cursor: pointer;">Update Item</button>
			</div>
		</form>
	</div>
{/if}