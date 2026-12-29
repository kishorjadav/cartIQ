<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	let search = $state('');
	let modalOpen = $state(false);
	let editing = $state(null);

	let vName = $state('');
	let vMobile = $state('');
	let vAddress = $state('');
	let vWebsite = $state('');
	let vProductId = $state('');

	// Searchable product dropdown state
	let productDropdownOpen = $state(false);
	let productQuery = $state('');

	const filteredProducts = $derived(
		(data.products ?? []).filter((p) => {
			const q = productQuery.trim().toLowerCase();
			if (!q) return true;
			return (
				p.title?.toLowerCase().includes(q) ||
				p.status?.toLowerCase().includes(q)
			);
		})
	);

	const selectedProduct = $derived(
		(data.products ?? []).find((p) => p.id === vProductId) ?? null
	);

	const filteredVendors = $derived(
		(data.vendors ?? []).filter((v) => {
			const q = search.trim().toLowerCase();
			if (!q) return true;
			const titles = (v.product_titles ?? []).join(' ').toLowerCase();
			return (
				v.name?.toLowerCase().includes(q) ||
				v.mobile?.toLowerCase().includes(q) ||
				v.address?.toLowerCase().includes(q) ||
				v.website?.toLowerCase().includes(q) ||
				titles.includes(q)
			);
		})
	);

	function openCreate() {
		editing = null;
		vName = '';
		vMobile = '';
		vAddress = '';
		vWebsite = '';
		vProductId = '';
		productQuery = '';
		productDropdownOpen = false;
		modalOpen = true;
	}

	function openEdit(vendor) {
		editing = vendor;
		vName = vendor.name ?? '';
		vMobile = vendor.mobile ?? '';
		vAddress = vendor.address ?? '';
		vWebsite = vendor.website ?? '';
		vProductId = vendor.product_id ?? '';
		const current = (data.products ?? []).find((p) => p.id === vendor.product_id);
		productQuery = current?.title ?? '';
		productDropdownOpen = false;
		modalOpen = true;
	}

	function closeModal() {
		modalOpen = false;
		productDropdownOpen = false;
		editing = null;
	}

	function selectProduct(prod) {
		if (!prod) {
			vProductId = '';
			productQuery = '';
		} else {
			vProductId = prod.id;
			productQuery = prod.title;
		}
		productDropdownOpen = false;
	}

	function formatWebsite(url) {
		if (!url) return '';
		return /^https?:\/\//i.test(url) ? url : `https://${url}`;
	}
</script>

