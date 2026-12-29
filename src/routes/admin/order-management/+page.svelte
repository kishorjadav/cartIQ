<script>
	let { data } = $props();

	let orders = $state(Array.isArray(data?.orders) ? data.orders : []);
	let vendors = $state(Array.isArray(data?.vendors) ? data.vendors : []);
	let stats = $state(
		data?.stats ?? { totalOrders: 0, openOrders: 0, inTransit: 0, paidRevenue: 0 }
	);
	let pagination = $state(
		data?.pagination ?? { page: 1, pageSize: 10, total: 0, totalPages: 1 }
	);
	let search = $state(data?.q ?? '');
	let statusFilter = $state(data?.status ?? 'all');
	let loading = $state(false);
	let banner = $state(
		data?.loadError ? { type: 'err', text: data.loadError } : { type: '', text: '' }
	);

	let activeOrder = $state(null);
	let editForm = $state({
		status: 'pending',
		paymentStatus: 'pending',
		orderDate: '',
		externalOrderId: '',
		vendorId: '',
		sourceUrl: '',
		shippingAgent: '',
		trackingNumber: '',
		notes: ''
	});
	let saving = $state(false);
	let deleting = $state(false);
	let syncingPayment = $state(false);
	let refundingPayment = $state(false);
	let paymentNotice = $state('');

	// Searchable vendor dropdown state
	let vendorDropdownOpen = $state(false);
	let vendorQuery = $state('');

	const STATUS_OPTIONS = [
		'pending',
		'confirmed',
		'processing',
		'shipped',
		'delivered',
		'cancelled',
		'refunded'
	];

	const PAYMENT_OPTIONS = ['pending', 'paid', 'failed', 'refunded'];

	const SHIPPING_AGENTS = [
		{ value: 'ekart', label: 'Ekart' },
		{ value: 'bluedart', label: 'BlueDart' },
		{ value: 'delhivery', label: 'Delhivery' },
		{ value: 'shiprocket', label: 'Shiprocket' },
		{ value: 'india_post', label: 'India Post' },
		{ value: 'dtdc', label: 'DTDC' },
		{ value: 'shadowfax', label: 'Shadowfax' },
		{ value: 'xpressbees', label: 'Xpressbees' },
		{ value: 'other', label: 'Other' }
	];

	const filteredVendors = $derived(
		vendors.filter((v) => {
			const q = vendorQuery.trim().toLowerCase();
			if (!q) return true;
			return (
				v.name?.toLowerCase().includes(q) ||
				v.mobile?.toLowerCase().includes(q) ||
				v.website?.toLowerCase().includes(q)
			);
		})
	);

	const selectedVendor = $derived(vendors.find((v) => v.id === editForm.vendorId) ?? null);

	$effect(() => {
		orders = Array.isArray(data?.orders) ? data.orders : [];
		vendors = Array.isArray(data?.vendors) ? data.vendors : [];
		stats = data?.stats ?? { totalOrders: 0, openOrders: 0, inTransit: 0, paidRevenue: 0 };
		pagination = data?.pagination ?? { page: 1, pageSize: 10, total: 0, totalPages: 1 };
		if (data?.loadError) {
			banner = { type: 'err', text: data.loadError };
		}
	});

	function setBanner(type, text) {
		banner = { type, text };
	}

	function toDateInputValue(isoOrDate) {
		if (!isoOrDate) return '';
		const d = new Date(isoOrDate);
		if (Number.isNaN(d.getTime())) return '';
		return d.toISOString().slice(0, 10);
	}

	function formatAgentLabel(value) {
		if (!value) return '';
		return SHIPPING_AGENTS.find((a) => a.value === value)?.label ?? value.replaceAll('_', ' ');
	}

	function mergeOrderRow(prev, next) {
		if (!next) return prev;
		return {
			...prev,
			...next,
			items: next.items ?? prev.items ?? [],
			shipping_address: next.shipping_address ?? prev.shipping_address ?? '',
			vendor_id: next.vendor_id ?? prev.vendor_id ?? null,
			vendor_name: next.vendor_name ?? prev.vendor_name ?? null,
			external_order_id: next.external_order_id ?? prev.external_order_id ?? null,
			source_url: next.source_url ?? prev.source_url ?? null,
			order_date: next.order_date ?? prev.order_date ?? null,
			shipping_agent: next.shipping_agent ?? prev.shipping_agent ?? null,
			tracking_number: next.tracking_number ?? prev.tracking_number ?? null,
			payment_provider: next.payment_provider ?? prev.payment_provider ?? null,
			gateway_order_id: next.gateway_order_id ?? prev.gateway_order_id ?? null,
			gateway_payment_id: next.gateway_payment_id ?? prev.gateway_payment_id ?? null,
			paid_at: next.paid_at ?? prev.paid_at ?? null
		};
	}

	async function parseJsonSafe(res) {
		const contentType = res.headers.get('content-type') || '';
		if (contentType.includes('application/json')) {
			return await res.json().catch(() => ({}));
		}
		return { message: `HTTP ${res.status} (${res.statusText})` };
	}

	async function fetchOrders(
		targetPage = pagination.page,
		targetSize = pagination.pageSize,
		targetStatus = statusFilter
	) {
		loading = true;
		try {
			const params = new URLSearchParams({
				page: String(targetPage),
				pageSize: String(targetSize)
			});
			if (search.trim()) params.set('q', search.trim());
			if (targetStatus && targetStatus !== 'all') params.set('status', targetStatus);

			const res = await fetch(`/api/admin/orders?${params.toString()}`, {
				cache: 'no-store'
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Failed to load orders.');
				return;
			}

			const prevById = new Map(orders.map((o) => [o.id, o]));
			orders = (payload.orders ?? []).map((row) =>
				prevById.has(row.id) ? mergeOrderRow(prevById.get(row.id), row) : row
			);

			if (payload.stats) stats = payload.stats;
			pagination = payload.pagination ?? {
				page: targetPage,
				pageSize: targetSize,
				total: orders.length,
				totalPages: 1
			};
		} finally {
			loading = false;
		}
	}

	function handleFilterSubmit(e) {
		e.preventDefault();
		fetchOrders(1, pagination.pageSize, statusFilter);
	}

	function openDrawer(order) {
		activeOrder = order;
		paymentNotice = '';
		editForm = {
			status: (order.status || 'pending').toLowerCase(),
			paymentStatus: (order.payment_status || 'pending').toLowerCase(),
			orderDate: toDateInputValue(order.order_date || order.created_at),
			externalOrderId: order.external_order_id || '',
			vendorId: order.vendor_id || '',
			sourceUrl: order.source_url || '',
			shippingAgent: (order.shipping_agent || '').toLowerCase(),
			trackingNumber: order.tracking_number || '',
			notes: order.notes || ''
		};
		vendorQuery = order.vendor_name || '';
		vendorDropdownOpen = false;
	}

	function closeDrawer() {
		activeOrder = null;
		vendorDropdownOpen = false;
		paymentNotice = '';
	}

	function selectVendor(vendor) {
		if (!vendor) {
			editForm.vendorId = '';
			vendorQuery = '';
		} else {
			editForm.vendorId = vendor.id;
			vendorQuery = vendor.name;
		}
		vendorDropdownOpen = false;
	}

	async function syncOrderPayment(orderId) {
		if (!orderId || syncingPayment) return;
		syncingPayment = true;
		paymentNotice = '';
		try {
			const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/sync-payment`, {
				method: 'POST'
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok || !payload?.ok) {
				paymentNotice = payload?.message || 'Unable to sync payment status.';
				return;
			}
			const updated = payload.order;
			activeOrder = mergeOrderRow(activeOrder, updated);
			editForm.paymentStatus = (updated.payment_status || editForm.paymentStatus).toLowerCase();
			editForm.status = (updated.status || editForm.status).toLowerCase();
			orders = orders.map((o) => (o.id === updated.id ? mergeOrderRow(o, updated) : o));
			paymentNotice = `Synced: ${updated.payment_status}`;
			await fetchOrders(pagination.page, pagination.pageSize, statusFilter);
		} catch {
			paymentNotice = 'Network error while syncing payment.';
		} finally {
			syncingPayment = false;
		}
	}

	async function refundOrderPayment(orderId) {
		if (!orderId || refundingPayment) return;
		const confirmed = window.confirm('Initiate a full Razorpay refund for this order?');
		if (!confirmed) return;

		refundingPayment = true;
		paymentNotice = '';
		try {
			const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/refund`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({})
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok || !payload?.ok) {
				paymentNotice = payload?.message || 'Unable to process refund.';
				return;
			}
			const updated = payload.order;
			activeOrder = mergeOrderRow(activeOrder, updated);
			editForm.paymentStatus = (updated.payment_status || editForm.paymentStatus).toLowerCase();
			editForm.status = (updated.status || editForm.status).toLowerCase();
			orders = orders.map((o) => (o.id === updated.id ? mergeOrderRow(o, updated) : o));
			paymentNotice = `Refund initiated (${payload.refund?.id || 'ok'})`;
			await fetchOrders(pagination.page, pagination.pageSize, statusFilter);
		} catch {
			paymentNotice = 'Network error while initiating refund.';
		} finally {
			refundingPayment = false;
		}
	}

	async function handleSaveOrder(e) {
		e.preventDefault();
		if (!activeOrder) return;
		saving = true;
		setBanner('', '');
		try {
			const res = await fetch(`/api/admin/orders/${encodeURIComponent(activeOrder.id)}`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					...editForm,
					vendorId: editForm.vendorId || null,
					shippingAgent: editForm.shippingAgent || null,
					externalOrderId: editForm.externalOrderId.trim() || null,
					sourceUrl: editForm.sourceUrl.trim() || null,
					orderDate: editForm.orderDate
						? new Date(`${editForm.orderDate}T00:00:00Z`).toISOString()
						: null
				})
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Could not update order.');
				return;
			}
			const updated = payload.order;
			if (updated) {
				orders = orders.map((o) => (o.id === activeOrder.id ? mergeOrderRow(o, updated) : o));
			}
			setBanner('ok', `Updated order ${activeOrder.order_number || activeOrder.id}.`);
			closeDrawer();
			await fetchOrders(pagination.page, pagination.pageSize, statusFilter);
		} catch {
			setBanner('err', 'Network error while updating order.');
		} finally {
			saving = false;
		}
	}

	async function handleDeleteOrder(order = activeOrder) {
		if (!order || deleting) return;

		const label = order.order_number || order.id;
		const confirmed = window.confirm(`Delete order ${label}? This cannot be undone.`);
		if (!confirmed) return;

		deleting = true;
		setBanner('', '');
		try {
			const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
				method: 'DELETE'
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Could not delete order.');
				return;
			}

			orders = orders.filter((o) => o.id !== order.id);
			if (activeOrder?.id === order.id) {
				closeDrawer();
			}
			setBanner('ok', `Deleted order ${label}.`);

			const nextPage =
				orders.length === 0 && pagination.page > 1 ? pagination.page - 1 : pagination.page;
			await fetchOrders(nextPage, pagination.pageSize, statusFilter);
		} catch {
			setBanner('err', 'Network error while deleting order.');
		} finally {
			deleting = false;
		}
	}

	function formatCurrency(amount, currency = 'INR') {
		return new Intl.NumberFormat('en-IN', {
			style: 'currency',
			currency: currency || 'INR',
			maximumFractionDigits: 0
		}).format(Number(amount || 0));
	}

	const rangeStart = $derived(
		pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1
	);
	const rangeEnd = $derived(Math.min(pagination.page * pagination.pageSize, pagination.total));
