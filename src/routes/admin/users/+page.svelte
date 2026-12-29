<script>
	let { data } = $props();

	let users = $state(Array.isArray(data?.users) ? data.users : []);
	let pagination = $state(
		data?.pagination ?? { page: 1, pageSize: 10, total: 0, totalPages: 1 }
	);
	let search = $state(data?.q ?? '');
	let loading = $state(false);
	let banner = $state(
		data?.loadError ? { type: 'err', text: data.loadError } : { type: '', text: '' }
	);

	let showCreate = $state(false);
	let createForm = $state({
		fullName: '',
		email: '',
		phone: '',
		password: '',
		isActive: true
	});
	let creating = $state(false);

	let editingUser = $state(null);
	let editForm = $state({
		fullName: '',
		email: '',
		phone: '',
		password: '',
		isActive: true,
		revokeSessions: false
	});
	let savingEdit = $state(false);
	let togglingId = $state('');
	let deletingId = $state('');

	$effect(() => {
		users = Array.isArray(data?.users) ? data.users : [];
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

	async function fetchPage(targetPage = pagination.page, targetSize = pagination.pageSize) {
		loading = true;
		try {
			const params = new URLSearchParams({
				page: String(targetPage),
				pageSize: String(targetSize)
			});
			if (search.trim()) params.set('q', search.trim());

			const res = await fetch(`/api/admin/users?${params.toString()}`, { cache: 'no-store' });
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Failed to load users.');
				return;
			}
			users = payload.users ?? [];
			pagination = payload.pagination ?? {
				page: targetPage,
				pageSize: targetSize,
				total: users.length,
				totalPages: 1
			};
		} finally {
			loading = false;
		}
	}

	function handleSearchSubmit(e) {
		e.preventDefault();
		fetchPage(1, pagination.pageSize);
	}

	async function handleCreate(e) {
		e.preventDefault();
		creating = true;
		setBanner('', '');
		try {
			const res = await fetch('/api/admin/users', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(createForm)
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Could not create user.');
				return;
			}
			createForm = { fullName: '', email: '', phone: '', password: '', isActive: true };
			showCreate = false;
			setBanner('ok', `Created account for ${payload.user.email}.`);
			await fetchPage(1, pagination.pageSize);
		} catch {
			setBanner('err', 'Network error while creating user.');
		} finally {
			creating = false;
		}
	}

	function openEdit(user) {
		editingUser = user;
		editForm = {
			fullName: user.full_name || '',
			email: user.email || '',
			phone: user.phone || '',
			password: '',
			isActive: Boolean(user.is_active ?? true),
			revokeSessions: false
		};
	}

	function closeEdit() {
		editingUser = null;
	}

	async function handleUpdate(e) {
		e.preventDefault();
		if (!editingUser) return;
		savingEdit = true;
		setBanner('', '');
		try {
			const res = await fetch(`/api/admin/users/${encodeURIComponent(editingUser.id)}`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(editForm)
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Could not update user.');
				return;
			}
			users = users.map((u) => (u.id === editingUser.id ? { ...u, ...payload.user } : u));
			setBanner('ok', `Updated ${payload.user.email}.`);
			closeEdit();
		} catch {
			setBanner('err', 'Network error while updating user.');
		} finally {
			savingEdit = false;
		}
	}

	async function handleToggleActive(user) {
		const nextActive = !Boolean(user.is_active ?? true);
		togglingId = user.id;
		setBanner('', '');
		try {
			const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					fullName: user.full_name || '',
					email: user.email || '',
					phone: user.phone || '',
					isActive: nextActive,
					revokeSessions: !nextActive
				})
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Could not update user status.');
				return;
			}
			users = users.map((u) =>
				u.id === user.id
					? {
							...u,
							...(payload.user ?? {}),
							is_active: payload.user?.is_active ?? nextActive,
							active_sessions: !nextActive ? 0 : u.active_sessions
						}
					: u
			);
			setBanner(
				'ok',
				`${nextActive ? 'Activated' : 'Deactivated'} ${user.email}.`
			);
		} catch {
			setBanner('err', 'Network error while updating user status.');
		} finally {
			togglingId = '';
		}
	}

	async function handleDelete(user) {
		const confirmed = window.confirm(
			`Delete ${user.email}? This also removes their sessions and reset tokens.`
		);
		if (!confirmed) return;

		deletingId = user.id;
		setBanner('', '');
		try {
			const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
				method: 'DELETE'
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				setBanner('err', payload?.message || 'Could not delete user.');
				return;
			}
			setBanner('ok', `Deleted ${user.email}.`);
			if (editingUser?.id === user.id) closeEdit();
			const nextPage =
				users.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page;
			await fetchPage(nextPage, pagination.pageSize);
		} catch {
			setBanner('err', 'Network error while deleting user.');
		} finally {
			deletingId = '';
		}
	}

	const rangeStart = $derived(
		pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1
	);
	const rangeEnd = $derived(Math.min(pagination.page * pagination.pageSize, pagination.total));
</script>

