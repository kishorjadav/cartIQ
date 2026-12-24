<script>
	import { enhance } from '$app/forms';

	export let data;
	export let form;

	let searchQuery = '';
	let page = 1;
	const pageSize = 10;

	const AVAILABILITY_OPTIONS = [
		{ value: 'BOTH', label: 'Both (IN & US)', badge: 'IN + US' },
		{ value: 'IN_ONLY', label: 'India Only', badge: 'IN only' },
		{ value: 'US_ONLY', label: 'US Only', badge: 'US only' }
	];

	function inferAvailability(product) {
		const raw = String(product?.availability || '').toUpperCase();
		if (raw === 'BOTH' || raw === 'IN_ONLY' || raw === 'US_ONLY') return raw;
		const hasIN = product?.offers?.IN?.price != null || Boolean(product?.offers?.IN?.amazon_url);
		const hasUS = product?.offers?.US?.price != null || Boolean(product?.offers?.US?.amazon_url);
		if (hasIN && hasUS) return 'BOTH';
		if (hasUS) return 'US_ONLY';
		return 'IN_ONLY';
	}

	function availabilityBadge(product) {
		const mode = inferAvailability(product);
		return AVAILABILITY_OPTIONS.find((o) => o.value === mode)?.badge ?? 'IN + US';
	}

	let showCreate = false;
	let createForm = {
		title: '',
		brand: '',
		slug: '',
		category_id: '',
		image_url: '',
		gallery_urls: '',
		summary: '',
		description: '',
		skin_types: '',
		concerns: '',
		actives: '',
		benefits: '',
		availability: 'BOTH',
		in_price: '',
		in_url: '',
		in_asin: '',
		us_price: '',
		us_url: '',
		us_asin: ''
	};

	let editingProduct = null;
	let editForm = {
		id: '',
		title: '',
		brand: '',
		slug: '',
		category_id: '',
		image_url: '',
		gallery_urls: '',
		summary: '',
		description: '',
		skin_types: '',
		concerns: '',
		actives: '',
		benefits: '',
		availability: 'BOTH',
		in_price: '',
		in_url: '',
		in_asin: '',
		us_price: '',
		us_url: '',
		us_asin: ''
	};

	$: categories = Array.isArray(data?.categories) ? data.categories : [];
	$: products = Array.isArray(data?.products) ? data.products : [];

	$: filtered = products.filter((p) => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return true;
		const benefitsText = Array.isArray(p.benefits) ? p.benefits.join(' ') : p.benefits_text || '';
		return `${p.title || ''} ${p.brand || ''} ${p.category_name || ''} ${p.summary || ''} ${p.description || ''} ${benefitsText} ${p.availability || ''}`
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

	$: createShowIN = createForm.availability === 'BOTH' || createForm.availability === 'IN_ONLY';
	$: createShowUS = createForm.availability === 'BOTH' || createForm.availability === 'US_ONLY';

	$: editShowIN = editForm.availability === 'BOTH' || editForm.availability === 'IN_ONLY';
	$: editShowUS = editForm.availability === 'BOTH' || editForm.availability === 'US_ONLY';

	function setCreateAvailability(mode) {
		createForm.availability = mode;
		if (mode === 'IN_ONLY') {
			createForm.us_price = '';
			createForm.us_url = '';
			createForm.us_asin = '';
		} else if (mode === 'US_ONLY') {
			createForm.in_price = '';
			createForm.in_url = '';
			createForm.in_asin = '';
		}
	}

	function setEditAvailability(mode) {
		editForm.availability = mode;
		if (mode === 'IN_ONLY') {
			editForm.us_price = '';
			editForm.us_url = '';
			editForm.us_asin = '';
		} else if (mode === 'US_ONLY') {
			editForm.in_price = '';
			editForm.in_url = '';
			editForm.in_asin = '';
		}
	}

	function openCreate() {
		createForm = {
			title: '',
			brand: '',
			slug: '',
			category_id: '',
			image_url: '',
			gallery_urls: '',
			summary: '',
			description: '',
			skin_types: '',
			concerns: '',
			actives: '',
			benefits: '',
			availability: 'BOTH',
			in_price: '',
			in_url: '',
			in_asin: '',
			us_price: '',
			us_url: '',
			us_asin: ''
		};
		showCreate = true;
	}

	function closeCreate() {
		showCreate = false;
	}

	function openEdit(product) {
		editingProduct = product;
		const benefitsHydrated =
			product.benefits_text ??
			(Array.isArray(product.benefits) ? product.benefits.join('\n') : '');
		editForm = {
			id: product.id,
			title: product.title || '',
			brand: product.brand || '',
			slug: product.slug || '',
			category_id: product.category_id ?? '',
			image_url: product.image_url || '',
			gallery_urls: product.gallery_urls_text || '',
			summary: product.summary || '',
			description: product.description || '',
			skin_types: product.skin_types_text || '',
			concerns: product.concerns_text || '',
			actives: product.actives_text || '',
			benefits: benefitsHydrated,
			availability: inferAvailability(product),
			in_price: product.offers?.IN?.price ?? '',
			in_url: product.offers?.IN?.amazon_url ?? '',
			in_asin: product.offers?.IN?.asin ?? '',
			us_price: product.offers?.US?.price ?? '',
			us_url: product.offers?.US?.amazon_url ?? '',
			us_asin: product.offers?.US?.asin ?? ''
		};
	}

	function closeEdit() {
		editingProduct = null;
	}
</script>

<section class="mx-auto my-8 w-[min(1180px,calc(100%-1.5rem))] space-y-5">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-2xl font-black text-[#eef4ec]">Manage Products</h1>
			<p class="text-xs text-[#9eb09b]">Connected to Neon Postgres · {products.length} total</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<a
				href="/admin/gifts"
				class="inline-flex h-10 items-center rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 text-xs font-medium text-emerald-100 no-underline transition hover:bg-emerald-500/20"
			>
				Gifts
			</a>
			<a
				href="/admin/keyword-builder"
				class="inline-flex h-10 items-center rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 text-xs font-medium text-emerald-100 no-underline transition hover:bg-emerald-500/20"
			>
				Keyword Search
			</a>
			<a
				href="/admin/carasol-management"
				class="inline-flex h-10 items-center rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 text-xs font-medium text-emerald-100 no-underline transition hover:bg-emerald-500/20"
			>
				Carasol
			</a>
			<button
				type="button"
				on:click={openCreate}
				class="rounded-full px-4 py-2 text-xs font-extrabold"
				style="background: #8bc27a; color: #0f1510; cursor: pointer;"
			>
				+ Add Product
			</button>
			<a
				href="/admin/categories"
				class="inline-flex h-10 items-center rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 text-xs font-medium text-emerald-100 no-underline transition hover:bg-emerald-500/20"
			>
				Categories &amp; Sub-Categories →
			</a>
			<form method="POST" action="/admin/logout">
				<button
					type="submit"
					class="inline-flex h-10 items-center rounded-full border border-rose-400/30 bg-rose-500/10 px-4 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
				>
					Logout
				</button>
			</form>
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
			placeholder="Search title, brand, summary, description, benefits..."
			class="min-w-[240px] flex-1 rounded-2xl px-4 py-2.5 text-sm text-[#eef4ec] outline-none"
			style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.16);"
		/>
	</div>

	<div
		class="overflow-x-auto rounded-3xl"
		style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.14);"
	>
		<table class="w-full text-left text-sm">
			<thead style="background: #121a13; border-bottom: 1px solid rgba(216, 232, 210, 0.12);">
				<tr>
					<th class="px-4 py-3 text-xs font-bold text-[#9eb09b]">Product</th>
					<th class="px-4 py-3 text-xs font-bold text-[#9eb09b]">Category</th>
					<th class="px-4 py-3 text-xs font-bold text-[#9eb09b]">Regions</th>
					<th class="px-4 py-3 text-xs font-bold text-[#9eb09b]">IN / US Price</th>
					<th class="px-4 py-3 text-right text-xs font-bold text-[#9eb09b]">Action</th>
				</tr>
			</thead>
			<tbody>
				{#each paginated as product (product.id)}
					<tr style="border-bottom: 1px solid rgba(216, 232, 210, 0.07);">
						<td class="px-4 py-3">
							<div class="flex items-center gap-3">
								{#if product.image_url}
									<img
										src={product.image_url}
										alt={product.title}
										class="h-10 w-10 shrink-0 rounded-xl object-cover"
									/>
								{:else}
									<div
										class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-black text-[#8bc27a]"
										style="background: #0f1510;"
									>
										{(product.brand || product.title || 'C').slice(0, 2).toUpperCase()}
									</div>
								{/if}
								<div>
									<div class="font-bold text-[#eef4ec]">{product.title}</div>
									<div class="text-xs text-[#9eb09b]">
										{product.brand || '—'}
										{#if product.gallery_urls?.length}
											· +{product.gallery_urls.length} gallery
										{/if}
										{#if product.benefits?.length}
											· {product.benefits.length} benefits
										{/if}
									</div>
								</div>
							</div>
						</td>
						<td class="px-4 py-3 text-xs text-[#d8e8d2]">
							{product.parent_category_name ? `${product.parent_category_name} › ` : ''}
							{product.category_name || 'Uncategorized'}
						</td>
						<td class="px-4 py-3 text-xs">
							<span
								class="inline-flex rounded-full px-2.5 py-0.5 font-bold"
								style="background: rgba(139, 194, 122, 0.14); color: #b9e3ab; border: 1px solid rgba(139, 194, 122, 0.28);"
							>
								{availabilityBadge(product)}
							</span>
						</td>
						<td class="px-4 py-3 text-xs text-[#9eb09b]">
							IN: {product.offers?.IN?.price != null ? `₹${product.offers.IN.price}` : '—'} ·
							US: {product.offers?.US?.price != null ? `$${product.offers.US.price}` : '—'}
						</td>
						<td class="px-4 py-3 text-right">
							<div class="inline-flex items-center justify-end gap-2">
								<button
									type="button"
									on:click={() => openEdit(product)}
									class="rounded-full px-3.5 py-1.5 text-xs font-bold text-[#eef4ec]"
									style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.25); cursor: pointer;"
								>
									Edit
								</button>

								<form
									method="POST"
									action="?/delete"
									use:enhance={({ cancel }) => {
										if (!confirm(`Delete "${product.title}"?`)) {
											cancel();
											return;
										}
										return async ({ update }) => {
											await update();
											if (editingProduct?.id === product.id) closeEdit();
										};
									}}
									class="inline"
								>
									<input type="hidden" name="id" value={product.id} />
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
			class="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 space-y-4 text-[#eef4ec]"
			style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.2); box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);"
		>
			<input type="hidden" name="availability" value={createForm.availability} />

			<div class="flex items-center justify-between">
				<h2 class="text-lg font-extrabold">Add New Product</h2>
				<button type="button" on:click={closeCreate} aria-label="Close modal" class="text-base text-[#9eb09b]" style="cursor: pointer;">✕</button>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Product Title *</span>
					<input type="text" name="title" required bind:value={createForm.title} placeholder="e.g. Air Jordan 1 Retro High" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Brand</span>
					<input type="text" name="brand" bind:value={createForm.brand} placeholder="e.g. Nike" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Category / Sub-Category</span>
					<select name="category_id" bind:value={createForm.category_id} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);">
						<option value="">Uncategorized</option>
						{#each categories as cat (cat.id)}
							<option value={cat.id}>{cat.parent_name ? `${cat.parent_name} › ${cat.name}` : cat.name}</option>
						{/each}
					</select>
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Slug (auto if blank)</span>
					<input type="text" name="slug" bind:value={createForm.slug} placeholder="e.g. air-jordan-1-retro-high" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Primary Image URL</span>
					<input type="url" name="image_url" bind:value={createForm.image_url} placeholder="https://m.media-amazon.com/images/..." class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Secondary / Gallery Image URLs</span>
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
				<span>Summary</span>
				<textarea name="summary" rows="2" bind:value={createForm.summary} placeholder="Short description shown on cards and product detail" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);"></textarea>
			</label>

			<label class="block space-y-1 text-xs font-bold text-[#d8e8d2]">
				<span>Description <span class="font-normal text-[#9eb09b]">(optional)</span></span>
				<textarea name="description" rows="3" bind:value={createForm.description} placeholder="Full product overview, how to use, texture notes..." class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);"></textarea>
			</label>

			<div class="grid gap-3 sm:grid-cols-3">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Skin / Fit Types</span>
					<input type="text" name="skin_types" bind:value={createForm.skin_types} placeholder="oily, dry" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Concerns</span>
					<input type="text" name="concerns" bind:value={createForm.concerns} placeholder="acne, comfort" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Actives / Specs</span>
					<input type="text" name="actives" bind:value={createForm.actives} placeholder="niacinamide, leather" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
			</div>

			<label class="block space-y-1 text-xs font-bold text-[#d8e8d2]">
				<span>Benefits <span class="font-normal text-[#9eb09b]">(optional, comma or line separated)</span></span>
				<textarea name="benefits" rows="2" bind:value={createForm.benefits} placeholder="Unclogs pores, Controls excess sebum, Non-drying formula" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);"></textarea>
			</label>

			<div class="space-y-3 pt-3" style="border-top: 1px solid rgba(216, 232, 210, 0.14);">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="text-xs font-extrabold text-[#d8e8d2]">Market Availability</span>
					<div class="inline-flex rounded-xl p-1" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.18);">
						{#each AVAILABILITY_OPTIONS as opt}
							<button
								type="button"
								on:click={() => setCreateAvailability(opt.value)}
								class="rounded-lg px-3 py-1 text-xs font-bold transition"
								style={createForm.availability === opt.value
									? 'background: #8bc27a; color: #0f1510; cursor: pointer;'
									: 'color: #9eb09b; cursor: pointer;'}
							>
								{opt.label}
							</button>
						{/each}
					</div>
				</div>

				<div class="grid gap-4 sm:grid-cols-2">
					<fieldset disabled={!createShowIN} class="space-y-2 transition-opacity {!createShowIN ? 'opacity-40' : ''}">
						<legend class="text-xs font-extrabold text-[#8bc27a]">
							IN (Amazon.in) {!createShowIN ? '· Disabled' : ''}
						</legend>
						<input type="number" step="0.01" name="in_price" bind:value={createForm.in_price} placeholder="Price (₹)" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
						<input type="url" name="in_url" bind:value={createForm.in_url} placeholder="https://www.amazon.in/dp/..." class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
						<input type="text" name="in_asin" bind:value={createForm.in_asin} placeholder="ASIN (IN)" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
					</fieldset>
					<fieldset disabled={!createShowUS} class="space-y-2 transition-opacity {!createShowUS ? 'opacity-40' : ''}">
						<legend class="text-xs font-extrabold text-[#8bc27a]">
							US (Amazon.com) {!createShowUS ? '· Disabled' : ''}
						</legend>
						<input type="number" step="0.01" name="us_price" bind:value={createForm.us_price} placeholder="Price ($)" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
						<input type="url" name="us_url" bind:value={createForm.us_url} placeholder="https://www.amazon.com/dp/..." class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
						<input type="text" name="us_asin" bind:value={createForm.us_asin} placeholder="ASIN (US)" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
					</fieldset>
				</div>
			</div>

			<div class="flex justify-end gap-2 pt-2">
				<button type="button" on:click={closeCreate} class="rounded-full px-4 py-2 text-xs font-bold text-[#eef4ec]" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.22); cursor: pointer;">Cancel</button>
				<button type="submit" class="rounded-full px-5 py-2 text-xs font-extrabold" style="background: #8bc27a; color: #0f1510; cursor: pointer;">Create Product</button>
			</div>
		</form>
	</div>
{/if}