</script>

<section class="orders-page">
	<div class="orders-shell">
		<header class="hero-card">
			<div class="hero-top">
				<div class="hero-copy">
					<p class="eyebrow">Treasure Of Memories · Admin</p>
					<h1>Order <span class="accent">Management</span></h1>
					<p class="subtitle">
						Track fulfillment status, verify payments, assign vendors & couriers, and update notes.
					</p>
				</div>
				<div class="hero-actions">
					<a href="/admin" class="ghost-btn">← Admin Home</a>
					<button
						type="button"
						class="cta-btn"
						onclick={() => fetchOrders(pagination.page, pagination.pageSize, statusFilter)}
						disabled={loading}
					>
						{loading ? 'Syncing...' : 'Refresh Orders'}
					</button>
				</div>
			</div>

			<div class="stats-grid">
				<div class="stat-pill">
					<span class="stat-label">Total Orders</span>
					<strong class="stat-value">{stats.totalOrders}</strong>
				</div>
				<div class="stat-pill">
					<span class="stat-label">Open / Processing</span>
					<strong class="stat-value">{stats.openOrders}</strong>
				</div>
				<div class="stat-pill">
					<span class="stat-label">In Transit</span>
					<strong class="stat-value">{stats.inTransit}</strong>
				</div>
				<div class="stat-pill accent-stat">
					<span class="stat-label">Paid Revenue</span>
					<strong class="stat-value">{formatCurrency(stats.paidRevenue)}</strong>
				</div>
			</div>

			<form class="toolbar" onsubmit={handleFilterSubmit}>
				<input
					type="search"
					class="search-input"
					placeholder="Search order #, gateway ID, vendor, customer, email, or phone..."
					bind:value={search}
				/>
				<select
					class="filter-select"
					aria-label="Filter by order status"
					bind:value={statusFilter}
					onchange={() => fetchOrders(1, pagination.pageSize, statusFilter)}
				>
					<option value="all">All statuses</option>
					{#each STATUS_OPTIONS as opt}
						<option value={opt}>{opt.replaceAll('_', ' ')}</option>
					{/each}
				</select>
				<button type="submit" class="ghost-btn" disabled={loading}>Filter</button>
			</form>
		</header>

		{#if banner.text}
			<div
				class="banner"
				class:banner-ok={banner.type === 'ok'}
				class:banner-err={banner.type === 'err'}
			>
				{banner.text}
			</div>
		{/if}

		<div class="table-card">
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th>Order</th>
							<th>Customer</th>
							<th>Items</th>
							<th>Vendor / Courier</th>
							<th>Total</th>
							<th>Payment</th>
							<th>Status</th>
							<th class="right">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#if orders.length === 0}
							<tr>
								<td colspan="8" class="empty-cell">No matching orders found.</td>
							</tr>
						{:else}
							{#each orders as order (order.id)}
								<tr>
									<td>
										<div class="order-num">{order.order_number || order.id}</div>
										<div class="muted-sub">
											{order.order_date || order.created_at
												? new Date(order.order_date || order.created_at).toLocaleDateString('en-IN')
												: '—'}
											{#if order.external_order_id}
												· ID: {order.external_order_id}
											{/if}
										</div>
									</td>
									<td>
										<div class="customer-name">{order.customer_name || '—'}</div>
										<div class="muted-sub">{order.customer_email || order.customer_phone || ''}</div>
									</td>
									<td>
										{#if order.items?.length}
											<div class="order-items">
												{#each order.items.slice(0, 2) as item, i (item.sku || item.title || i)}
													<div class="order-item-row">
														{#if item.image_url}
															<img src={item.image_url} alt={item.title} class="item-thumb" />
														{/if}
														<div class="min-w-0">
															<div class="customer-name">{item.title} ×{item.quantity}</div>
															{#if item.spec || item.sku}
																<div class="muted-sub">
																	{[item.spec, item.sku ? `SKU: ${item.sku}` : '']
																		.filter(Boolean)
																		.join(' · ')}
																</div>
															{/if}
														</div>
													</div>
												{/each}
												{#if order.items.length > 2}
													<div class="muted-sub">+{order.items.length - 2} more</div>
												{/if}
											</div>
										{:else}
											<span class="muted-sub">{order.items_count || 1} item(s)</span>
										{/if}
									</td>
									<td>
										<div class="customer-name">{order.vendor_name || '—'}</div>
										<div class="muted-sub">
											{order.shipping_agent ? formatAgentLabel(order.shipping_agent) : 'No agent'}
											{#if order.tracking_number}
												· {order.tracking_number}
											{/if}
										</div>
									</td>
									<td class="amount-cell">
										{formatCurrency(order.total_amount, order.currency)}
									</td>
									<td>
										<span
											class="badge"
											class:paid={(order.payment_status || '').toLowerCase() === 'paid'}
										>
											{order.payment_status || 'pending'}
										</span>
										{#if order.payment_provider}
											<div class="muted-sub">{order.payment_provider}</div>
										{/if}
									</td>
									<td>
										<span
											class="badge"
											class:shipped={['shipped', 'delivered'].includes(
												(order.status || '').toLowerCase()
											)}
											class:cancelled={['cancelled', 'refunded'].includes(
												(order.status || '').toLowerCase()
											)}
										>
											{(order.status || 'pending').replaceAll('_', ' ')}
										</span>
									</td>
									<td class="right actions-cell">
										<button type="button" class="mini-btn" onclick={() => openDrawer(order)}>
											Manage
										</button>
										<button
											type="button"
											class="mini-btn danger-mini"
											disabled={deleting}
											onclick={() => handleDeleteOrder(order)}
										>
											Delete
										</button>
									</td>
								</tr>
							{/each}
						{/if}
					</tbody>
				</table>
			</div>

			<div class="pagination-bar">
				<div class="pagination-meta">
					Showing <strong>{rangeStart}–{rangeEnd}</strong> of <strong>{pagination.total}</strong>
				</div>
				<div class="pagination-controls">
					<select
						class="size-select"
						aria-label="Rows per page"
						value={pagination.pageSize}
						onchange={(e) => fetchOrders(1, Number(e.currentTarget.value), statusFilter)}
					>
						<option value={10}>10 / page</option>
						<option value={25}>25 / page</option>
						<option value={50}>50 / page</option>
					</select>
					<button
						type="button"
						class="ghost-btn"
						disabled={loading || pagination.page <= 1}
						onclick={() => fetchOrders(pagination.page - 1, pagination.pageSize, statusFilter)}
					>
						← Prev
					</button>
					<span class="page-indicator">
						Page {pagination.page} of {pagination.totalPages}
					</span>
					<button
						type="button"
						class="ghost-btn"
						disabled={loading || pagination.page >= pagination.totalPages}
						onclick={() => fetchOrders(pagination.page + 1, pagination.pageSize, statusFilter)}
					>
						Next →
					</button>
				</div>
			</div>
		</div>
	</div>

	{#if activeOrder}
		<div
			class="modal-backdrop"
			role="dialog"
			aria-modal="true"
			aria-label="Manage order"
			onclick={closeDrawer}
		>
			<form
				class="modal-card"
				onsubmit={handleSaveOrder}
				onclick={(e) => {
					e.stopPropagation();
					vendorDropdownOpen = false;
				}}
			>
				<div class="modal-head">
					<div class="min-w-0">
						<p class="eyebrow">Order Fulfillment</p>
						<h2 class="modal-title">{activeOrder.order_number || activeOrder.id}</h2>
						<p class="muted-sub">
							{activeOrder.customer_name} · {activeOrder.customer_email || ''}
						</p>
					</div>
					<button type="button" class="ghost-btn" onclick={closeDrawer}>Close</button>
				</div>

				<div class="modal-section">
					<div class="section-head">
						<span class="section-kicker">Order & Payment</span>
					</div>

					<div class="form-grid">
						<label class="field">
							<span>Order Status</span>
							<select class="pill-input" bind:value={editForm.status}>
								{#each STATUS_OPTIONS as opt}
									<option value={opt}>{opt.replaceAll('_', ' ')}</option>
								{/each}
							</select>
						</label>

						<label class="field">
							<span>Payment Status</span>
							<select class="pill-input" bind:value={editForm.paymentStatus}>
								{#each PAYMENT_OPTIONS as opt}
									<option value={opt}>{opt}</option>
								{/each}
							</select>
						</label>
					</div>
				</div>

				<div class="modal-section gateway-section">
					<div class="section-head">
						<span class="section-kicker">Gateway & Reconciliation</span>
						<span class="vendor-chip">{activeOrder.payment_provider || 'manual'}</span>
					</div>

					<div class="gateway-grid">
						<div class="gateway-cell">
							<span class="gateway-label">Gateway Order</span>
							<span class="gateway-mono">{activeOrder.gateway_order_id || '—'}</span>
						</div>
						<div class="gateway-cell">
							<span class="gateway-label">Payment ID</span>
							<span class="gateway-mono">{activeOrder.gateway_payment_id || '—'}</span>
						</div>
						<div class="gateway-cell">
							<span class="gateway-label">Paid At</span>
							<span class="gateway-val">
								{activeOrder.paid_at
									? new Date(activeOrder.paid_at).toLocaleString('en-IN')
									: '—'}
							</span>
						</div>
					</div>

					{#if paymentNotice}
						<div class="gateway-notice">{paymentNotice}</div>
					{/if}

					<div class="gateway-actions">
						<button
							type="button"
							class="ghost-btn"
							disabled={!activeOrder.gateway_order_id || syncingPayment || refundingPayment}
							onclick={() => syncOrderPayment(activeOrder.id)}
						>
							{syncingPayment ? 'Syncing...' : 'Sync from Razorpay'}
						</button>

						{#if editForm.paymentStatus === 'paid' && activeOrder.gateway_payment_id}
							<button
								type="button"
								class="danger-btn"
								disabled={refundingPayment || syncingPayment}
								onclick={() => refundOrderPayment(activeOrder.id)}
							>
								{refundingPayment ? 'Refunding...' : 'Refund Payment'}
							</button>
						{/if}
					</div>
				</div>

				<div class="modal-section vendor-section">
					<div class="section-head">
						<span class="section-kicker">Vendor Details</span>
						{#if selectedVendor}
							<span class="vendor-chip">
								{selectedVendor.mobile || selectedVendor.website || 'Linked'}
							</span>
						{/if}
					</div>

					<div class="field combo-wrap" onclick={(e) => e.stopPropagation()}>
						<span>Vendor (Searchable)</span>
						<div class="combo-row">
							<input
								class="pill-input"
								type="text"
								autocomplete="off"
								placeholder="Search vendor name, mobile, or website..."
								bind:value={vendorQuery}
								onfocus={() => (vendorDropdownOpen = true)}
								oninput={() => {
									vendorDropdownOpen = true;
									if (selectedVendor && vendorQuery !== selectedVendor.name) {
										editForm.vendorId = '';
									}
								}}
							/>
							{#if editForm.vendorId || vendorQuery}
								<button
									type="button"
									class="combo-clear"
									aria-label="Clear vendor"
									onclick={() => selectVendor(null)}
								>
									×
								</button>
							{/if}
						</div>

						{#if vendorDropdownOpen}
							<div class="combo-menu" role="listbox">
								<button
									type="button"
									class="combo-option combo-muted"
									onclick={() => selectVendor(null)}
								>
									No vendor assigned
								</button>
								{#if filteredVendors.length === 0}
									<div class="combo-empty">No matching vendors</div>
								{:else}
									{#each filteredVendors as vendor (vendor.id)}
										<button
											type="button"
											class="combo-option"
											class:selected={vendor.id === editForm.vendorId}
											onclick={() => selectVendor(vendor)}
										>
											<span>{vendor.name}</span>
											{#if vendor.mobile}
												<span class="combo-meta">{vendor.mobile}</span>
											{/if}
										</button>
									{/each}
								{/if}
							</div>
						{/if}
					</div>

					<div class="form-grid">
						<label class="field">
							<span>Order Date</span>
							<input class="pill-input" type="date" bind:value={editForm.orderDate} />
						</label>

						<label class="field">
							<span>Vendor Order ID</span>
							<input
								class="pill-input"
								type="text"
								placeholder="e.g. AMZ-408 / FK-9921"
								bind:value={editForm.externalOrderId}
							/>
						</label>
					</div>

					<label class="field">
						<span>Source URL</span>
						<input
							class="pill-input"
							type="url"
							placeholder="https://vendor-site.com/product/..."
							bind:value={editForm.sourceUrl}
						/>
					</label>
				</div>

				<div class="modal-section">
					<div class="section-head">
						<span class="section-kicker">Ordered Items & Delivery</span>
					</div>

					{#if activeOrder.shipping_address}
						<div class="muted-sub wrap-text">
							<strong>Address:</strong> {activeOrder.shipping_address}
						</div>
					{/if}

					{#if activeOrder.items?.length}
						<div class="order-items">
							{#each activeOrder.items as item, i (item.sku || item.title || i)}
								<div class="order-item-row">
									{#if item.image_url}
										<img src={item.image_url} alt={item.title} class="item-thumb" />
									{/if}
									<div class="min-w-0">
										<div class="customer-name">{item.title} ×{item.quantity}</div>
										{#if item.spec || item.sku}
											<div class="muted-sub">
												{[item.spec, item.sku ? `SKU: ${item.sku}` : ''].filter(Boolean).join(' · ')}
											</div>
										{/if}
									</div>
								</div>
							{/each}
						</div>
					{:else}
						<div class="muted-sub">No structured items found in notes.</div>
					{/if}
				</div>

				<div class="modal-section">
					<div class="section-head">
						<span class="section-kicker">Dispatch & Notes</span>
					</div>

					<div class="form-grid">
						<label class="field">
							<span>Shipping Agent</span>
							<select class="pill-input" bind:value={editForm.shippingAgent}>
								<option value="">Select shipping agent</option>
								{#each SHIPPING_AGENTS as agent}
									<option value={agent.value}>{agent.label}</option>
								{/each}
							</select>
						</label>

						<label class="field">
							<span>Tracking Number / AWB</span>
							<input
								class="pill-input"
								type="text"
								placeholder="e.g. AWB / tracking code"
								bind:value={editForm.trackingNumber}
							/>
						</label>
					</div>

					<label class="field">
						<span>Internal / Print Notes</span>
						<textarea
							class="pill-input notes-area"
							rows="3"
							placeholder="Frame size, video link status, WhatsApp confirmation..."
							bind:value={editForm.notes}
						></textarea>
					</label>
				</div>

				<div class="panel-actions modal-footer">
					<button
						type="button"
						class="danger-btn"
						disabled={saving || deleting}
						onclick={() => handleDeleteOrder(activeOrder)}
					>
						{deleting ? 'Deleting...' : 'Delete Order'}
					</button>
					<div class="footer-right">
						<button type="button" class="ghost-btn" onclick={closeDrawer}>Cancel</button>
						<button type="submit" class="cta-btn" disabled={saving || deleting}>
							{saving ? 'Saving...' : 'Save Order →'}
						</button>
					</div>
				</div>
			</form>
		</div>
	{/if}
</section>

<style>
	.orders-page {
		min-height: calc(100vh - 64px);
		width: 100%;
		min-width: 0;
		padding: 20px 14px 84px;
		background:
			radial-gradient(circle at 18% 8%, rgba(247, 206, 202, 0.72), transparent 45%),
			radial-gradient(circle at 88% 92%, rgba(244, 214, 208, 0.6), transparent 45%),
			#f7f3ee;
		box-sizing: border-box;
	}

	.orders-shell {
		width: 100%;
		max-width: 1120px;
		min-width: 0;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.hero-card,
	.table-card {
		width: 100%;
		min-width: 0;
		background: #ffffff;
		border-radius: 28px;
		border: 1px solid rgba(28, 30, 27, 0.08);
		box-shadow: 0 20px 44px -26px rgba(28, 30, 27, 0.22);
		overflow: hidden;
		box-sizing: border-box;
	}

	.hero-card {
		padding: 20px;
		background: linear-gradient(180deg, #fce8e5 0%, #fff7f5 65%, #ffffff 100%);
	}

	.hero-top {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 14px;
	}

	.hero-copy,
	.min-w-0 {
		min-width: 0;
	}

	.eyebrow {
		margin: 0;
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: #c82514;
	}

	h1 {
		margin: 4px 0 0;
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 28px;
		line-height: 1.15;
		color: #1c1e1b;
	}

	.accent {
		color: #e12611;
	}

	.subtitle {
		margin: 6px 0 0;
		font-size: 13px;
		color: #4b4d48;
	}

	.hero-actions,
	.panel-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}

	.stats-grid {
		margin-top: 16px;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 10px;
	}

	.stat-pill {
		background: #ffffff;
		border: 1px solid rgba(28, 30, 27, 0.09);
		border-radius: 18px;
		padding: 12px 14px;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.stat-pill.accent-stat {
		background: #fff5f3;
		border-color: rgba(225, 38, 17, 0.22);
	}

	.stat-label {
		font-size: 11px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: #5c5e58;
	}

	.stat-value {
		font-size: 18px;
		color: #1c1e1b;
	}

	.toolbar {
		margin-top: 14px;
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: center;
	}

	.search-input,
	.pill-input,
	.filter-select {
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
		padding: 11px 14px;
		border-radius: 15px;
		border: 1px solid rgba(28, 30, 27, 0.14);
		background: #ffffff;
		font-size: 13.5px;
		color: #1c1e1b;
		outline: none;
		transition: border-color 0.15s ease, box-shadow 0.15s ease;
	}

	.search-input:focus,
	.pill-input:focus,
	.filter-select:focus {
		border-color: #e12611;
		box-shadow: 0 0 0 3px rgba(225, 38, 17, 0.12);
	}

	.search-input {
		flex: 1 1 240px;
		width: auto;
	}

	.filter-select {
		width: auto;
		text-transform: capitalize;
		font-weight: 600;
	}

	.notes-area {
		resize: vertical;
		min-height: 76px;
		font-family: inherit;
	}

	.cta-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 11px 18px;
		border: 0;
		border-radius: 999px;
		background: linear-gradient(90deg, #ef2b12 0%, #c81b09 100%);
		color: #ffffff;
		font-size: 13px;
		font-weight: 700;
		cursor: pointer;
		white-space: nowrap;
		box-shadow: 0 10px 20px -8px rgba(225, 38, 17, 0.55);
	}

	.ghost-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 10px 14px;
		border-radius: 999px;
		border: 1px solid rgba(28, 30, 27, 0.16);
		background: #ffffff;
		color: #1c1e1b;
		font-size: 12.5px;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
		white-space: nowrap;
	}

	.danger-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 10px 14px;
		border-radius: 999px;
		border: 1px solid rgba(185, 28, 28, 0.3);
		background: #fef2f2;
		color: #b91c1c;
		font-size: 12.5px;
		font-weight: 700;
		cursor: pointer;
		white-space: nowrap;
	}

	.banner {
		padding: 12px 16px;
		border-radius: 16px;
		font-size: 13px;
		font-weight: 600;
	}

	.banner-ok {
		background: #ecfdf5;
		color: #065f46;
		border: 1px solid rgba(5, 150, 105, 0.25);
	}

	.banner-err {
		background: #fef2f2;
		color: #b91c1c;
		border: 1px solid rgba(220, 38, 38, 0.25);
	}

	.table-wrap {
		width: 100%;
		overflow-x: auto;
	}

	table {
		width: 100%;
		min-width: 840px;
		border-collapse: collapse;
		font-size: 13.5px;
	}

	th,
	td {
		padding: 13px 16px;
		text-align: left;
		border-bottom: 1px solid rgba(28, 30, 27, 0.07);
		color: #1c1e1b;
		vertical-align: middle;
	}

	th {
		font-size: 11px;
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: #5c5e58;
		background: #faf8f6;
		white-space: nowrap;
	}

	.right {
		text-align: right;
	}

	.actions-cell {
		display: flex;
		justify-content: flex-end;
		gap: 6px;
	}

	.order-num,
	.customer-name,
	.amount-cell {
		font-weight: 700;
	}

	.muted-sub {
		font-size: 12px;
		color: #5c5e58;
		white-space: nowrap;
	}

	.wrap-text {
		white-space: normal;
	}

	.order-items {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.order-item-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.item-thumb {
		width: 36px;
		height: 36px;
		border-radius: 8px;
		object-fit: cover;
		flex-shrink: 0;
		border: 1px solid rgba(28, 30, 27, 0.08);
	}

	.empty-cell {
		text-align: center;
		padding: 28px 16px;
		color: #5c5e58;
	}

	.badge {
		display: inline-block;
		padding: 4px 10px;
		border-radius: 999px;
		font-size: 11.5px;
		font-weight: 700;
		text-transform: capitalize;
		background: #f3f1ee;
		color: #5c5e58;
		white-space: nowrap;
	}

	.badge.paid,
	.badge.shipped {
		background: #ecfdf5;
		color: #065f46;
	}

	.badge.cancelled {
		background: #fce8e5;
		color: #c82514;
	}

	.mini-btn {
		padding: 6px 12px;
		border-radius: 999px;
		border: 1px solid rgba(28, 30, 27, 0.16);
		background: #ffffff;
		color: #1c1e1b;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
	}

	.danger-mini {
		color: #b91c1c;
		border-color: rgba(185, 28, 28, 0.28);
		background: #fff5f5;
	}

	.pagination-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 14px 18px;
		background: #faf8f6;
		border-top: 1px solid rgba(28, 30, 27, 0.08);
	}

	.pagination-meta,
	.page-indicator {
		font-size: 12.5px;
		color: #5c5e58;
	}

	.page-indicator {
		font-weight: 700;
		color: #1c1e1b;
	}

	.pagination-controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.size-select {
		padding: 9px 12px;
		border-radius: 999px;
		border: 1px solid rgba(28, 30, 27, 0.16);
		background: #ffffff;
		font-size: 12.5px;
		font-weight: 600;
	}

	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(28, 30, 27, 0.5);
		backdrop-filter: blur(4px);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px;
		z-index: 60;
	}

	.modal-card {
		width: 100%;
		max-width: 620px;
		max-height: 90dvh;
		overflow-y: auto;
		background: #ffffff;
		border-radius: 28px;
		padding: 22px;
		display: flex;
		flex-direction: column;
		gap: 14px;
		box-shadow: 0 28px 64px rgba(28, 30, 27, 0.34);
		box-sizing: border-box;
	}

	.modal-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		padding-bottom: 10px;
		border-bottom: 1px solid rgba(28, 30, 27, 0.08);
	}

	.modal-title {
		margin: 4px 0 0;
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 20px;
		color: #1c1e1b;
	}

	.modal-section {
		background: #faf8f6;
		border: 1px solid rgba(28, 30, 27, 0.08);
		border-radius: 20px;
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.vendor-section {
		background: linear-gradient(180deg, #fff5f3 0%, #fcf9f7 100%);
		border-color: rgba(225, 38, 17, 0.18);
	}

	.section-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.section-kicker {
		font-size: 10.5px;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #5c5e58;
	}

	.vendor-section .section-kicker {
		color: #c82514;
	}

	.vendor-chip {
		font-size: 11px;
		font-weight: 600;
		padding: 3px 10px;
		border-radius: 999px;
		background: #ffffff;
		border: 1px solid rgba(225, 38, 17, 0.22);
		color: #1c1e1b;
		max-width: 240px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.form-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}

	@media (max-width: 600px) {
		.form-grid {
			grid-template-columns: 1fr;
		}
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 5px;
		min-width: 0;
		font-size: 12px;
		font-weight: 600;
		color: #1c1e1b;
	}

	.combo-wrap {
		position: relative;
	}

	.combo-row {
		position: relative;
		display: flex;
		align-items: center;
		width: 100%;
	}

	.combo-row .pill-input {
		padding-right: 36px;
	}

	.combo-clear {
		position: absolute;
		right: 10px;
		width: 24px;
		height: 24px;
		border: 0;
		border-radius: 999px;
		background: rgba(28, 30, 27, 0.08);
		font-size: 16px;
		line-height: 1;
		color: #1c1e1b;
		cursor: pointer;
	}

	.combo-menu {
		position: absolute;
		top: calc(100% + 6px);
		left: 0;
		right: 0;
		max-height: 220px;
		overflow-y: auto;
		background: #ffffff;
		border: 1px solid rgba(28, 30, 27, 0.14);
		border-radius: 16px;
		box-shadow: 0 16px 34px rgba(28, 30, 27, 0.18);
		z-index: 70;
		padding: 6px;
	}

	.combo-option {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 9px 12px;
		border: 0;
		border-radius: 12px;
		background: transparent;
		text-align: left;
		font-size: 13px;
		color: #1c1e1b;
		cursor: pointer;
	}

	.combo-option:hover,
	.combo-option.selected {
		background: #fce8e5;
		color: #9f1b0d;
		font-weight: 600;
	}

	.combo-muted {
		color: #5c5e58;
		font-style: italic;
	}

	.combo-meta {
		font-size: 11.5px;
		color: #5c5e58;
		white-space: nowrap;
	}

	.combo-empty {
		padding: 12px;
		font-size: 12.5px;
		color: #5c5e58;
		text-align: center;
	}

	.modal-footer {
		justify-content: space-between;
		padding-top: 4px;
	}

	.footer-right {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}
</style>