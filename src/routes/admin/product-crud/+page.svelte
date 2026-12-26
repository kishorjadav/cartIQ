<script>
	import { applyAction, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import SideDashboard from '$lib/components/admin/SideDashboard.svelte';

	let { data, form } = $props();
	let search = $state('');
	let categoryFilter = $state('');
	let statusFilter = $state('all'); // 'all' | 'active' | 'draft' | 'archived'
	let pageSize = 15;
	let currentPage = $state(1);

	let selected = $state(null);
	let showProductForm = $state(false);
	let activeTab = $state('basics'); // 'basics' | 'media' | 'variants'
	let showShippingTax = $state(false);
	let isSavingProduct = $state(false);

	// Product state
	let productTitle = $state('');
	let productSlug = $state('');
	let productBrand = $state('Treasure Of Memories');
	let productStatus = $state('draft');
	let selectedCategoryId = $state('');
	let selectedSubcategoryId = $state('');
	let productSku = $state('');
	let productStockQty = $state(0);
	let priceIn = $state(999);
	let priceUs = $state(29);
	let regionsIn = $state(true);
	let regionsUs = $state(true);
	let productHsn = $state('');
	let productTaxRate = $state(0);
	let productTaxInclusive = $state(true);
	let productWeight = $state('');
	let productLength = $state('');
	let productWidth = $state('');
	let productHeight = $state('');
	let productSummary = $state('');
	let productDescription = $state('');
	let productBenefitsText = $state('');

	let thumbnailUrl = $state('');
	let thumbnailAlt = $state('');
	let secondaryProductUrls = $state('');
	let isCustomizable = $state(false);
	let linkedVideoEnabled = $state(false);
	let customFields = $state([]);
	let videoConfig = $state({
		source: 'whatsapp',
		max_seconds: 60,
		whatsapp_number: '9008527266',
		note: ''
	});
	let productError = $state('');
	let productSuccess = $state('');

	// Variants state
	let variantMode = $state('color_size'); // 'none' | 'color' | 'size' | 'color_size'
	let quickColors = $state('Gloss Black, Matte White');
	let quickSizes = $state('12x18, 16x24');
	let variantDrafts = $state([]);
	let variantErrors = $state({});
	let variantSuccess = $state({});
	let brokenThumbs = $state({});

	const mainCategories = $derived(data.categories.filter((c) => !c.parent_id));

	const categoryFilterOptions = $derived.by(() => {
		const map = new Map();
		for (const item of data.categories) {
			const k = item.parent_id || '__root__';
			if (!map.has(k)) map.set(k, []);
			map.get(k).push(item);
		}
		const out = [];
		function walk(pid, depth) {
			for (const c of map.get(pid) || []) {
				out.push({
					id: c.id,
					label: depth === 0 ? c.name : `${'— '.repeat(depth)}└ ${c.name}`
				});
				walk(c.id, depth + 1);
			}
		}
		walk('__root__', 0);
		return out;
	});

	const productRegionsJson = $derived.by(() => {
		const r = [];
		if (regionsIn) r.push('IN');
		if (regionsUs) r.push('US');
		return JSON.stringify(r.length ? r : ['IN']);
	});

	const productPricesJson = $derived.by(() => {
		const p = {};
		if (regionsIn && priceIn !== '') p.IN = Number(priceIn) || 0;
		if (regionsUs && priceUs !== '') p.US = Number(priceUs) || 0;
		return JSON.stringify(Object.keys(p).length ? p : { IN: 0 });
	});

	function buildSubTree(parentId, list) {
		if (!parentId) return [];
		const childrenMap = new Map();
		for (const item of list) {
			const key = item.parent_id || '__root__';
			if (!childrenMap.has(key)) childrenMap.set(key, []);
			childrenMap.get(key).push(item);
		}
		const result = [];
		function walk(pid, depth) {
			for (const child of childrenMap.get(pid) || []) {
				result.push({
					...child,
					label: depth === 0 ? child.name : `${'— '.repeat(depth)}└ ${child.name}`
				});
				walk(child.id, depth + 1);
			}
		}
		walk(parentId, 0);
		return result;
	}

	const subcategoryOptions = $derived(buildSubTree(selectedCategoryId, data.categories));

	const statusCounts = $derived.by(() => {
		const counts = { all: data.products.length, active: 0, draft: 0, archived: 0 };
		for (const p of data.products) {
			const st = (p.status || 'draft').toLowerCase();
			if (st === 'active') counts.active += 1;
			else if (st === 'archived') counts.archived += 1;
			else counts.draft += 1;
		}
		return counts;
	});

	const filtered = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return data.products.filter((p) => {
			if (statusFilter !== 'all' && (p.status || 'draft').toLowerCase() !== statusFilter) {
				return false;
			}
			if (categoryFilter && p.category_id !== categoryFilter && p.subcategory_id !== categoryFilter) {
				return false;
			}
			if (!q) return true;
			return (
				p.title.toLowerCase().includes(q) ||
				(p.sku || '').toLowerCase().includes(q) ||
				(p.brand || '').toLowerCase().includes(q) ||
				(p.category_name || '').toLowerCase().includes(q) ||
				(p.subcategory_name || '').toLowerCase().includes(q)
			);
		});
	});

	const totalPages = $derived(Math.max(1, Math.ceil(filtered.length / pageSize)));
	const safePage = $derived(Math.min(Math.max(1, currentPage), totalPages));
	const paginatedProducts = $derived.by(() => {
		const start = (safePage - 1) * pageSize;
		return filtered.slice(start, start + pageSize);
	});

	function resetFilters() {
		search = '';
		categoryFilter = '';
		statusFilter = 'all';
		currentPage = 1;
	}

	function statusBadgeClass(status) {
		const s = (status || 'draft').toLowerCase();
		if (s === 'active') return 'border-emerald-300 bg-emerald-50 text-emerald-800';
		if (s === 'archived') return 'border-amber-300 bg-amber-50 text-amber-800';
		return 'border-slate-300 bg-slate-100 text-slate-700';
	}

	function splitLines(raw) {
		return String(raw || '')
			.split('\n')
			.map((s) => s.trim())
			.filter(Boolean);
	}

	function splitCsv(raw) {
		return String(raw || '')
			.split(',')
			.map((s) => s.trim())
			.filter(Boolean);
	}

	function buildPreviewStrip(primaryUrl, secondaryText) {
		const items = [];
		const main = String(primaryUrl || '').trim();
		const extras = splitLines(secondaryText);

		if (main) {
			items.push({ url: main, label: 'Primary', isPrimary: true });
			for (const url of extras) {
				if (url !== main) items.push({ url, label: `#${items.length + 1}`, isPrimary: false });
			}
		} else {
			extras.forEach((url, i) => {
				items.push({ url, label: `#${i + 1}`, isPrimary: i === 0 });
			});
		}
		return items;
	}

	function buildProductGalleryJson(secondaryText, altText) {
		return JSON.stringify(
			splitLines(secondaryText).map((url, sort) => ({
				url,
				alt: (altText || '').trim() || 'Product photo',
				sort
			}))
		);
	}

	function hydrateVariants(product, { asCopy = false } = {}) {
		const list = product?.variants || [];
		variantDrafts = list.map((v, idx) => ({
			id: asCopy ? '' : v.id || '',
			color: v.options?.color || '',
			size: v.options?.size || '',
			title: v.title || '',
			sku: asCopy && v.sku ? `${v.sku}-COPY-${idx + 1}` : v.sku || '',
			price_in: v.prices?.IN ?? priceIn,
			price_us: v.prices?.US ?? priceUs,
			stock_qty: v.stock_qty ?? 0,
			image_url: v.image_url || '',
			secondary_urls: Array.isArray(v.gallery) ? v.gallery.map((g) => g.url).join('\n') : '',
			sort_order: v.sort_order ?? idx,
			is_active: v.is_active !== false
		}));
		variantErrors = {};
		variantSuccess = {};

		const hasColor = list.some((v) => Boolean(v.options?.color));
		const hasSize = list.some((v) => Boolean(v.options?.size));
		if (list.length === 0) variantMode = 'none';
		else if (hasColor && hasSize) variantMode = 'color_size';
		else if (hasColor) variantMode = 'color';
		else variantMode = 'size';
	}

	function applyProductToForm(p, { asCopy = false, keepTab = false } = {}) {
		const prevTab = activeTab;
		selected = asCopy ? null : p;
		productTitle = asCopy ? `${p.title} (Copy)` : p.title || '';
		productSlug = p.slug || '';
		productBrand = p.brand || 'Treasure Of Memories';
		productStatus = asCopy ? 'draft' : p.status || 'draft';
		selectedCategoryId = p.category_id || '';
		selectedSubcategoryId = p.subcategory_id || '';
		productSku = asCopy && p.sku ? `${p.sku}-COPY` : p.sku || '';
		productStockQty = p.stock_qty ?? 0;

		const reg = Array.isArray(p.regions) ? p.regions : ['IN', 'US'];
		regionsIn = reg.includes('IN');
		regionsUs = reg.includes('US');
		priceIn = p.prices?.IN ?? 999;
		priceUs = p.prices?.US ?? 29;

		productHsn = p.hsn_code || '';
		productTaxRate = p.tax_rate ?? 0;
		productTaxInclusive = p.tax_inclusive !== false;
		productWeight = p.weight_grams ?? '';
		productLength = p.length_cm ?? '';
		productWidth = p.width_cm ?? '';
		productHeight = p.height_cm ?? '';
		productSummary = p.summary || '';
		productDescription = p.description || '';
		productBenefitsText = Array.isArray(p.benefits) ? p.benefits.join('\n') : '';

		const gallery = Array.isArray(p.gallery) ? p.gallery : [];
		thumbnailUrl = p.thumbnail_url || gallery[0]?.url || '';
		thumbnailAlt = p.thumbnail_alt || p.title || '';
		secondaryProductUrls = gallery.map((g) => g.url).join('\n');

		isCustomizable = Boolean(p.is_customizable);
		linkedVideoEnabled = Boolean(p.linked_video_enabled);
		customFields = Array.isArray(p.custom_fields) ? p.custom_fields.map((f) => ({ ...f })) : [];
		videoConfig = {
			source: p.linked_video_config?.source || 'whatsapp',
			max_seconds: p.linked_video_config?.max_seconds ?? 60,
			whatsapp_number: p.linked_video_config?.whatsapp_number || '9008527266',
			note: p.linked_video_config?.note || ''
		};

		productError = '';
		if (asCopy) {
			productSuccess = `Copied "${p.title}" into a new draft.`;
		}
		activeTab = keepTab ? prevTab : 'basics';
		showProductForm = true;
		hydrateVariants(p, { asCopy });
	}

	function resetForm() {
		selected = null;
		productTitle = '';
		productSlug = '';
		productBrand = 'Treasure Of Memories';
		productStatus = 'draft';
		selectedCategoryId = '';
		selectedSubcategoryId = '';
		productSku = '';
		productStockQty = 0;
		priceIn = 999;
		priceUs = 29;
		regionsIn = true;
		regionsUs = true;
		productHsn = '';
		productTaxRate = 0;
		productTaxInclusive = true;
		productWeight = '';
		productLength = '';
		productWidth = '';
		productHeight = '';
		productSummary = '';
		productDescription = '';
		productBenefitsText = '';
		thumbnailUrl = '';
		thumbnailAlt = '';
		secondaryProductUrls = '';
		isCustomizable = false;
		linkedVideoEnabled = false;
		customFields = [];
		videoConfig = { source: 'whatsapp', max_seconds: 60, whatsapp_number: '9008527266', note: '' };
		productError = '';
		productSuccess = '';
		variantMode = 'color_size';
		variantDrafts = [];
		variantErrors = {};
		variantSuccess = {};
		activeTab = 'basics';
	}

	function addVariantCard(preset = {}) {
		const idx = variantDrafts.length;
		const base = (productSku || 'SKU').toUpperCase();
		variantDrafts = [
			...variantDrafts,
			{
				id: '',
				color: preset.color || '',
				size: preset.size || '',
				title: preset.title || '',
				sku: preset.sku || `${base}-V${idx + 1}`,
				price_in: priceIn,
				price_us: priceUs,
				stock_qty: 0,
				image_url: thumbnailUrl || '',
				secondary_urls: secondaryProductUrls || '',
				sort_order: idx,
				is_active: true
			}
		];
	}

	function buildCombinations() {
		const colors = variantMode === 'size' ? [''] : splitCsv(quickColors);
		const sizes = variantMode === 'color' ? [''] : splitCsv(quickSizes);
		const base = (productSku || 'SKU').toUpperCase();

		const created = [];
		let n = variantDrafts.length + 1;
		for (const color of colors.length ? colors : ['']) {
			for (const size of sizes.length ? sizes : ['']) {
				const parts = [color, size].filter(Boolean);
				const title = parts.join(' / ') || 'Standard';
				const tag = parts.map((x) => x.replace(/[^a-z0-9]+/gi, '').toUpperCase()).join('-');
				created.push({
					id: '',
					color,
					size,
					title,
					sku: `${base}-${tag || 'STD'}-${n++}`,
					price_in: priceIn,
					price_us: priceUs,
					stock_qty: 0,
					image_url: thumbnailUrl || '',
					secondary_urls: secondaryProductUrls || '',
					sort_order: variantDrafts.length + created.length,
					is_active: true
				});
			}
		}
		variantDrafts = [...variantDrafts, ...created];
	}

	function duplicateVariant(idx) {
		const src = variantDrafts[idx];
		if (!src) return;
		const copy = {
			...src,
			id: '',
			title: src.title ? `${src.title} (Copy)` : '',
			sku: src.sku ? `${src.sku}-COPY-${variantDrafts.length + 1}` : '',
			sort_order: variantDrafts.length
		};
		variantDrafts = [...variantDrafts.slice(0, idx + 1), copy, ...variantDrafts.slice(idx + 1)];
	}

	function buildOptionsJson(v) {
		const o = {};
		if ((variantMode === 'color' || variantMode === 'color_size') && v.color?.trim()) o.color = v.color.trim();
		if ((variantMode === 'size' || variantMode === 'color_size') && v.size?.trim()) o.size = v.size.trim();
		return JSON.stringify(o);
	}

	function buildPricesJson(v) {
		const p = {};
		if (v.price_in !== '') p.IN = Number(v.price_in) || 0;
		if (v.price_us !== '') p.US = Number(v.price_us) || 0;
		return Object.keys(p).length ? JSON.stringify(p) : '';
	}