{#if editingProduct}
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
			class="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 space-y-4 text-[#eef4ec]"
			style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.2); box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);"
		>
			<input type="hidden" name="id" value={editForm.id} />
			<input type="hidden" name="availability" value={editForm.availability} />

			<div class="flex items-center justify-between">
				<h2 class="text-lg font-extrabold">Edit Product</h2>
				<button type="button" on:click={closeEdit} aria-label="Close modal" class="text-base text-[#9eb09b]" style="cursor: pointer;">✕</button>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Product Title</span>
					<input type="text" name="title" required bind:value={editForm.title} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Brand</span>
					<input type="text" name="brand" bind:value={editForm.brand} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Category / Sub-Category</span>
					<select name="category_id" bind:value={editForm.category_id} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);">
						<option value="">Uncategorized</option>
						{#each categories as cat (cat.id)}
							<option value={cat.id}>{cat.parent_name ? `${cat.parent_name} › ${cat.name}` : cat.name}</option>
						{/each}
					</select>
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>URL Slug</span>
					<input type="text" name="slug" bind:value={editForm.slug} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Primary Image URL</span>
					<input type="url" name="image_url" bind:value={editForm.image_url} placeholder="https://m.media-amazon.com/images/..." class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Secondary / Gallery Image URLs</span>
					<input type="text" name="gallery_urls" bind:value={editForm.gallery_urls} placeholder="https://.../2.jpg, https://.../3.jpg" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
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
				<span>Summary</span>
				<textarea name="summary" rows="2" bind:value={editForm.summary} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);"></textarea>
			</label>

			<label class="block space-y-1 text-xs font-bold text-[#d8e8d2]">
				<span>Description <span class="font-normal text-[#9eb09b]">(optional)</span></span>
				<textarea name="description" rows="3" bind:value={editForm.description} placeholder="Full product overview, how to use, texture notes..." class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);"></textarea>
			</label>

			<div class="grid gap-3 sm:grid-cols-3">
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Skin / Fit Types</span>
					<input type="text" name="skin_types" bind:value={editForm.skin_types} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Concerns</span>
					<input type="text" name="concerns" bind:value={editForm.concerns} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
				<label class="space-y-1 text-xs font-bold text-[#d8e8d2]">
					<span>Actives / Specs</span>
					<input type="text" name="actives" bind:value={editForm.actives} class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
				</label>
			</div>

			<label class="block space-y-1 text-xs font-bold text-[#d8e8d2]">
				<span>Benefits <span class="font-normal text-[#9eb09b]">(optional, comma or line separated)</span></span>
				<textarea name="benefits" rows="2" bind:value={editForm.benefits} placeholder="Unclogs pores, Controls excess sebum, Non-drying formula" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);"></textarea>
			</label>

			<div class="space-y-3 pt-3" style="border-top: 1px solid rgba(216, 232, 210, 0.14);">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="text-xs font-extrabold text-[#d8e8d2]">Market Availability</span>
					<div class="inline-flex rounded-xl p-1" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.18);">
						{#each AVAILABILITY_OPTIONS as opt}
							<button
								type="button"
								on:click={() => setEditAvailability(opt.value)}
								class="rounded-lg px-3 py-1 text-xs font-bold transition"
								style={editForm.availability === opt.value
									? 'background: #8bc27a; color: #0f1510; cursor: pointer;'
									: 'color: #9eb09b; cursor: pointer;'}
							>
								{opt.label}
							</button>
						{/each}
					</div>
				</div>

				<div class="grid gap-4 sm:grid-cols-2">
					<fieldset disabled={!editShowIN} class="space-y-2 transition-opacity {!editShowIN ? 'opacity-40' : ''}">
						<legend class="text-xs font-extrabold text-[#8bc27a]">
							IN (Amazon.in) {!editShowIN ? '· Disabled' : ''}
						</legend>
						<input type="number" step="0.01" name="in_price" bind:value={editForm.in_price} placeholder="Price (₹)" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
						<input type="url" name="in_url" bind:value={editForm.in_url} placeholder="https://www.amazon.in/dp/..." class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
						<input type="text" name="in_asin" bind:value={editForm.in_asin} placeholder="ASIN (IN)" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
					</fieldset>
					<fieldset disabled={!editShowUS} class="space-y-2 transition-opacity {!editShowUS ? 'opacity-40' : ''}">
						<legend class="text-xs font-extrabold text-[#8bc27a]">
							US (Amazon.com) {!editShowUS ? '· Disabled' : ''}
						</legend>
						<input type="number" step="0.01" name="us_price" bind:value={editForm.us_price} placeholder="Price ($)" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
						<input type="url" name="us_url" bind:value={editForm.us_url} placeholder="https://www.amazon.com/dp/..." class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
						<input type="text" name="us_asin" bind:value={editForm.us_asin} placeholder="ASIN (US)" class="w-full rounded-xl px-3.5 py-2 text-sm text-[#eef4ec] outline-none" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.2);" />
					</fieldset>
				</div>
			</div>

			<div class="flex justify-end gap-2 pt-2">
				<button type="button" on:click={closeEdit} class="rounded-full px-4 py-2 text-xs font-bold text-[#eef4ec]" style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.22); cursor: pointer;">Cancel</button>
				<button type="submit" class="rounded-full px-5 py-2 text-xs font-extrabold" style="background: #8bc27a; color: #0f1510; cursor: pointer;">Update Product</button>
			</div>
		</form>
	</div>
{/if}