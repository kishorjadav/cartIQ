<script>
	import { enhance } from '$app/forms';

	export let data;
	export let form;

	const DRIVE_FALLBACK_IMAGE =
		'/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png';

	let searchQuery = '';
	let page = 1;
	const pageSize = 10;

	const AVAILABILITY_OPTIONS = [
		{ value: 'BOTH', label: 'Both (IN & US)', badge: 'IN + US' },
		{ value: 'IN_ONLY', label: 'India Only', badge: 'IN only' },
		{ value: 'US_ONLY', label: 'US Only', badge: 'US only' }
	];

	function extractDriveId(url) {
		if (!url || typeof url !== 'string') return null;
		const trimmed = url.trim();
		const patterns = [
			/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
			/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
			/drive\.google\.com\/uc\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/,
			/drive\.google\.com\/thumbnail\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/,
			/docs\.google\.com\/uc\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/
		];
		for (const re of patterns) {
			const match = trimmed.match(re);
			if (match?.[1]) return match[1];
		}
		return null;
	}

	function toDrivePreviewUrl(rawUrl) {
		if (!rawUrl || typeof rawUrl !== 'string') return '';
		const trimmed = rawUrl.trim();
		if (!trimmed) return '';
		const id = extractDriveId(trimmed);
		return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w1200` : trimmed;
	}

	function handlePreviewError(e, rawUrl) {
		const el = e.currentTarget;
		const id = extractDriveId(rawUrl || el.src);
		if (id && !el.dataset.ucTried) {
			el.dataset.ucTried = '1';
			el.src = `https://drive.google.com/uc?export=view&id=${id}`;
			return;
		}
		if (!el.dataset.fallbackApplied) {
			el.dataset.fallbackApplied = '1';
			el.src = DRIVE_FALLBACK_IMAGE;
		}
	}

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

<section
	class="relative min-h-screen w-full overflow-x-hidden px-4 py-8 text-[#2c1f17] sm:px-6 sm:py-10"
	style="background: radial-gradient(circle at 12% 8%, #F4D5B8 0%, transparent 42%), radial-gradient(circle at 88% 92%, #DCE6D8 0%, transparent 44%), #F5F2EC;"
