<script>
	let { data } = $props();

	let orders = $state(Array.isArray(data?.orders) ? data.orders : []);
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
		trackingNumber: '',
		notes: ''
	});
	let saving = $state(false);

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

	$effect(() => {
		orders = Array.isArray(data?.orders) ? data.orders : [];
		stats = data?.stats ?? { totalOrders: 0, openOrders: 0, inTransit: 0, paidRevenue: 0 };
		pagination = data?.pagination ?? { page: 1, pageSize: 10, total: 0, totalPages: 1 };
		if (data?.loadError) {
			banner = { type: 'err', text: data.loadError };
		}
	});

	function setBanner(type, text) {
		banner = { type, text };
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

			const res = await fetch(`/api/admin/orders?${params.toString()}`);
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Failed to load orders.');
				return;
			}
			orders = payload.orders ?? [];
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
		editForm = {
			status: (order.status || 'pending').toLowerCase(),
			paymentStatus: (order.payment_status || 'pending').toLowerCase(),
			trackingNumber: order.tracking_number || '',
			notes: order.notes || ''
		};
	}

	function closeDrawer() {
		activeOrder = null;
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
				body: JSON.stringify(editForm)
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Could not update order.');
				return;
			}
			const updated = payload.order;
			if (updated) {
				orders = orders.map((o) => (o.id === activeOrder.id ? updated : o));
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
						Track fulfillment status, verify payments, attach tracking IDs, and update notes.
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
					placeholder="Search order #, customer name, email, or phone..."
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
							<th>Total</th>
							<th>Payment</th>
							<th>Status</th>
							<th class="right">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#if orders.length === 0}
							<tr>
								<td colspan="7" class="empty-cell">No matching orders found.</td>
							</tr>
						{:else}
							{#each orders as order (order.id)}
								<tr>
									<td>
										<div class="order-num">{order.order_number || order.id}</div>
										<div class="muted-sub">
											{order.created_at
												? new Date(order.created_at).toLocaleDateString('en-IN')
												: '—'}
										</div>
									</td>
									<td>
										<div class="customer-name">{order.customer_name || '—'}</div>
										<div class="muted-sub">{order.customer_email || order.customer_phone || ''}</div>
									</td>
									<td class="muted-cell">{order.items_count ?? 1}</td>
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
		<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Manage order">
			<form class="modal-card" onsubmit={handleSaveOrder}>
				<div class="modal-head">
					<div class="min-w-0">
						<p class="eyebrow">Order Fulfillment</p>
						<h2 class="modal-title">{activeOrder.order_number || activeOrder.id}</h2>
						<p class="muted-sub">{activeOrder.customer_name} · {activeOrder.customer_email || ''}</p>
					</div>
					<button type="button" class="ghost-btn" onclick={closeDrawer}>Close</button>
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

				<label class="field">
					<span>Tracking Number / Courier</span>
					<input
						class="pill-input"
						type="text"
						placeholder="e.g. Delhivery / AWB code"
						bind:value={editForm.trackingNumber}
					/>
				</label>

				<label class="field">
					<span>Internal / Print Notes</span>
					<textarea
						class="pill-input notes-area"
						rows="3"
						placeholder="Frame size, video link status, WhatsApp confirmation..."
						bind:value={editForm.notes}
					></textarea>
				</label>

				<div class="panel-actions">
					<button type="button" class="ghost-btn" onclick={closeDrawer}>Cancel</button>
					<button type="submit" class="cta-btn" disabled={saving}>
						{saving ? 'Saving...' : 'Save Order →'}
					</button>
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
		min-width: 0;
		box-sizing: border-box;
		padding: 11px 14px;
		border-radius: 15px;
		border: 1px solid rgba(28, 30, 27, 0.14);
		background: #ffffff;
		font-size: 13.5px;
		color: #1c1e1b;
		outline: none;
	}

	.search-input {
		flex: 1 1 240px;
	}

	.filter-select {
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
		min-width: 740px;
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

	.order-num,
	.customer-name,
	.amount-cell {
		font-weight: 700;
	}

	.muted-sub,
	.muted-cell {
		font-size: 12px;
		color: #5c5e58;
		white-space: nowrap;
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
		background: rgba(28, 30, 27, 0.45);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px;
		z-index: 60;
	}

	.modal-card {
		width: 100%;
		max-width: 500px;
		background: #ffffff;
		border-radius: 28px;
		padding: 22px;
		display: flex;
		flex-direction: column;
		gap: 12px;
		box-shadow: 0 28px 64px rgba(28, 30, 27, 0.32);
		box-sizing: border-box;
	}

	.modal-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
	}

	.modal-title {
		margin: 4px 0 0;
		font-size: 18px;
		color: #1c1e1b;
	}

	.form-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 12px;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 5px;
		font-size: 12px;
		font-weight: 600;
		color: #1c1e1b;
	}
</style>