</script>

	{#if data.dbError || form?.error}
		<div class="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
			{data.dbError || form?.error}
		</div>
	{/if}

	<!-- Toolbar: Search, Category, Status Pills, Add Product -->
	<div class="sek-card space-y-3 rounded-2xl border p-3.5">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex flex-1 flex-wrap items-center gap-2.5">
				<input
					type="search"
					bind:value={search}
					oninput={() => (currentPage = 1)}
					placeholder="Search name, SKU, brand, category..."
					class="sek-input-wrap min-w-[210px] flex-1 rounded-xl border px-3 py-2 text-xs"
				/>
				<select
					aria-label="Filter by category"
					bind:value={categoryFilter}
					onchange={() => (currentPage = 1)}
					class="sek-input-wrap rounded-xl border px-3 py-2 text-xs"
				>
					<option value="">All Categories</option>
					{#each categoryFilterOptions as c}
						<option value={c.id}>{c.label}</option>
					{/each}
				</select>
				{#if search || categoryFilter || statusFilter !== 'all'}
					<button
						type="button"
						onclick={resetFilters}
						class="sek-control rounded-xl border px-3 py-2 text-xs font-medium"
					>
						Clear
					</button>
				{/if}
			</div>

			<div class="flex items-center gap-2.5">
				<span class="text-xs opacity-70">
					{filtered.length} of {data.products.length}
				</span>
				{#if showProductForm}
					<button
						type="button"
						onclick={() => {
							resetForm();
							showProductForm = false;
						}}
						class="sek-control rounded-xl border px-3.5 py-2 text-xs font-semibold"
					>
						Close Editor
					</button>
				{:else}
					<button
						type="button"
						onclick={() => {
							resetForm();
							showProductForm = true;
						}}
						class="rounded-xl bg-[#2c1f17] px-4 py-2 text-xs font-semibold text-[#faf8f4]"
					>
						+ Add Product
					</button>
				{/if}
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-1.5 text-xs">
			{#each [
				{ id: 'all', label: 'All', count: statusCounts.all },
				{ id: 'active', label: 'Active', count: statusCounts.active },
				{ id: 'draft', label: 'Draft', count: statusCounts.draft },
				{ id: 'archived', label: 'Archived', count: statusCounts.archived }
			] as pill}
				<button
					type="button"
					onclick={() => {
						statusFilter = pill.id;
						currentPage = 1;
					}}
					class="rounded-full border px-3 py-1 font-medium transition {statusFilter === pill.id
						? 'border-[#2c1f17] bg-[#2c1f17] text-[#faf8f4]'
						: 'border-current/15 opacity-80 hover:opacity-100'}"
				>
					{pill.label} ({pill.count})
				</button>
			{/each}
		</div>
	</div>

	<div class={showProductForm ? 'grid grid-cols-1 gap-4 xl:grid-cols-12' : 'grid grid-cols-1 gap-4'}>
		{#if showProductForm}
			<div class="space-y-3 xl:col-span-6">
				<!-- Step Tabs -->
				<div class="sek-card flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-2">
					<div class="flex flex-wrap gap-1.5 text-xs">
						<button
							type="button"
							onclick={() => (activeTab = 'basics')}
							class="rounded-xl px-3 py-1.5 font-semibold {activeTab === 'basics' ? 'bg-[#2c1f17] text-[#faf8f4]' : 'opacity-75'}"
						>
							1. Basics & Pricing
						</button>
						<button
							type="button"
							onclick={() => (activeTab = 'media')}
							class="rounded-xl px-3 py-1.5 font-semibold {activeTab === 'media' ? 'bg-[#2c1f17] text-[#faf8f4]' : 'opacity-75'}"
						>
							2. Photos & Custom
						</button>
						<button
							type="button"
							onclick={() => (activeTab = 'variants')}
							class="rounded-xl px-3 py-1.5 font-semibold {activeTab === 'variants' ? 'bg-[#2c1f17] text-[#faf8f4]' : 'opacity-75'}"
						>
							3. Variants ({variantDrafts.length})
						</button>
					</div>
					{#if selected?.id}
						<button type="button" onclick={() => applyProductToForm(selected, { asCopy: true })} class="px-2 text-xs underline">
							Duplicate Product
						</button>
					{/if}
				</div>

				<!-- Product Form -->
				<form
					method="POST"
					action="?/saveProduct"
					use:enhance={({ cancel }) => {
						productError = '';
						productSuccess = '';
						if (!productTitle.trim()) {
							cancel();
							activeTab = 'basics';
							productError = 'Please enter a Product Name.';
							return;
						}
						isSavingProduct = true;

						return async ({ result }) => {
							isSavingProduct = false;
							await applyAction(result);

							if (result.type === 'failure') {
								productError = result.data?.error || 'Could not save product.';
								return;
							}

							if (result.type === 'success') {
								await invalidateAll();
								const savedProduct =
									result.data?.product ||
									data.products.find((p) => p.id === result.data?.savedProductId) ||
									null;

								if (savedProduct) {
									applyProductToForm(savedProduct, { asCopy: false, keepTab: true });
								}
								productSuccess = 'Saved all product details to Neon.';
							}
						};
					}}
					class="sek-card space-y-4 rounded-2xl border p-4"
				>
					<input type="hidden" name="id" value={selected?.id || ''} />
					<input type="hidden" name="title" value={productTitle} />
					<input type="hidden" name="slug" value={productSlug} />
					<input type="hidden" name="brand" value={productBrand} />
					<input type="hidden" name="status" value={productStatus} />
					<input type="hidden" name="category_id" value={selectedCategoryId} />
					<input type="hidden" name="subcategory_id" value={selectedSubcategoryId} />
					<input type="hidden" name="sku" value={productSku} />
					<input type="hidden" name="stock_qty" value={productStockQty} />
					<input type="hidden" name="summary" value={productSummary} />
					<input type="hidden" name="description" value={productDescription} />
					<input type="hidden" name="benefits_text" value={productBenefitsText} />
					<input type="hidden" name="regions_json" value={productRegionsJson} />
					<input type="hidden" name="prices_json" value={productPricesJson} />
					<input type="hidden" name="thumbnail_url" value={thumbnailUrl} />
					<input type="hidden" name="thumbnail_alt" value={thumbnailAlt} />
					<input type="hidden" name="gallery_json" value={buildProductGalleryJson(secondaryProductUrls, thumbnailAlt)} />
					<input type="hidden" name="tax_inclusive" value={productTaxInclusive ? 'true' : 'false'} />
					<input type="hidden" name="is_customizable" value={isCustomizable ? 'true' : 'false'} />
					<input type="hidden" name="linked_video_enabled" value={linkedVideoEnabled ? 'true' : 'false'} />
					<input type="hidden" name="custom_fields_json" value={JSON.stringify(customFields)} />
					<input type="hidden" name="linked_video_config_json" value={JSON.stringify(videoConfig)} />
					<input type="hidden" name="hsn_code" value={productHsn} />
					<input type="hidden" name="tax_rate" value={productTaxRate} />
					<input type="hidden" name="weight_grams" value={productWeight} />
					<input type="hidden" name="length_cm" value={productLength} />
					<input type="hidden" name="width_cm" value={productWidth} />
					<input type="hidden" name="height_cm" value={productHeight} />

					{#if activeTab === 'basics'}
						<div class="space-y-3">
							<label class="block space-y-1 text-xs">
								<span class="font-medium">Product Name *</span>
								<input
									bind:value={productTitle}
									placeholder="e.g. 12x18 Acrylic Photo Frame"
									class="sek-input-wrap w-full rounded-xl border px-3 py-2"
								/>
							</label>

							<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
								<label class="block space-y-1 text-xs">
									<span class="font-medium">Main Category</span>
									<select
										bind:value={selectedCategoryId}
										onchange={() => (selectedSubcategoryId = '')}
										class="sek-input-wrap w-full rounded-xl border px-3 py-2"
									>
										<option value="">Select Main Category</option>
										{#each mainCategories as c}
											<option value={c.id}>{c.name}</option>
										{/each}
									</select>
								</label>
								<label class="block space-y-1 text-xs">
									<span class="font-medium">Subcategory</span>
									<select
										bind:value={selectedSubcategoryId}
										disabled={!selectedCategoryId || subcategoryOptions.length === 0}
										class="sek-input-wrap w-full rounded-xl border px-3 py-2 disabled:opacity-50"
									>
										<option value="">
											{!selectedCategoryId ? 'Pick category first' : subcategoryOptions.length ? 'Select Subcategory' : 'None'}
										</option>
										{#each subcategoryOptions as sc}
											<option value={sc.id}>{sc.label}</option>
										{/each}
									</select>
								</label>
							</div>

							<div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
								<label class="block space-y-1 text-xs">
									<span class="font-medium">SKU</span>
									<input bind:value={productSku} placeholder="TOM-1218" class="sek-input-wrap w-full rounded-xl border px-2.5 py-2" />
								</label>
								<label class="block space-y-1 text-xs">
									<span class="font-medium">Stock</span>
									<input type="number" min="0" bind:value={productStockQty} class="sek-input-wrap w-full rounded-xl border px-2.5 py-2" />
								</label>
								<label class="block space-y-1 text-xs">
									<span class="font-medium">Brand</span>
									<input bind:value={productBrand} class="sek-input-wrap w-full rounded-xl border px-2.5 py-2" />
								</label>
								<label class="block space-y-1 text-xs">
									<span class="font-medium">Status</span>
									<select bind:value={productStatus} class="sek-input-wrap w-full rounded-xl border px-2.5 py-2">
										<option value="draft">Draft</option>
										<option value="active">Active</option>
										<option value="archived">Archived</option>
									</select>
								</label>
							</div>

							<div class="grid grid-cols-1 gap-2.5 rounded-xl border border-current/10 bg-black/[0.02] p-3 sm:grid-cols-2">
								<div class="space-y-1.5 text-xs">
									<label class="flex items-center gap-2 font-medium">
										<input type="checkbox" bind:checked={regionsIn} />
										<span>Sell in India (₹)</span>
									</label>
									<input type="number" min="0" disabled={!regionsIn} bind:value={priceIn} class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5 disabled:opacity-40" />
								</div>
								<div class="space-y-1.5 text-xs">
									<label class="flex items-center gap-2 font-medium">
										<input type="checkbox" bind:checked={regionsUs} />
										<span>Sell in US ($)</span>
									</label>
									<input type="number" min="0" disabled={!regionsUs} bind:value={priceUs} class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5 disabled:opacity-40" />
								</div>
							</div>

							<label class="block space-y-1 text-xs">
								<span class="font-medium">Short Summary</span>
								<input bind:value={productSummary} placeholder="e.g. 8mm cast acrylic frame with wall mounts" class="sek-input-wrap w-full rounded-xl border px-3 py-2" />
							</label>

							<label class="block space-y-1 text-xs">
								<span class="font-medium">Description</span>
								<textarea rows="3" bind:value={productDescription} class="sek-input-wrap w-full rounded-xl border px-3 py-2"></textarea>
							</label>

							<label class="block space-y-1 text-xs">
								<span class="font-medium">Highlights (one per line)</span>
								<textarea rows="2" bind:value={productBenefitsText} class="sek-input-wrap w-full rounded-xl border px-3 py-2"></textarea>
							</label>

							<div class="rounded-xl border border-current/10">
								<button
									type="button"
									onclick={() => (showShippingTax = !showShippingTax)}
									class="flex w-full items-center justify-between px-3 py-2 text-xs font-medium"
								>
									<span>Shipping, HSN & Tax (Optional)</span>
									<span>{showShippingTax ? '−' : '+'}</span>
								</button>
								{#if showShippingTax}
									<div class="grid grid-cols-2 gap-2.5 border-t border-current/10 p-3 text-xs sm:grid-cols-3">
										<label class="space-y-1">
											<span>HSN</span>
											<input bind:value={productHsn} placeholder="4911" class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
										<label class="space-y-1">
											<span>Tax %</span>
											<input type="number" step="0.01" bind:value={productTaxRate} class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
										<label class="flex items-end gap-2 pb-1.5">
											<input type="checkbox" bind:checked={productTaxInclusive} />
											<span>Tax inclusive</span>
										</label>
										<label class="space-y-1">
											<span>Weight (g)</span>
											<input type="number" bind:value={productWeight} class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
										<label class="space-y-1">
											<span>L × W × H (cm)</span>
											<div class="grid grid-cols-3 gap-1">
												<input type="number" bind:value={productLength} placeholder="L" class="sek-input-wrap rounded border px-1.5 py-1" />
												<input type="number" bind:value={productWidth} placeholder="W" class="sek-input-wrap rounded border px-1.5 py-1" />
												<input type="number" bind:value={productHeight} placeholder="H" class="sek-input-wrap rounded border px-1.5 py-1" />
											</div>
										</label>
										<label class="space-y-1">
											<span>Custom Slug</span>
											<input bind:value={productSlug} placeholder="auto" class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
									</div>
								{/if}
							</div>
						</div>
					{/if}

					{#if activeTab === 'media'}
						<div class="space-y-3">
							<label class="block space-y-1 text-xs">
								<span class="font-medium">Primary Image URL</span>
								<input bind:value={thumbnailUrl} placeholder="https://..." class="sek-input-wrap w-full rounded-xl border px-3 py-2" />
							</label>
							<label class="block space-y-1 text-xs">
								<span class="font-medium">Secondary Image URLs (one per line)</span>
								<textarea rows="3" bind:value={secondaryProductUrls} placeholder="https://..." class="sek-input-wrap w-full rounded-xl border px-3 py-2 text-[11px]"></textarea>
							</label>

							{#if buildPreviewStrip(thumbnailUrl, secondaryProductUrls).length > 0}
								<div class="flex flex-wrap gap-3 rounded-xl border border-current/10 bg-white/70 p-2.5">
									{#each buildPreviewStrip(thumbnailUrl, secondaryProductUrls) as img, i}
										{@const k = `p-${i}-${img.url}`}
										<div class="flex flex-col items-center gap-1">
											<div class="h-14 w-14 overflow-hidden rounded-xl border bg-white {img.isPrimary ? 'border-[#2c1f17] ring-2 ring-[#2c1f17]/20' : 'border-current/15'}">
												{#if brokenThumbs[k]}
													<div class="flex h-full w-full items-center justify-center text-[10px] opacity-50">N/A</div>
												{:else}
													<img src={img.url} alt={img.label} onerror={() => (brokenThumbs = { ...brokenThumbs, [k]: true })} class="h-full w-full object-cover" />
												{/if}
											</div>
											<span class="text-[10px] {img.isPrimary ? 'font-bold' : 'opacity-65'}">{img.label}</span>
										</div>
									{/each}
								</div>
							{/if}

							<div class="flex flex-wrap gap-4 text-xs">
								<label class="flex items-center gap-1.5">
									<input type="checkbox" bind:checked={isCustomizable} />
									<span>Collect buyer details (photo, name, notes)</span>
								</label>
								<label class="flex items-center gap-1.5">
									<input type="checkbox" bind:checked={linkedVideoEnabled} />
									<span>Linked video order</span>
								</label>
							</div>

							{#if isCustomizable}
								<div class="space-y-2 rounded-xl border border-current/15 bg-black/[0.02] p-3 text-xs">
									<div class="flex flex-wrap items-center justify-between gap-2">
										<span class="font-bold">Buyer Fields</span>
										<div class="flex gap-1.5">
											<button type="button" onclick={() => (customFields = [...customFields, { key: 'photo', label: 'Upload Photo', type: 'image', required: true }])} class="sek-control rounded-lg border px-2 py-1 text-[11px]">+ Photo</button>
											<button type="button" onclick={() => (customFields = [...customFields, { key: 'name', label: 'Name on Frame', type: 'text', required: true }])} class="sek-control rounded-lg border px-2 py-1 text-[11px]">+ Name</button>
											<button type="button" onclick={() => (customFields = [...customFields, { key: 'info', label: 'Customer Info / Note', type: 'textarea', required: false }])} class="sek-control rounded-lg border px-2 py-1 text-[11px]">+ Info</button>
										</div>
									</div>
									{#each customFields as f, i}
										<div class="flex items-center gap-2">
											<input bind:value={f.label} placeholder="Field label" class="sek-input-wrap flex-1 rounded-lg border px-2.5 py-1.5 text-[11px]" />
											<select bind:value={f.type} class="sek-input-wrap rounded-lg border px-2 py-1.5 text-[11px]">
												<option value="image">Image</option>
												<option value="text">Text</option>
												<option value="textarea">Note</option>
												<option value="video">Video</option>
											</select>
											<button type="button" onclick={() => (customFields = customFields.filter((_, j) => j !== i))} class="rounded-lg border border-red-300 bg-red-50 px-2 py-1 text-[11px] text-red-700">×</button>
										</div>
									{/each}
								</div>
							{/if}

							{#if linkedVideoEnabled}
								<div class="grid grid-cols-1 gap-2 rounded-xl border border-current/15 bg-black/[0.02] p-3 text-xs sm:grid-cols-3">
									<label class="space-y-1">
										<span class="text-[11px] font-medium">Video Source</span>
										<select bind:value={videoConfig.source} class="sek-input-wrap w-full rounded-lg border px-2 py-1.5">
											<option value="whatsapp">WhatsApp</option>
											<option value="upload">Upload</option>
											<option value="url">Link</option>
										</select>
									</label>
									<label class="space-y-1">
										<span class="text-[11px] font-medium">WhatsApp #</span>
										<input bind:value={videoConfig.whatsapp_number} class="sek-input-wrap w-full rounded-lg border px-2 py-1.5" />
									</label>
									<label class="space-y-1">
										<span class="text-[11px] font-medium">Max Sec</span>
										<input type="number" bind:value={videoConfig.max_seconds} class="sek-input-wrap w-full rounded-lg border px-2 py-1.5" />
									</label>
								</div>
							{/if}
						</div>
					{/if}

					{#if activeTab === 'variants'}
						<div class="space-y-3 text-xs">
							{#if !selected?.id}
								<div class="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
									Save the product first, then save each variant card below.
								</div>
							{/if}

							<div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/10 bg-black/[0.02] p-3">
								<label class="flex items-center gap-2 font-medium">
									<span>Variant type:</span>
									<select bind:value={variantMode} class="sek-input-wrap rounded-lg border px-2.5 py-1.5">
										<option value="none">No variants</option>
										<option value="color">Color only</option>
										<option value="size">Size only</option>
										<option value="color_size">Color + Size</option>
									</select>
								</label>
								<button type="button" onclick={() => addVariantCard()} class="rounded-lg bg-[#2c1f17] px-3 py-1.5 font-semibold text-[#faf8f4]">
									+ Add 1 Variant
								</button>
							</div>

							{#if variantMode !== 'none'}
								<div class="grid grid-cols-1 gap-2 rounded-xl border border-current/10 p-3 sm:grid-cols-3">
									{#if variantMode === 'color' || variantMode === 'color_size'}
										<label class="space-y-1">
											<span class="text-[11px] font-medium">Quick Colors</span>
											<input bind:value={quickColors} placeholder="Black, White" class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
									{/if}
									{#if variantMode === 'size' || variantMode === 'color_size'}
										<label class="space-y-1">
											<span class="text-[11px] font-medium">Quick Sizes</span>
											<input bind:value={quickSizes} placeholder="12x18, 16x24" class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
									{/if}
									<div class="flex items-end">
										<button type="button" onclick={buildCombinations} class="sek-control w-full rounded-lg border px-3 py-1.5 font-semibold">
											Build Combinations
										</button>
									</div>
								</div>
							{/if}

							{#each variantDrafts as v, idx}
								<div class="space-y-2.5 rounded-xl border border-current/15 p-3">
									<div class="flex items-center justify-between text-[11px]">
										<span class="font-bold">Variant {idx + 1} · {v.id ? 'Saved' : 'Draft'}</span>
										<div class="flex gap-2">
											<button type="button" onclick={() => duplicateVariant(idx)} class="underline">Copy</button>
											<button type="button" onclick={() => (variantDrafts = variantDrafts.filter((_, j) => j !== idx))} class="text-red-700 underline">Remove</button>
										</div>
									</div>

									<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
										{#if variantMode === 'color' || variantMode === 'color_size'}
											<label class="space-y-1">
												<span class="text-[11px]">Color</span>
												<input bind:value={v.color} placeholder="e.g. Gloss Black" class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
											</label>
										{/if}
										{#if variantMode === 'size' || variantMode === 'color_size'}
											<label class="space-y-1">
												<span class="text-[11px]">Size</span>
												<input bind:value={v.size} placeholder="e.g. 12x18" class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
											</label>
										{/if}
										<label class="space-y-1">
											<span class="text-[11px]">Label *</span>
											<input bind:value={v.title} placeholder="e.g. Gloss Black / 12x18" class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
										<label class="space-y-1">
											<span class="text-[11px]">SKU *</span>
											<input bind:value={v.sku} placeholder="e.g. TOM-BLK-1218" class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
									</div>

									<div class="grid grid-cols-3 gap-2">
										<label class="space-y-1">
											<span class="text-[11px]">₹ Price</span>
											<input type="number" bind:value={v.price_in} class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
										<label class="space-y-1">
											<span class="text-[11px]">$ Price</span>
											<input type="number" bind:value={v.price_us} class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
										<label class="space-y-1">
											<span class="text-[11px]">Stock</span>
											<input type="number" min="0" bind:value={v.stock_qty} class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
									</div>

									<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
										<label class="space-y-1">
											<span class="text-[11px]">Main Image URL</span>
											<input bind:value={v.image_url} placeholder="https://..." class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5" />
										</label>
										<label class="space-y-1">
											<span class="text-[11px]">Secondary Image URLs (1 per line)</span>
											<textarea rows="2" bind:value={v.secondary_urls} class="sek-input-wrap w-full rounded-lg border px-2.5 py-1.5 text-[11px]"></textarea>
										</label>
									</div>

									{#if buildPreviewStrip(v.image_url, v.secondary_urls).length > 0}
										<div class="flex flex-wrap gap-2.5 rounded-lg border border-current/10 bg-white/70 p-2">
											{#each buildPreviewStrip(v.image_url, v.secondary_urls) as img, i}
												{@const k = `v-${idx}-${i}-${img.url}`}
												<div class="flex flex-col items-center gap-0.5">
													<div class="h-12 w-12 overflow-hidden rounded-lg border bg-white {img.isPrimary ? 'border-[#2c1f17] ring-2 ring-[#2c1f17]/20' : 'border-current/15'}">
														{#if brokenThumbs[k]}
															<div class="flex h-full w-full items-center justify-center text-[9px] opacity-50">N/A</div>
														{:else}
															<img src={img.url} alt={img.label} onerror={() => (brokenThumbs = { ...brokenThumbs, [k]: true })} class="h-full w-full object-cover" />
														{/if}
													</div>
													<span class="text-[9px] {img.isPrimary ? 'font-bold' : 'opacity-65'}">{img.label}</span>
												</div>
											{/each}
										</div>
									{/if}

									{#if variantErrors[idx]}
										<div class="rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-800">{variantErrors[idx]}</div>
									{/if}
									{#if variantSuccess[idx]}
										<div class="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-800">{variantSuccess[idx]}</div>
									{/if}

									<form
										method="POST"
										action="?/saveVariant"
										use:enhance={({ cancel }) => {
											variantErrors = { ...variantErrors, [idx]: '' };
											variantSuccess = { ...variantSuccess, [idx]: '' };
											if (!selected?.id) {
												cancel();
												variantErrors = { ...variantErrors, [idx]: 'Save the product first.' };
												return;
											}
											if (!v.title?.trim() || !v.sku?.trim()) {
												cancel();
												variantErrors = { ...variantErrors, [idx]: 'Label and SKU are required.' };
												return;
											}
											return async ({ result }) => {
												await applyAction(result);
												if (result.type === 'failure') {
													variantErrors = { ...variantErrors, [idx]: result.data?.error || 'Save failed.' };
												} else if (result.type === 'success') {
													if (result.data?.savedVariantId) variantDrafts[idx].id = result.data.savedVariantId;
													variantSuccess = { ...variantSuccess, [idx]: 'Saved.' };
													await invalidateAll();
												}
											};
										}}
										class="flex items-center justify-between pt-1"
									>
										<input type="hidden" name="id" value={v.id} />
										<input type="hidden" name="product_id" value={selected?.id || ''} />
										<input type="hidden" name="title" value={v.title} />
										<input type="hidden" name="sku" value={v.sku} />
										<input type="hidden" name="stock_qty" value={v.stock_qty} />
										<input type="hidden" name="image_url" value={v.image_url} />
										<input type="hidden" name="secondary_images_text" value={v.secondary_urls} />
										<input type="hidden" name="options_json" value={buildOptionsJson(v)} />
										<input type="hidden" name="prices_json" value={buildPricesJson(v)} />
										<input type="hidden" name="sort_order" value={v.sort_order ?? idx} />
										<input type="hidden" name="is_active" value={v.is_active ? 'true' : 'false'} />

										<label class="flex items-center gap-1.5 text-[11px]">
											<input type="checkbox" bind:checked={v.is_active} />
											<span>Active</span>
										</label>

										<div class="flex gap-2">
											{#if v.id}
												<button type="submit" formaction="?/deleteVariant" class="rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-[11px] text-red-700">
													Delete
												</button>
											{/if}
											<button type="submit" class="sek-control rounded-lg border px-3 py-1 font-semibold">
												{v.id ? 'Update Variant' : 'Save Variant'}
											</button>
										</div>
									</form>
								</div>
							{/each}
						</div>
					{/if}

					{#if productError}
						<div class="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">{productError}</div>
					{/if}
					{#if productSuccess}
						<div class="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{productSuccess}</div>
					{/if}

					<button
						type="submit"
						disabled={isSavingProduct}
						class="w-full rounded-xl bg-[#2c1f17] px-4 py-2.5 text-xs font-semibold text-[#faf8f4] disabled:opacity-60"
					>
						{isSavingProduct ? 'Saving...' : selected?.id ? 'Save Product Changes' : 'Create Product'}
					</button>
				</form>
			</div>
		{/if}

		<!-- Product Table -->
		<div class={showProductForm ? 'sek-card overflow-hidden rounded-2xl border xl:col-span-6' : 'sek-card overflow-hidden rounded-2xl border'}>
			<div class="overflow-x-auto">
				<table class="w-full text-left text-xs">
					<thead class="border-b border-current/10 opacity-70">
						<tr>
							<th class="px-4 py-3">Product</th>
							<th class="px-4 py-3">Category</th>
							<th class="px-4 py-3">Stock</th>
							<th class="px-4 py-3">Status</th>
							<th class="px-4 py-3 text-right">Actions</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-current/10">
						{#each paginatedProducts as p}
							<tr>
								<td class="px-4 py-3">
									<div class="flex items-center gap-3">
										{#if p.thumbnail_url || p.gallery?.[0]?.url}
											<img
												src={p.thumbnail_url || p.gallery[0].url}
												alt={p.title}
												class="h-10 w-10 shrink-0 rounded-lg border border-current/15 object-cover"
											/>
										{/if}
										<div>
											<div class="font-semibold">{p.title}</div>
											<div class="text-[11px] opacity-60">{p.sku || 'no-sku'} · {p.variants.length} variants</div>
										</div>
									</div>
								</td>
								<td class="px-4 py-3">
									{p.category_name || '—'}
									{#if p.subcategory_name}
										<div class="text-[10px] opacity-60">└ {p.subcategory_name}</div>
									{/if}
								</td>
								<td class="px-4 py-3">{p.stock_qty}</td>
								<td class="px-4 py-3">
									<span class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize {statusBadgeClass(p.status)}">
										{p.status || 'draft'}
									</span>
								</td>
								<td class="px-4 py-3 text-right whitespace-nowrap">
									<div class="inline-flex gap-1.5">
										<button type="button" onclick={() => applyProductToForm(p, { asCopy: false })} class="sek-control rounded-lg border px-2.5 py-1">Edit</button>
										<button type="button" onclick={() => applyProductToForm(p, { asCopy: true })} class="sek-control rounded-lg border px-2.5 py-1">Copy</button>
										<form method="POST" action="?/archiveProduct" use:enhance={() => async ({ result }) => { await applyAction(result); await invalidateAll(); }}>
											<input type="hidden" name="id" value={p.id} />
											<button type="submit" class="sek-control rounded-lg border px-2.5 py-1">Archive</button>
										</form>
										<form method="POST" action="?/deleteProduct" use:enhance={() => async ({ result }) => { await applyAction(result); await invalidateAll(); }}>
											<input type="hidden" name="id" value={p.id} />
											<button type="submit" class="rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-red-700">Delete</button>
										</form>
									</div>
								</td>
							</tr>
						{:else}
							<tr>
								<td colspan="5" class="px-4 py-8 text-center text-xs opacity-60">
									No products match your current search or filters.
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			{#if filtered.length > pageSize}
				<div class="flex flex-wrap items-center justify-between gap-2 border-t border-current/10 px-4 py-3 text-xs">
					<span class="opacity-70">
						Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length}
					</span>
					<div class="flex items-center gap-1">
						<button
							type="button"
							disabled={safePage <= 1}
							onclick={() => (currentPage = safePage - 1)}
							class="sek-control rounded-lg border px-2.5 py-1 disabled:opacity-40"
						>
							Prev
						</button>
						{#each Array.from({ length: totalPages }, (_, i) => i + 1) as pageNum}
							<button
								type="button"
								onclick={() => (currentPage = pageNum)}
								class="rounded-lg border px-2.5 py-1 font-medium {safePage === pageNum ? 'border-[#2c1f17] bg-[#2c1f17] text-[#faf8f4]' : 'border-current/15'}"
							>
								{pageNum}
							</button>
						{/each}
						<button
							type="button"
							disabled={safePage >= totalPages}
							onclick={() => (currentPage = safePage + 1)}
							class="sek-control rounded-lg border px-2.5 py-1 disabled:opacity-40"
						>
							Next
						</button>
					</div>
				</div>
			{/if}
		</div>
	</div>
