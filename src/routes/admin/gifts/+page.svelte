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

<section
	class="relative min-h-screen w-full overflow-x-hidden px-4 py-8 text-[#2c1f17] sm:px-6 sm:py-10 mt-20"
	style="background: radial-gradient(circle at 12% 8%, #F4D5B8 0%, transparent 42%), radial-gradient(circle at 88% 92%, #DCE6D8 0%, transparent 44%), #F5F2EC;"
>
	<div class="relative z-10 mx-auto w-[min(1180px,100%)] space-y-6">
		<!-- Header & Actions -->
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<div
					class="mb-2 inline-flex items-center gap-2 rounded-full border border-[#2c1f17]/12 bg-white/75 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#2c1f17]/75"
				>
					<span class="h-1.5 w-1.5 rounded-full bg-[#4F8A5B]"></span>
					Memory Studio
				</div>
				<h1 class="font-serif text-3xl font-medium tracking-tight text-[#2c1f17] sm:text-4xl">
					Manage Treasure Of Memories
				</h1>
				<p class="mt-1 text-xs font-medium tracking-wide text-[#2c1f17]/60">
					Neon Postgres · <code class="rounded bg-[#2c1f17]/8 px-1.5 py-0.5 font-mono text-[11px] text-[#2c1f17]">memory_products</code> · {memories.length} total · India (₹) only
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<a
					href="/admin/products"
					class="inline-flex h-10 items-center rounded-full border border-[#2c1f17]/15 bg-white/75 px-4 text-xs font-medium text-[#2c1f17]/80 no-underline transition hover:bg-white hover:text-[#2c1f17]"
				>
					Catalog Products
				</a>
				<a
					href="/gifts"
					class="inline-flex h-10 items-center rounded-full border border-[#2c1f17]/15 bg-white/75 px-4 text-xs font-medium text-[#2c1f17]/80 no-underline transition hover:bg-white hover:text-[#2c1f17]"
				>
					View Memory Studio →
				</a>
				<button
					type="button"
					on:click={openCreate}
					class="inline-flex h-10 cursor-pointer items-center rounded-full bg-[#2c1f17] px-5 text-xs font-semibold tracking-wide text-[#FAF8F4] shadow-[0_8px_20px_rgba(44,31,23,0.16)] transition hover:bg-[#1e1510]"
				>
					+ Add Memory Item
				</button>
			</div>
		</div>

		{#if form?.error}
			<div
				role="alert"
				class="flex items-center gap-2.5 rounded-2xl border border-[#C77D72]/35 bg-[#F7E6E3] px-4 py-3 text-xs font-medium text-[#8C3B32]"
			>
				<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C04C3E]"></span>
				<span>{form.error}</span>
			</div>
		{/if}

		<!-- Search & Filter Bar -->
		<div class="flex flex-wrap items-center gap-2.5">
			<input
				type="search"
				bind:value={searchQuery}
				on:input={() => (page = 1)}
				placeholder="Search name, slug, kicker, spec..."
				class="h-11 min-w-[240px] flex-1 rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4]/90 px-5 text-sm text-[#2c1f17] placeholder-[#2c1f17]/40 outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
			/>
			<select
				bind:value={categoryFilter}
				on:change={() => (page = 1)}
				class="h-11 cursor-pointer rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4]/90 px-4 text-xs font-semibold text-[#2c1f17] outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
			>
				<option value="all">All Categories</option>
				<option value="frames">Frames</option>
				<option value="albums">Albums</option>
				<option value="brochures">Brochures</option>
			</select>
		</div>

		<!-- Table -->
		<div
			class="overflow-x-auto rounded-[28px] border border-[#2c1f17]/10 bg-[#FAF8F4]/90 shadow-[0_20px_50px_rgba(44,31,23,0.06)] backdrop-blur-xl"
		>
			<table class="w-full text-left text-sm">
				<thead
					class="border-b border-[#2c1f17]/10 bg-[#F5F2EC]/80 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#2c1f17]/60"
				>
					<tr>
						<th class="px-5 py-3.5">Memory Item</th>
						<th class="px-5 py-3.5">Category / Badge</th>
						<th class="px-5 py-3.5">Price (₹)</th>
						<th class="px-5 py-3.5">Order / Status</th>
						<th class="px-5 py-3.5 text-right">Action</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-[#2c1f17]/8">
					{#each paginated as item (item.id)}
						<tr class="transition hover:bg-white/60">
							<td class="px-5 py-3.5">
								<div class="flex items-center gap-3.5">
									{#if item.image_url}
										<img
											src={item.image_url}
											alt={item.alt || item.name}
											loading="lazy"
											decoding="async"
											referrerpolicy="no-referrer"
											class="h-11 w-11 shrink-0 rounded-2xl border border-[#2c1f17]/10 bg-white object-cover"
										/>
									{:else}
										<div
											class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#2c1f17]/12 bg-[#E7C19E]/35 text-xs font-semibold text-[#2c1f17]"
										>
											{(item.name || 'TM').slice(0, 2).toUpperCase()}
										</div>
									{/if}
									<div>
										<a
											href={`/gifts/${encodeURIComponent(item.slug)}`}
											class="font-semibold text-[#2c1f17] no-underline hover:underline"
										>
											{item.name}
										</a>
										<div class="text-xs text-[#2c1f17]/55">
											/{item.slug}
											{#if item.gallery_urls?.length}
												· +{item.gallery_urls.length} gallery
											{/if}
										</div>
									</div>
								</div>
							</td>
							<td class="px-5 py-3.5 text-xs text-[#2c1f17]/75">
								<span class="font-medium capitalize text-[#2c1f17]">{item.category}</span>
								{#if item.badge}
									<span class="mx-1.5 text-[#2c1f17]/30">·</span>
									<span
										class="inline-flex rounded-full border border-[#2c1f17]/12 bg-[#E7C19E]/30 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase text-[#2c1f17]"
									>
										{item.badge}
									</span>
								{/if}
							</td>
							<td class="px-5 py-3.5 text-xs font-semibold text-[#2c1f17]">
								{formatINR(item.price_inr)}
							</td>
							<td class="px-5 py-3.5 text-xs">
								<div class="inline-flex items-center gap-2">
									<span class="font-mono text-[#2c1f17]/60">#{item.sort_order}</span>
									<span
										class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium {item.is_active
											? 'border-[#4F8A5B]/25 bg-[#DCE6D8]/75 text-[#2c1f17]'
											: 'border-[#2c1f17]/12 bg-[#F5F2EC] text-[#2c1f17]/55'}"
									>
										<span
											class="h-1.5 w-1.5 rounded-full {item.is_active
												? 'bg-[#4F8A5B]'
												: 'bg-[#2c1f17]/35'}"
										></span>
										{item.is_active ? 'Active' : 'Hidden'}
									</span>
								</div>
							</td>
							<td class="px-5 py-3.5 text-right">
								<div class="inline-flex items-center justify-end gap-2">
									<button
										type="button"
										on:click={() => openEdit(item)}
										class="cursor-pointer rounded-full border border-[#2c1f17]/15 bg-white px-3.5 py-1.5 text-xs font-medium text-[#2c1f17] transition hover:bg-[#2c1f17] hover:text-[#FAF8F4]"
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
											class="cursor-pointer rounded-full border border-[#C77D72]/30 bg-[#F7E6E3]/80 px-3.5 py-1.5 text-xs font-medium text-[#8C3B32] transition hover:bg-[#F7E6E3]"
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

		<!-- Pagination -->
		<div class="flex flex-wrap items-center justify-between gap-3 text-xs text-[#2c1f17]/65">
			<span>Page {page} of {totalPages} ({filtered.length} total)</span>
			<div class="flex gap-2">
				<button
					type="button"
					disabled={page <= 1}
					on:click={() => (page -= 1)}
					class="cursor-pointer rounded-full border border-[#2c1f17]/15 bg-white/80 px-4 py-1.5 font-medium text-[#2c1f17] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
				>
					Previous
				</button>
				<button
					type="button"
					disabled={page >= totalPages}
					on:click={() => (page += 1)}
					class="cursor-pointer rounded-full border border-[#2c1f17]/15 bg-white/80 px-4 py-1.5 font-medium text-[#2c1f17] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
				>
					Next
				</button>
			</div>
		</div>
	</div>
</section>

{#if showCreate}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-[#2c1f17]/40 p-4 backdrop-blur-sm"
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
			class="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-[28px] border border-[#2c1f17]/12 bg-[#FAF8F4] p-6 text-[#2c1f17] shadow-[0_28px_70px_rgba(44,31,23,0.22)]"
		>
			<div class="flex items-center justify-between border-b border-[#2c1f17]/10 pb-3">
				<h2 class="font-serif text-2xl font-medium">Add Memory Item</h2>
				<button
					type="button"
					on:click={closeCreate}
					aria-label="Close modal"
					class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#2c1f17]/12 bg-white text-sm text-[#2c1f17]/70 transition hover:text-[#2c1f17]"
				>
					✕
				</button>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Name *</span>
					<input
						type="text"
						name="name"
						required
						bind:value={createForm.name}
						placeholder="e.g. Acrylic Frame · 12×18&quot;"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Slug (auto if blank)</span>
					<input
						type="text"
						name="slug"
						bind:value={createForm.slug}
						placeholder="acrylic-frame-12x18"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Category</span>
					<select
						name="category"
						bind:value={createForm.category}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					>
						<option value="frames">frames</option>
						<option value="albums">albums</option>
						<option value="brochures">brochures</option>
					</select>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Price (₹) *</span>
					<input
						type="number"
						name="price_inr"
						required
						min="1"
						bind:value={createForm.price_inr}
						placeholder="2499"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Kicker</span>
					<input
						type="text"
						name="kicker"
						bind:value={createForm.kicker}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Badge</span>
					<input
						type="text"
						name="badge"
						bind:value={createForm.badge}
						placeholder="MOST POPULAR"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Primary Image URL</span>
					<input
						type="url"
						name="image_url"
						bind:value={createForm.image_url}
						placeholder="https://..."
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Secondary / Gallery URLs</span>
					<input
						type="text"
						name="gallery_urls"
						bind:value={createForm.gallery_urls}
						placeholder="https://.../2.jpg, https://.../3.jpg"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
			</div>

			{#if createForm.image_url || createPreviewUrls.length > 0}
				<div class="flex flex-wrap items-center gap-3 rounded-2xl border border-[#2c1f17]/10 bg-white p-3">
					{#if createForm.image_url}
						<div class="flex flex-col items-center gap-1">
							<img
								src={createForm.image_url}
								alt="Primary preview"
								referrerpolicy="no-referrer"
								class="h-14 w-14 rounded-xl border-2 border-[#2c1f17] object-cover"
							/>
							<span class="text-[10px] font-semibold text-[#2c1f17]">Primary</span>
						</div>
					{/if}
					{#each createPreviewUrls as url, i}
						<div class="flex flex-col items-center gap-1">
							<img
								src={url}
								alt={`Gallery preview ${i + 1}`}
								referrerpolicy="no-referrer"
								class="h-14 w-14 rounded-xl border border-[#2c1f17]/15 object-cover"
							/>
							<span class="text-[10px] text-[#2c1f17]/60">#{i + 2}</span>
						</div>
					{/each}
				</div>
			{/if}

			<label class="block space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
				<span>Spec</span>
				<textarea
					name="spec"
					rows="2"
					bind:value={createForm.spec}
					placeholder="Wall-mount acrylic print with replaceable video link..."
					class="w-full rounded-2xl border border-[#2c1f17]/15 bg-white px-4 py-2.5 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
				></textarea>
			</label>

			<div class="grid gap-3 sm:grid-cols-3">
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Alt Text</span>
					<input
						type="text"
						name="alt"
						bind:value={createForm.alt}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Sort Order</span>
					<input
						type="number"
						name="sort_order"
						bind:value={createForm.sort_order}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="flex cursor-pointer items-center gap-2.5 pt-6 text-xs font-semibold text-[#2c1f17]">
					<input type="checkbox" name="is_active" bind:checked={createForm.is_active} class="h-4 w-4 accent-[#2c1f17]" />
					<span>Active in storefront</span>
				</label>
			</div>

			<div class="flex justify-end gap-2 pt-2">
				<button
					type="button"
					on:click={closeCreate}
					class="cursor-pointer rounded-full border border-[#2c1f17]/15 bg-white px-5 py-2 text-xs font-medium text-[#2c1f17] transition hover:bg-[#F5F2EC]"
				>
					Cancel
				</button>
				<button
					type="submit"
					class="cursor-pointer rounded-full bg-[#2c1f17] px-6 py-2 text-xs font-semibold text-[#FAF8F4] transition hover:bg-[#1e1510]"
				>
					Create Item
				</button>
			</div>
		</form>
	</div>
{/if}

{#if editingMemory}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-[#2c1f17]/40 p-4 backdrop-blur-sm"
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
			class="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-[28px] border border-[#2c1f17]/12 bg-[#FAF8F4] p-6 text-[#2c1f17] shadow-[0_28px_70px_rgba(44,31,23,0.22)]"
		>
			<input type="hidden" name="id" value={editForm.id} />

			<div class="flex items-center justify-between border-b border-[#2c1f17]/10 pb-3">
				<h2 class="font-serif text-2xl font-medium">Edit Memory Item</h2>
				<button
					type="button"
					on:click={closeEdit}
					aria-label="Close modal"
					class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#2c1f17]/12 bg-white text-sm text-[#2c1f17]/70 transition hover:text-[#2c1f17]"
				>
					✕
				</button>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Name *</span>
					<input
						type="text"
						name="name"
						required
						bind:value={editForm.name}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Slug *</span>
					<input
						type="text"
						name="slug"
						required
						bind:value={editForm.slug}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Category</span>
					<select
						name="category"
						bind:value={editForm.category}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					>
						<option value="frames">frames</option>
						<option value="albums">albums</option>
						<option value="brochures">brochures</option>
					</select>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Price (₹) *</span>
					<input
						type="number"
						name="price_inr"
						required
						min="1"
						bind:value={editForm.price_inr}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Kicker</span>
					<input
						type="text"
						name="kicker"
						bind:value={editForm.kicker}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Badge</span>
					<input
						type="text"
						name="badge"
						bind:value={editForm.badge}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Primary Image URL</span>
					<input
						type="url"
						name="image_url"
						bind:value={editForm.image_url}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Secondary / Gallery URLs</span>
					<input
						type="text"
						name="gallery_urls"
						bind:value={editForm.gallery_urls}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
			</div>

			{#if editForm.image_url || editPreviewUrls.length > 0}
				<div class="flex flex-wrap items-center gap-3 rounded-2xl border border-[#2c1f17]/10 bg-white p-3">
					{#if editForm.image_url}
						<div class="flex flex-col items-center gap-1">
							<img
								src={editForm.image_url}
								alt="Primary preview"
								referrerpolicy="no-referrer"
								class="h-14 w-14 rounded-xl border-2 border-[#2c1f17] object-cover"
							/>
							<span class="text-[10px] font-semibold text-[#2c1f17]">Primary</span>
						</div>
					{/if}
					{#each editPreviewUrls as url, i}
						<div class="flex flex-col items-center gap-1">
							<img
								src={url}
								alt={`Gallery preview ${i + 1}`}
								referrerpolicy="no-referrer"
								class="h-14 w-14 rounded-xl border border-[#2c1f17]/15 object-cover"
							/>
							<span class="text-[10px] text-[#2c1f17]/60">#{i + 2}</span>
						</div>
					{/each}
				</div>
			{/if}

			<label class="block space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
				<span>Spec</span>
				<textarea
					name="spec"
					rows="2"
					bind:value={editForm.spec}
					class="w-full rounded-2xl border border-[#2c1f17]/15 bg-white px-4 py-2.5 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
				></textarea>
			</label>

			<div class="grid gap-3 sm:grid-cols-3">
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Alt Text</span>
					<input
						type="text"
						name="alt"
						bind:value={editForm.alt}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Sort Order</span>
					<input
						type="number"
						name="sort_order"
						bind:value={editForm.sort_order}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="flex cursor-pointer items-center gap-2.5 pt-6 text-xs font-semibold text-[#2c1f17]">
					<input type="checkbox" name="is_active" bind:checked={editForm.is_active} class="h-4 w-4 accent-[#2c1f17]" />
					<span>Active in storefront</span>
				</label>
			</div>

			<div class="flex justify-end gap-2 pt-2">
				<button
					type="button"
					on:click={closeEdit}
					class="cursor-pointer rounded-full border border-[#2c1f17]/15 bg-white px-5 py-2 text-xs font-medium text-[#2c1f17] transition hover:bg-[#F5F2EC]"
				>
					Cancel
				</button>
				<button
					type="submit"
					class="cursor-pointer rounded-full bg-[#2c1f17] px-6 py-2 text-xs font-semibold text-[#FAF8F4] transition hover:bg-[#1e1510]"
				>
					Update Item
				</button>
			</div>
		</form>
	</div>
{/if}