<div class="vendor-page">
	<div class="page-head">
		<div>
			<h1>Vendors</h1>
			<p class="sub">Manage supplier details linked to your products.</p>
		</div>
		<button type="button" class="btn-primary" onclick={openCreate}>+ Add Vendor</button>
	</div>

	{#if form?.message}
		<div class="banner" class:banner-ok={form.ok} class:banner-err={!form.ok}>
			{form.message}
		</div>
	{/if}

	<div class="toolbar">
		<input
			type="search"
			class="search-input"
			placeholder="Search vendor, product, mobile, address, or website..."
			bind:value={search}
		/>
		<span class="count-pill">
			{filteredVendors.length} {filteredVendors.length === 1 ? 'vendor' : 'vendors'}
		</span>
	</div>

	<div class="table-card">
		<table>
			<thead>
				<tr>
					<th>Vendor</th>
					<th>Product</th>
					<th>Mobile</th>
					<th>Address</th>
					<th>Website</th>
					<th class="col-actions">Actions</th>
				</tr>
			</thead>
			<tbody>
				{#if filteredVendors.length === 0}
					<tr>
						<td colspan="6" class="empty">No vendors found.</td>
					</tr>
				{:else}
					{#each filteredVendors as vendor (vendor.id)}
						<tr>
							<td>
								<div class="vendor-name">{vendor.name}</div>
							</td>
							<td>
								{#if vendor.product_titles?.length}
									<div class="product-tags">
										{#each vendor.product_titles as title}
											<span class="badge">{title}</span>
										{/each}
									</div>
								{:else}
									—
								{/if}
							</td>
							<td>{vendor.mobile || '—'}</td>
							<td class="cell-address">{vendor.address || '—'}</td>
							<td>
								{#if vendor.website}
									<a
										href={formatWebsite(vendor.website)}
										target="_blank"
										rel="noopener noreferrer"
										class="web-link"
									>
										{vendor.website}
									</a>
								{:else}
									—
								{/if}
							</td>
							<td class="col-actions">
								<div class="action-group">
									<button type="button" class="btn-row" onclick={() => openEdit(vendor)}>
										Edit
									</button>
									<form
										method="POST"
										action="?/delete"
										use:enhance={() => {
											return async ({ update }) => {
												await update();
											};
										}}
										onsubmit={(e) => {
											if (
												!confirm(
													`Delete vendor "${vendor.name}"? Linked products will have vendor cleared.`
												)
											) {
												e.preventDefault();
											}
										}}
									>
										<input type="hidden" name="id" value={vendor.id} />
										<button type="submit" class="btn-row btn-delete">Delete</button>
									</form>
								</div>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>
</div>

{#if modalOpen}
	<div class="modal-backdrop" role="presentation" onclick={closeModal}>
		<div
			class="modal-card"
			role="dialog"
			aria-modal="true"
			aria-labelledby="vendor-modal-title"
			onclick={(e) => {
				e.stopPropagation();
				productDropdownOpen = false;
			}}
		>
			<div class="modal-head">
				<h2 id="vendor-modal-title">{editing ? 'Edit Vendor' : 'Add Vendor'}</h2>
				<button type="button" class="close-btn" onclick={closeModal} aria-label="Close">×</button>
			</div>

			<form
				method="POST"
				action={editing ? '?/update' : '?/create'}
				class="modal-form"
				use:enhance={() => {
					return async ({ result, update }) => {
						await update();
						if (result.type === 'success') closeModal();
					};
				}}
			>
				{#if editing}
					<input type="hidden" name="id" value={editing.id} />
				{/if}
				<input type="hidden" name="product_id" value={vProductId} />

				<label class="field">
					<span>Vendor Name *</span>
					<input
						type="text"
						name="name"
						required
						placeholder="e.g. Lymio Apparels"
						bind:value={vName}
					/>
				</label>

				<div class="field combo-wrap" onclick={(e) => e.stopPropagation()}>
					<span>Product <small>(optional · searchable)</small></span>
					<div class="combo-input-row">
						<input
							type="text"
							placeholder="Search & select product title..."
							autocomplete="off"
							bind:value={productQuery}
							onfocus={() => (productDropdownOpen = true)}
							oninput={() => {
								productDropdownOpen = true;
								if (selectedProduct && productQuery !== selectedProduct.title) {
									vProductId = '';
								}
							}}
						/>
						{#if vProductId || productQuery}
							<button
								type="button"
								class="combo-clear"
								onclick={() => selectProduct(null)}
								aria-label="Clear selected product"
							>
								×
							</button>
						{/if}
					</div>

					{#if productDropdownOpen}
						<div class="combo-menu" role="listbox">
							<button
								type="button"
								class="combo-option combo-muted"
								onclick={() => selectProduct(null)}
							>
								No product assigned
							</button>

							{#if filteredProducts.length === 0}
								<div class="combo-empty">No matching products</div>
							{:else}
								{#each filteredProducts as prod (prod.id)}
									<button
										type="button"
										class="combo-option"
										class:selected={prod.id === vProductId}
										onclick={() => selectProduct(prod)}
									>
										<span class="combo-title">{prod.title}</span>
										{#if prod.status}
											<span class="combo-status">{prod.status}</span>
										{/if}
									</button>
								{/each}
							{/if}
						</div>
					{/if}
				</div>

				<label class="field">
					<span>Mobile Number <small>(optional)</small></span>
					<input
						type="tel"
						name="mobile"
						placeholder="e.g. +91 9876543210"
						bind:value={vMobile}
					/>
				</label>

				<label class="field">
					<span>Address <small>(optional)</small></span>
					<textarea
						name="address"
						rows="3"
						placeholder="Street, city, state, pincode"
						bind:value={vAddress}
					></textarea>
				</label>

				<label class="field">
					<span>Website <small>(optional)</small></span>
					<input
						type="text"
						name="website"
						placeholder="https://example.com"
						bind:value={vWebsite}
					/>
				</label>

				<div class="modal-actions">
					<button type="button" class="btn-row" onclick={closeModal}>Cancel</button>
					<button type="submit" class="btn-primary">
						{editing ? 'Save Changes' : 'Create Vendor'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<style>
	.vendor-page {
		padding: 20px;
		max-width: 1200px;
		margin: 0 auto;
	}

	.page-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		margin-bottom: 16px;
	}

	h1 {
		margin: 0;
		font-size: 22px;
		font-weight: 700;
		color: #1c1e1b;
	}

	.sub {
		margin: 4px 0 0;
		font-size: 13px;
		color: #6b6a64;
	}

	.banner {
		margin-bottom: 14px;
		padding: 10px 14px;
		border-radius: 10px;
		font-size: 13px;
		font-weight: 600;
	}
	.banner-ok {
		background: #ecfdf5;
		color: #065f46;
		border: 1px solid #a7f3d0;
	}
	.banner-err {
		background: #fef2f2;
		color: #b91c1c;
		border: 1px solid #fecaca;
	}

	.toolbar {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-bottom: 12px;
	}

	.search-input {
		flex: 1;
		max-width: 420px;
		padding: 9px 12px;
		border-radius: 10px;
		border: 1px solid #d6d0c4;
		background: #fff;
		font-size: 13px;
		color: #1c1e1b;
	}

	.count-pill {
		font-size: 12px;
		font-weight: 600;
		color: #6b6a64;
	}

	.table-card {
		background: #f8f3e9;
		border: 1px solid #dfd8ca;
		border-radius: 14px;
		overflow-x: auto;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
		color: #1c1e1b;
	}

	thead th {
		text-align: left;
		padding: 12px 16px;
		font-size: 12px;
		font-weight: 700;
		color: #5b5952;
		border-bottom: 1px solid #dfd8ca;
		white-space: nowrap;
	}

	tbody td {
		padding: 14px 16px;
		border-bottom: 1px solid #ebe5d8;
		vertical-align: middle;
	}

	tbody tr:last-child td {
		border-bottom: 0;
	}

	.vendor-name {
		font-weight: 700;
	}

	.product-tags {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.cell-address {
		max-width: 240px;
		color: #4f4e48;
	}

	.web-link {
		color: #1d4ed8;
		text-decoration: none;
		word-break: break-all;
	}
	.web-link:hover {
		text-decoration: underline;
	}

	.badge {
		display: inline-block;
		padding: 3px 10px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 600;
		background: #ecfdf5;
		color: #047857;
		border: 1px solid #a7f3d0;
	}

	.col-actions {
		text-align: right;
		white-space: nowrap;
	}

	.action-group {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}

	.btn-primary {
		padding: 9px 16px;
		border: 0;
		border-radius: 10px;
		background: #1c1e1b;
		color: #fff;
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
	}

	.btn-row {
		padding: 6px 12px;
		border: 1px solid #cfc8b8;
		border-radius: 8px;
		background: #fff;
		color: #1c1e1b;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
	}

	.btn-delete {
		color: #b91c1c;
		border-color: #f3c4c4;
		background: #fff8f8;
	}

	.empty {
		text-align: center;
		padding: 28px;
		color: #6b6a64;
	}

	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(28, 30, 27, 0.45);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px;
		z-index: 50;
	}

	.modal-card {
		width: 100%;
		max-width: 480px;
		background: #fff;
		border-radius: 16px;
		padding: 20px;
		box-shadow: 0 20px 50px rgba(0, 0, 0, 0.2);
	}

	.modal-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 14px;
	}

	.modal-head h2 {
		margin: 0;
		font-size: 18px;
		font-weight: 700;
	}

	.close-btn {
		border: 0;
		background: transparent;
		font-size: 22px;
		line-height: 1;
		color: #6b6a64;
		cursor: pointer;
	}

	.modal-form {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 5px;
		font-size: 13px;
		font-weight: 600;
		color: #1c1e1b;
	}

	.field small {
		font-weight: 400;
		color: #6b6a64;
	}

	.field input,
	.field textarea {
		padding: 9px 12px;
		border-radius: 10px;
		border: 1px solid #d6d0c4;
		font-size: 13px;
		font-family: inherit;
	}

	.combo-wrap {
		position: relative;
	}

	.combo-input-row {
		position: relative;
		display: flex;
		align-items: center;
	}

	.combo-input-row input {
		width: 100%;
		padding-right: 32px;
	}

	.combo-clear {
		position: absolute;
		right: 8px;
		border: 0;
		background: transparent;
		font-size: 18px;
		line-height: 1;
		color: #6b6a64;
		cursor: pointer;
	}

	.combo-menu {
		position: absolute;
		top: calc(100% + 4px);
		left: 0;
		right: 0;
		max-height: 220px;
		overflow-y: auto;
		background: #fff;
		border: 1px solid #d6d0c4;
		border-radius: 10px;
		box-shadow: 0 12px 28px rgba(0, 0, 0, 0.14);
		z-index: 60;
		padding: 4px;
	}

	.combo-option {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 8px 10px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		text-align: left;
		font-size: 13px;
		color: #1c1e1b;
		cursor: pointer;
	}

	.combo-option:hover,
	.combo-option.selected {
		background: #f4efe4;
	}

	.combo-muted {
		color: #6b6a64;
		font-style: italic;
	}

	.combo-status {
		font-size: 11px;
		color: #6b6a64;
		text-transform: lowercase;
	}

	.combo-empty {
		padding: 10px;
		font-size: 12px;
		color: #6b6a64;
		text-align: center;
	}

	.modal-actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		margin-top: 6px;
	}
</style>