>
	<div class="relative z-10 mx-auto w-[min(1180px,100%)] space-y-6">
		<!-- Header & Actions -->
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<div class="mb-2 inline-flex items-center gap-2 rounded-full border border-[#2c1f17]/12 bg-white/75 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#2c1f17]/75">
					<span class="h-1.5 w-1.5 rounded-full bg-[#4F8A5B]"></span>
					Catalog Console
				</div>
				<h1 class="font-serif text-3xl font-medium tracking-tight text-[#2c1f17] sm:text-4xl">
					Manage Products
				</h1>
				<p class="mt-1 text-xs font-medium tracking-wide text-[#2c1f17]/60">
					Connected to Neon Postgres · {products.length} total
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<a
					href="/admin/gifts"
					class="inline-flex h-10 items-center rounded-full border border-[#2c1f17]/15 bg-white/75 px-4 text-xs font-medium text-[#2c1f17]/80 no-underline transition hover:bg-white hover:text-[#2c1f17]"
				>
					Gifts
				</a>
				<a
					href="/admin/keyword-builder"
					class="inline-flex h-10 items-center rounded-full border border-[#2c1f17]/15 bg-white/75 px-4 text-xs font-medium text-[#2c1f17]/80 no-underline transition hover:bg-white hover:text-[#2c1f17]"
				>
					Keyword Search
				</a>
				<a
					href="/admin/carasol-management"
					class="inline-flex h-10 items-center rounded-full border border-[#2c1f17]/15 bg-white/75 px-4 text-xs font-medium text-[#2c1f17]/80 no-underline transition hover:bg-white hover:text-[#2c1f17]"
				>
					Carasol
				</a>
				<a
					href="/admin/categories"
					class="inline-flex h-10 items-center rounded-full border border-[#2c1f17]/15 bg-white/75 px-4 text-xs font-medium text-[#2c1f17]/80 no-underline transition hover:bg-white hover:text-[#2c1f17]"
				>
					Categories &amp; Sub-Categories →
				</a>
				<button
					type="button"
					on:click={openCreate}
					class="inline-flex h-10 cursor-pointer items-center rounded-full bg-[#2c1f17] px-5 text-xs font-semibold tracking-wide text-[#FAF8F4] shadow-[0_8px_20px_rgba(44,31,23,0.16)] transition hover:bg-[#1e1510]"
				>
					+ Add Product
				</button>
				<form method="POST" action="/admin/logout">
					<button
						type="submit"
						class="inline-flex h-10 cursor-pointer items-center rounded-full border border-[#C77D72]/35 bg-[#F7E6E3]/80 px-4 text-xs font-medium text-[#8C3B32] transition hover:bg-[#F7E6E3]"
					>
						Logout
					</button>
				</form>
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

		<!-- Search Bar -->
		<div class="flex flex-wrap items-center gap-2">
			<input
				type="search"
				bind:value={searchQuery}
				on:input={() => (page = 1)}
				placeholder="Search title, brand, summary, description, benefits..."
				class="h-11 min-w-[240px] flex-1 rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4]/90 px-5 text-sm text-[#2c1f17] placeholder-[#2c1f17]/40 outline-none transition focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
			/>
		</div>

		<!-- Products Table -->
		<div
			class="overflow-x-auto rounded-[28px] border border-[#2c1f17]/10 bg-[#FAF8F4]/90 shadow-[0_20px_50px_rgba(44,31,23,0.06)] backdrop-blur-xl"
		>
			<table class="w-full text-left text-sm">
				<thead
					class="border-b border-[#2c1f17]/10 bg-[#F5F2EC]/80 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#2c1f17]/60"
				>
					<tr>
						<th class="px-5 py-3.5">Product</th>
						<th class="px-5 py-3.5">Category</th>
						<th class="px-5 py-3.5">Regions</th>
						<th class="px-5 py-3.5">IN / US Price</th>
						<th class="px-5 py-3.5 text-right">Action</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-[#2c1f17]/8">
					{#each paginated as product (product.id)}
						<tr class="transition hover:bg-white/60">
							<td class="px-5 py-3.5">
								<div class="flex items-center gap-3.5">
									{#if product.image_url}
										<img
											src={toDrivePreviewUrl(product.image_url)}
											alt={product.title}
											loading="lazy"
											decoding="async"
											referrerpolicy="no-referrer"
											on:error={(e) => handlePreviewError(e, product.image_url)}
											class="h-11 w-11 shrink-0 rounded-2xl border border-[#2c1f17]/10 bg-white object-cover"
										/>
									{:else}
										<div
											class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#2c1f17]/12 bg-[#E7C19E]/35 text-xs font-semibold text-[#2c1f17]"
										>
											{(product.brand || product.title || 'C').slice(0, 2).toUpperCase()}
										</div>
									{/if}
									<div>
										<div class="font-semibold text-[#2c1f17]">{product.title}</div>
										<div class="text-xs text-[#2c1f17]/55">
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
							<td class="px-5 py-3.5 text-xs text-[#2c1f17]/75">
								{product.parent_category_name ? `${product.parent_category_name} › ` : ''}
								{product.category_name || 'Uncategorized'}
							</td>
							<td class="px-5 py-3.5 text-xs">
								<span
									class="inline-flex rounded-full border border-[#2c1f17]/12 bg-[#DCE6D8]/70 px-3 py-0.5 text-[11px] font-medium text-[#2c1f17]"
								>
									{availabilityBadge(product)}
								</span>
							</td>
							<td class="px-5 py-3.5 text-xs text-[#2c1f17]/70">
								IN: {product.offers?.IN?.price != null ? `₹${product.offers.IN.price}` : '—'} ·
								US: {product.offers?.US?.price != null ? `$${product.offers.US.price}` : '—'}
							</td>
							<td class="px-5 py-3.5 text-right">
								<div class="inline-flex items-center justify-end gap-2">
									<button
										type="button"
										on:click={() => openEdit(product)}
										class="cursor-pointer rounded-full border border-[#2c1f17]/15 bg-white px-3.5 py-1.5 text-xs font-medium text-[#2c1f17] transition hover:bg-[#2c1f17] hover:text-[#FAF8F4]"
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
		class="fixed inset-0 z-50 mt-32 flex items-center justify-center bg-[#2c1f17]/40 p-4 backdrop-blur-sm"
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
			<input type="hidden" name="availability" value={createForm.availability} />

			<div class="flex items-center justify-between border-b border-[#2c1f17]/10 pb-3">
				<h2 class="font-serif text-2xl font-medium">Add New Product</h2>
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
					<span>Product Title *</span>
					<input
						type="text"
						name="title"
						required
						bind:value={createForm.title}
						placeholder="e.g. Air Jordan 1 Retro High"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Brand</span>
					<input
						type="text"
						name="brand"
						bind:value={createForm.brand}
						placeholder="e.g. Nike"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Category / Sub-Category</span>
					<select
						name="category_id"
						bind:value={createForm.category_id}
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					>
						<option value="">Uncategorized</option>
						{#each categories as cat (cat.id)}
							<option value={cat.id}>{cat.parent_name ? `${cat.parent_name} › ${cat.name}` : cat.name}</option>
						{/each}
					</select>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Slug (auto if blank)</span>
					<input
						type="text"
						name="slug"
						bind:value={createForm.slug}
						placeholder="e.g. air-jordan-1-retro-high"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Primary Image URL (Drive / Direct)</span>
					<input
						type="text"
						name="image_url"
						bind:value={createForm.image_url}
						placeholder="https://drive.google.com/file/d/... or https://..."
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Secondary / Gallery Image URLs</span>
					<input
						type="text"
						name="gallery_urls"
						bind:value={createForm.gallery_urls}
						placeholder="https://drive.google.com/file/d/..., https://.../3.jpg"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
			</div>

			{#if createForm.image_url || createPreviewUrls.length > 0}
				<div class="flex flex-wrap items-center gap-3 rounded-2xl border border-[#2c1f17]/10 bg-white p-3">
					{#if createForm.image_url}
						<div class="flex flex-col items-center gap-1">
							<img
								src={toDrivePreviewUrl(createForm.image_url)}
								alt="Primary preview"
								referrerpolicy="no-referrer"
								on:error={(e) => handlePreviewError(e, createForm.image_url)}
								class="h-14 w-14 rounded-xl border-2 border-[#2c1f17] object-cover"
							/>
							<span class="text-[10px] font-semibold text-[#2c1f17]">Primary</span>
						</div>
					{/if}
					{#each createPreviewUrls as url, i}
						<div class="flex flex-col items-center gap-1">
							<img
								src={toDrivePreviewUrl(url)}
								alt={`Gallery preview ${i + 1}`}
								referrerpolicy="no-referrer"
								on:error={(e) => handlePreviewError(e, url)}
								class="h-14 w-14 rounded-xl border border-[#2c1f17]/15 object-cover"
							/>
							<span class="text-[10px] text-[#2c1f17]/60">#{i + 2}</span>
						</div>
					{/each}
				</div>
			{/if}

			<label class="block space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
				<span>Summary</span>
				<textarea
					name="summary"
					rows="2"
					bind:value={createForm.summary}
					placeholder="Short description shown on cards and product detail"
					class="w-full rounded-2xl border border-[#2c1f17]/15 bg-white px-4 py-2.5 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
				></textarea>
			</label>

			<label class="block space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
				<span>Description <span class="font-normal normal-case text-[#2c1f17]/50">(optional)</span></span>
				<textarea
					name="description"
					rows="3"
					bind:value={createForm.description}
					placeholder="Full product overview, usage/care instructions, sizing, or material notes..."
					class="w-full rounded-2xl border border-[#2c1f17]/15 bg-white px-4 py-2.5 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
				></textarea>
			</label>

			<div class="grid gap-3 sm:grid-cols-3">
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Audience / Fit / Type</span>
					<input
						type="text"
						name="skin_types"
						bind:value={createForm.skin_types}
						placeholder="e.g. oily skin, slim fit, kids 3–6 yrs"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Use Case / Tags</span>
					<input
						type="text"
						name="concerns"
						bind:value={createForm.concerns}
						placeholder="e.g. acne, daily wear, gifting"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Materials / Key Specs</span>
					<input
						type="text"
						name="actives"
						bind:value={createForm.actives}
						placeholder="e.g. cotton, niacinamide, BPA-free"
						class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
					/>
				</label>
			</div>

			<label class="block space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
				<span>Key Highlights / Benefits <span class="font-normal normal-case text-[#2c1f17]/50">(optional, comma or line separated)</span></span>
				<textarea
					name="benefits"
					rows="2"
					bind:value={createForm.benefits}
					placeholder="e.g. Soft breathable fabric, Lightweight finish, Safe for toddlers"
					class="w-full rounded-2xl border border-[#2c1f17]/15 bg-white px-4 py-2.5 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"
				></textarea>
			</label>

			<div class="space-y-3 border-t border-[#2c1f17]/10 pt-4">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="text-xs font-semibold tracking-[0.12em] uppercase text-[#2c1f17]">Market Availability</span>
					<div class="inline-flex rounded-full border border-[#2c1f17]/12 bg-[#F5F2EC] p-1">
						{#each AVAILABILITY_OPTIONS as opt}
							<button
								type="button"
								on:click={() => setCreateAvailability(opt.value)}
								class="cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium transition {createForm.availability === opt.value
									? 'bg-[#2c1f17] text-[#FAF8F4]'
									: 'text-[#2c1f17]/65 hover:text-[#2c1f17]'}"
							>
								{opt.label}
							</button>
						{/each}
					</div>
				</div>

				<div class="grid gap-4 sm:grid-cols-2">
					<fieldset disabled={!createShowIN} class="space-y-2 rounded-2xl border border-[#2c1f17]/10 bg-white/80 p-3.5 transition-opacity {!createShowIN ? 'opacity-45' : ''}">
						<legend class="px-1 text-[11px] font-semibold tracking-wider uppercase text-[#2c1f17]">
							IN (Amazon.in) {!createShowIN ? '· Disabled' : ''}
						</legend>
						<input type="number" step="0.01" name="in_price" bind:value={createForm.in_price} placeholder="Price (₹)" class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
						<input type="url" name="in_url" bind:value={createForm.in_url} placeholder="https://www.amazon.in/dp/..." class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
						<input type="text" name="in_asin" bind:value={createForm.in_asin} placeholder="ASIN (IN)" class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
					</fieldset>
					<fieldset disabled={!createShowUS} class="space-y-2 rounded-2xl border border-[#2c1f17]/10 bg-white/80 p-3.5 transition-opacity {!createShowUS ? 'opacity-45' : ''}">
						<legend class="px-1 text-[11px] font-semibold tracking-wider uppercase text-[#2c1f17]">
							US (Amazon.com) {!createShowUS ? '· Disabled' : ''}
						</legend>
						<input type="number" step="0.01" name="us_price" bind:value={createForm.us_price} placeholder="Price ($)" class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
						<input type="url" name="us_url" bind:value={createForm.us_url} placeholder="https://www.amazon.com/dp/..." class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
						<input type="text" name="us_asin" bind:value={createForm.us_asin} placeholder="ASIN (US)" class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
					</fieldset>
				</div>
			</div>

			<div class="flex justify-end gap-2 pt-2">
				<button type="button" on:click={closeCreate} class="cursor-pointer rounded-full border border-[#2c1f17]/15 bg-white px-5 py-2 text-xs font-medium text-[#2c1f17] transition hover:bg-[#F5F2EC]">Cancel</button>
				<button type="submit" class="cursor-pointer rounded-full bg-[#2c1f17] px-6 py-2 text-xs font-semibold text-[#FAF8F4] transition hover:bg-[#1e1510]">Create Product</button>
			</div>
		</form>
	</div>
{/if}

{#if editingProduct}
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
			<input type="hidden" name="availability" value={editForm.availability} />

			<div class="flex items-center justify-between border-b border-[#2c1f17]/10 pb-3">
				<h2 class="font-serif text-2xl font-medium">Edit Product</h2>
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
					<span>Product Title</span>
					<input type="text" name="title" required bind:value={editForm.title} class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45" />
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Brand</span>
					<input type="text" name="brand" bind:value={editForm.brand} class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45" />
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Category / Sub-Category</span>
					<select name="category_id" bind:value={editForm.category_id} class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45">
						<option value="">Uncategorized</option>
						{#each categories as cat (cat.id)}
							<option value={cat.id}>{cat.parent_name ? `${cat.parent_name} › ${cat.name}` : cat.name}</option>
						{/each}
					</select>
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>URL Slug</span>
					<input type="text" name="slug" bind:value={editForm.slug} class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45" />
				</label>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Primary Image URL (Drive / Direct)</span>
					<input type="text" name="image_url" bind:value={editForm.image_url} placeholder="https://drive.google.com/file/d/... or https://..." class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45" />
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Secondary / Gallery Image URLs</span>
					<input type="text" name="gallery_urls" bind:value={editForm.gallery_urls} placeholder="https://drive.google.com/file/d/..., https://.../3.jpg" class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45" />
				</label>
			</div>

			{#if editForm.image_url || editPreviewUrls.length > 0}
				<div class="flex flex-wrap items-center gap-3 rounded-2xl border border-[#2c1f17]/10 bg-white p-3">
					{#if editForm.image_url}
						<div class="flex flex-col items-center gap-1">
							<img
								src={toDrivePreviewUrl(editForm.image_url)}
								alt="Primary preview"
								referrerpolicy="no-referrer"
								on:error={(e) => handlePreviewError(e, editForm.image_url)}
								class="h-14 w-14 rounded-xl border-2 border-[#2c1f17] object-cover"
							/>
							<span class="text-[10px] font-semibold text-[#2c1f17]">Primary</span>
						</div>
					{/if}
					{#each editPreviewUrls as url, i}
						<div class="flex flex-col items-center gap-1">
							<img
								src={toDrivePreviewUrl(url)}
								alt={`Gallery preview ${i + 1}`}
								referrerpolicy="no-referrer"
								on:error={(e) => handlePreviewError(e, url)}
								class="h-14 w-14 rounded-xl border border-[#2c1f17]/15 object-cover"
							/>
							<span class="text-[10px] text-[#2c1f17]/60">#{i + 2}</span>
						</div>
					{/each}
				</div>
			{/if}

			<label class="block space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
				<span>Summary</span>
				<textarea name="summary" rows="2" bind:value={editForm.summary} class="w-full rounded-2xl border border-[#2c1f17]/15 bg-white px-4 py-2.5 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"></textarea>
			</label>

			<label class="block space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
				<span>Description <span class="font-normal normal-case text-[#2c1f17]/50">(optional)</span></span>
				<textarea name="description" rows="3" bind:value={editForm.description} placeholder="Full product overview, usage/care instructions, sizing, or material notes..." class="w-full rounded-2xl border border-[#2c1f17]/15 bg-white px-4 py-2.5 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"></textarea>
			</label>

			<div class="grid gap-3 sm:grid-cols-3">
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Audience / Fit / Type</span>
					<input type="text" name="skin_types" bind:value={editForm.skin_types} placeholder="e.g. oily skin, slim fit, kids 3–6 yrs" class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45" />
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Use Case / Tags</span>
					<input type="text" name="concerns" bind:value={editForm.concerns} placeholder="e.g. acne, daily wear, gifting" class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45" />
				</label>
				<label class="space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
					<span>Materials / Key Specs</span>
					<input type="text" name="actives" bind:value={editForm.actives} placeholder="e.g. cotton, niacinamide, BPA-free" class="h-11 w-full rounded-full border border-[#2c1f17]/15 bg-white px-4 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45" />
				</label>
			</div>

			<label class="block space-y-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#2c1f17]/70">
				<span>Key Highlights / Benefits <span class="font-normal normal-case text-[#2c1f17]/50">(optional, comma or line separated)</span></span>
				<textarea name="benefits" rows="2" bind:value={editForm.benefits} placeholder="e.g. Soft breathable fabric, Lightweight finish, Safe for toddlers" class="w-full rounded-2xl border border-[#2c1f17]/15 bg-white px-4 py-2.5 text-sm font-normal normal-case tracking-normal text-[#2c1f17] outline-none focus:border-[#2c1f17]/45 focus:ring-2 focus:ring-[#E7C19E]/45"></textarea>
			</label>

			<div class="space-y-3 border-t border-[#2c1f17]/10 pt-4">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="text-xs font-semibold tracking-[0.12em] uppercase text-[#2c1f17]">Market Availability</span>
					<div class="inline-flex rounded-full border border-[#2c1f17]/12 bg-[#F5F2EC] p-1">
						{#each AVAILABILITY_OPTIONS as opt}
							<button
								type="button"
								on:click={() => setEditAvailability(opt.value)}
								class="cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium transition {editForm.availability === opt.value
									? 'bg-[#2c1f17] text-[#FAF8F4]'
									: 'text-[#2c1f17]/65 hover:text-[#2c1f17]'}"
							>
								{opt.label}
							</button>
						{/each}
					</div>
				</div>

				<div class="grid gap-4 sm:grid-cols-2">
					<fieldset disabled={!editShowIN} class="space-y-2 rounded-2xl border border-[#2c1f17]/10 bg-white/80 p-3.5 transition-opacity {!editShowIN ? 'opacity-45' : ''}">
						<legend class="px-1 text-[11px] font-semibold tracking-wider uppercase text-[#2c1f17]">
							IN (Amazon.in) {!editShowIN ? '· Disabled' : ''}
						</legend>
						<input type="number" step="0.01" name="in_price" bind:value={editForm.in_price} placeholder="Price (₹)" class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
						<input type="url" name="in_url" bind:value={editForm.in_url} placeholder="https://www.amazon.in/dp/..." class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
						<input type="text" name="in_asin" bind:value={editForm.in_asin} placeholder="ASIN (IN)" class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
					</fieldset>
					<fieldset disabled={!editShowUS} class="space-y-2 rounded-2xl border border-[#2c1f17]/10 bg-white/80 p-3.5 transition-opacity {!editShowUS ? 'opacity-45' : ''}">
						<legend class="px-1 text-[11px] font-semibold tracking-wider uppercase text-[#2c1f17]">
							US (Amazon.com) {!editShowUS ? '· Disabled' : ''}
						</legend>
						<input type="number" step="0.01" name="us_price" bind:value={editForm.us_price} placeholder="Price ($)" class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
						<input type="url" name="us_url" bind:value={editForm.us_url} placeholder="https://www.amazon.com/dp/..." class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
						<input type="text" name="us_asin" bind:value={editForm.us_asin} placeholder="ASIN (US)" class="h-10 w-full rounded-full border border-[#2c1f17]/15 bg-[#FAF8F4] px-3.5 text-sm text-[#2c1f17] outline-none focus:border-[#2c1f17]/45" />
					</fieldset>
				</div>
			</div>

			<div class="flex justify-end gap-2 pt-2">
				<button type="button" on:click={closeEdit} class="cursor-pointer rounded-full border border-[#2c1f17]/15 bg-white px-5 py-2 text-xs font-medium text-[#2c1f17] transition hover:bg-[#F5F2EC]">Cancel</button>
				<button type="submit" class="cursor-pointer rounded-full bg-[#2c1f17] px-6 py-2 text-xs font-semibold text-[#FAF8F4] transition hover:bg-[#1e1510]">Update Product</button>
			</div>
		</form>
	</div>
{/if}