<section class="admin-users-page">
	<div class="admin-shell">
		<header class="hero-card">
			<div class="hero-top">
				<div class="hero-copy">
					<p class="eyebrow">Treasure Of Memories · Admin</p>
					<h1>User <span class="accent">Management</span></h1>
					<p class="subtitle">
						Create, inspect, edit, activate/deactivate, reset passwords, and remove customer accounts.
					</p>
				</div>
				<div class="hero-actions">
					<a href="/admin" class="ghost-btn">← Admin Home</a>
					<button type="button" class="cta-btn" onclick={() => (showCreate = !showCreate)}>
						{showCreate ? 'Close Form' : '+ Add User'}
					</button>
				</div>
			</div>

			<form class="toolbar" onsubmit={handleSearchSubmit}>
				<input
					type="search"
					class="search-input"
					placeholder="Search by name, email, or phone..."
					bind:value={search}
				/>
				<div class="toolbar-actions">
					<button type="submit" class="ghost-btn" disabled={loading}>Search</button>
					<button
						type="button"
						class="ghost-btn"
						onclick={() => fetchPage(pagination.page, pagination.pageSize)}
						disabled={loading}
					>
						{loading ? 'Syncing...' : 'Refresh'}
					</button>
					<span class="count-pill">{pagination.total} users</span>
				</div>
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

		{#if showCreate}
			<form class="panel-card" onsubmit={handleCreate}>
				<h2 class="panel-title">Create Customer Account</h2>
				<div class="form-grid">
					<label class="field">
						<span>Full Name</span>
						<input class="pill-input" type="text" bind:value={createForm.fullName} required />
					</label>
					<label class="field">
						<span>Email</span>
						<input class="pill-input" type="email" bind:value={createForm.email} required />
					</label>
					<label class="field">
						<span>Phone</span>
						<input class="pill-input" type="tel" bind:value={createForm.phone} />
					</label>
					<label class="field">
						<span>Initial Password</span>
						<input
							class="pill-input"
							type="password"
							placeholder="8+ chars, letters & number"
							bind:value={createForm.password}
							required
						/>
					</label>
				</div>
				<label class="check-row">
					<input type="checkbox" bind:checked={createForm.isActive} />
					<span>Account active (can sign in)</span>
				</label>
				<div class="panel-actions">
					<button type="button" class="ghost-btn" onclick={() => (showCreate = false)}>
						Cancel
					</button>
					<button type="submit" class="cta-btn" disabled={creating}>
						{creating ? 'Creating...' : 'Create User →'}
					</button>
				</div>
			</form>
		{/if}

		<div class="table-card">
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th>User</th>
							<th>Phone</th>
							<th>Status</th>
							<th>Sessions</th>
							<th>Joined</th>
							<th class="right">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#if users.length === 0}
							<tr>
								<td colspan="6" class="empty-cell">No matching users found.</td>
							</tr>
						{:else}
							{#each users as user (user.id)}
								{@const isActive = Boolean(user.is_active ?? true)}
								<tr>
									<td>
										<div class="user-name">{user.full_name || '—'}</div>
										<div class="user-email">{user.email}</div>
									</td>
									<td>{user.phone || '—'}</td>
									<td>
										<span class="status-badge" class:inactive={!isActive}>
											{isActive ? 'Active' : 'Inactive'}
										</span>
									</td>
									<td>
										<span class="session-badge" class:active={user.active_sessions > 0}>
											{user.active_sessions ?? 0} active
										</span>
									</td>
									<td class="muted-cell">
										{user.created_at
											? new Date(user.created_at).toLocaleDateString('en-IN')
											: '—'}
									</td>
									<td class="right actions-cell">
										<button
											type="button"
											class="mini-btn"
											disabled={togglingId === user.id}
											onclick={() => handleToggleActive(user)}
										>
											{togglingId === user.id
												? '...'
												: isActive
													? 'Deactivate'
													: 'Activate'}
										</button>
										<button type="button" class="mini-btn" onclick={() => openEdit(user)}>
											Edit
										</button>
										<button
											type="button"
											class="mini-btn danger"
											disabled={deletingId === user.id}
											onclick={() => handleDelete(user)}
										>
											{deletingId === user.id ? '...' : 'Delete'}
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
						onchange={(e) => fetchPage(1, Number(e.currentTarget.value))}
					>
						<option value={10}>10 / page</option>
						<option value={25}>25 / page</option>
						<option value={50}>50 / page</option>
					</select>
					<button
						type="button"
						class="ghost-btn"
						disabled={loading || pagination.page <= 1}
						onclick={() => fetchPage(pagination.page - 1, pagination.pageSize)}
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
						onclick={() => fetchPage(pagination.page + 1, pagination.pageSize)}
					>
						Next →
					</button>
				</div>
			</div>
		</div>
	</div>

	{#if editingUser}
		<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit user">
			<form class="modal-card" onsubmit={handleUpdate}>
				<div class="modal-head">
					<div class="min-w-0">
						<p class="eyebrow">Edit Account</p>
						<h2 class="modal-title">{editingUser.email}</h2>
					</div>
					<button type="button" class="ghost-btn" onclick={closeEdit}>Close</button>
				</div>

				<label class="field">
					<span>Full Name</span>
					<input class="pill-input" type="text" bind:value={editForm.fullName} required />
				</label>

				<label class="field">
					<span>Email</span>
					<input class="pill-input" type="email" bind:value={editForm.email} required />
				</label>

				<label class="field">
					<span>Phone</span>
					<input class="pill-input" type="tel" bind:value={editForm.phone} />
				</label>

				<label class="field">
					<span>Account Status</span>
					<select class="pill-input" bind:value={editForm.isActive}>
						<option value={true}>Active</option>
						<option value={false}>Inactive (Deactivated)</option>
					</select>
				</label>

				<label class="field">
					<span>Reset Password (optional)</span>
					<input
						class="pill-input"
						type="password"
						placeholder="Leave blank to keep current password"
						bind:value={editForm.password}
					/>
				</label>

				<label class="check-row">
					<input type="checkbox" bind:checked={editForm.revokeSessions} />
					<span>Revoke all active sessions for this user</span>
				</label>

				<div class="panel-actions">
					<button type="button" class="ghost-btn" onclick={closeEdit}>Cancel</button>
					<button type="submit" class="cta-btn" disabled={savingEdit}>
						{savingEdit ? 'Saving...' : 'Save Changes →'}
					</button>
				</div>
			</form>
		</div>
	{/if}
</section>


<style>
	.admin-users-page {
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

	.admin-shell {
		width: 100%;
		max-width: 1040px;
		min-width: 0;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.hero-card,
	.panel-card,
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

	.hero-copy {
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

	.modal-title {
		margin: 4px 0 0;
		font-size: 17px;
		color: #1c1e1b;
		word-break: break-word;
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
	.panel-actions,
	.toolbar-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}

	.toolbar {
		margin-top: 16px;
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: center;
	}

	.search-input,
	.pill-input {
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
	}

	.search-input {
		flex: 1 1 220px;
	}

	.search-input:focus,
	.pill-input:focus {
		border-color: #e12611;
		box-shadow: 0 0 0 3px rgba(225, 38, 17, 0.1);
	}

	.count-pill {
		padding: 8px 12px;
		border-radius: 999px;
		background: #ffffff;
		border: 1px solid rgba(225, 38, 17, 0.18);
		color: #c82514;
		font-size: 12px;
		font-weight: 700;
		white-space: nowrap;
	}

	.cta-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		padding: 11px 18px;
		border: 0;
		border-radius: 999px;
		background: linear-gradient(90deg, #ef2b12 0%, #c81b09 100%);
		color: #ffffff;
		font-size: 13px;
		font-weight: 700;
		cursor: pointer;
		text-decoration: none;
		white-space: nowrap;
		box-shadow: 0 10px 20px -8px rgba(225, 38, 17, 0.55);
	}

	.cta-btn:disabled {
		opacity: 0.65;
		cursor: not-allowed;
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

	.ghost-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.panel-card {
		padding: 20px;
	}

	.panel-title {
		margin: 0 0 14px;
		font-size: 16px;
		font-weight: 700;
		color: #1c1e1b;
	}

	.form-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
		gap: 12px;
		margin-bottom: 14px;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 5px;
		font-size: 12px;
		font-weight: 600;
		color: #1c1e1b;
		min-width: 0;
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
		-webkit-overflow-scrolling: touch;
	}

	table {
		width: 100%;
		min-width: 620px;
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

	.user-name {
		font-weight: 700;
		color: #1c1e1b;
	}

	.user-email {
		font-size: 12px;
		color: #5c5e58;
		word-break: break-word;
	}

	.muted-cell,
	.empty-cell {
		color: #5c5e58;
		white-space: nowrap;
	}

	.empty-cell {
		text-align: center;
		padding: 28px 16px;
		white-space: normal;
	}

	.session-badge {
		display: inline-block;
		padding: 4px 10px;
		border-radius: 999px;
		font-size: 11.5px;
		font-weight: 700;
		background: #f3f1ee;
		color: #5c5e58;
		white-space: nowrap;
	}

	.session-badge.active {
		background: #fce8e5;
		color: #c82514;
	}

	.actions-cell {
		white-space: nowrap;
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
		margin-left: 6px;
	}

	.mini-btn.danger {
		border-color: rgba(200, 37, 20, 0.3);
		color: #c82514;
		background: #fff6f4;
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

	.pagination-meta {
		font-size: 12.5px;
		color: #5c5e58;
	}

	.pagination-meta strong {
		color: #1c1e1b;
	}

	.pagination-controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.page-indicator {
		font-size: 12.5px;
		font-weight: 700;
		color: #1c1e1b;
		padding: 0 4px;
		white-space: nowrap;
	}

	.size-select {
		padding: 9px 12px;
		border-radius: 999px;
		border: 1px solid rgba(28, 30, 27, 0.16);
		background: #ffffff;
		color: #1c1e1b;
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
		max-width: 460px;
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

	.min-w-0 {
		min-width: 0;
	}

	.check-row {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 12.5px;
		font-weight: 600;
		color: #1c1e1b;
	}
</style>