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
	let showCreatePassword = $state(false);
	let createForm = $state({
		fullName: '',
		email: '',
		phone: '',
		password: '',
		isActive: true
	});
	let creating = $state(false);

	let editingUser = $state(null);
	let showEditPassword = $state(false);
	let editForm = $state({
		fullName: '',
		email: '',
		phone: '',
		password: '',
		isActive: true,
		revokeSessions: false
	});
	let savingEdit = $state(false);

	let sessionUser = $state(null);
	let sessions = $state([]);
	let loadingSessions = $state(false);
	let sessionsNotice = $state('');
	let revokingSessionId = $state('');
	let revokingAllSessions = $state(false);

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

	function formatDateTime(iso) {
		if (!iso) return '—';
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '—';
		return d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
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
			showCreatePassword = false;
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
		showEditPassword = false;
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
		showEditPassword = false;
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
			users = users.map((u) =>
				u.id === editingUser.id
					? {
							...u,
							...(payload.user ?? {}),
							active_sessions: editForm.revokeSessions ? 0 : u.active_sessions
						}
					: u
			);
			setBanner('ok', `Updated ${payload.user.email}.`);
			closeEdit();
		} catch {
			setBanner('err', 'Network error while updating user.');
		} finally {
			savingEdit = false;
		}
	}

	async function openSessionsModal(user) {
		sessionUser = user;
		sessions = [];
		sessionsNotice = '';
		loadingSessions = true;
		try {
			const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}/sessions`, {
				cache: 'no-store'
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				sessionsNotice =
					res.status === 404 || res.status === 405
						? 'Per-session list API not added yet. You can still revoke all active sessions below.'
						: payload?.message || 'Could not load sessions.';
				return;
			}
			sessions = Array.isArray(payload.sessions) ? payload.sessions : [];
		} catch {
			sessionsNotice = 'Network error while loading sessions.';
		} finally {
			loadingSessions = false;
		}
	}

	function closeSessionsModal() {
		sessionUser = null;
		sessions = [];
		sessionsNotice = '';
	}

	async function handleRevokeSingleSession(sessionId) {
		if (!sessionUser || !sessionId) return;
		revokingSessionId = sessionId;
		sessionsNotice = '';
		try {
			const res = await fetch(
				`/api/admin/users/${encodeURIComponent(sessionUser.id)}/sessions/${encodeURIComponent(sessionId)}`,
				{ method: 'DELETE' }
			);
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				sessionsNotice = payload?.message || 'Could not revoke session.';
				return;
			}
			sessions = sessions.filter((s) => String(s.id) !== String(sessionId));
			const nextCount =
				typeof payload?.active_sessions === 'number'
					? payload.active_sessions
					: Math.max((sessionUser.active_sessions ?? 1) - 1, 0);
			sessionUser = { ...sessionUser, active_sessions: nextCount };
			users = users.map((u) =>
				u.id === sessionUser.id ? { ...u, active_sessions: nextCount } : u
			);
			sessionsNotice = 'Session revoked.';
		} catch {
			sessionsNotice = 'Network error while revoking session.';
		} finally {
			revokingSessionId = '';
		}
	}

	async function handleRevokeAllSessions(user = sessionUser) {
		if (!user) return;
		if (!window.confirm(`Revoke all active sessions for ${user.email}?`)) return;
		revokingAllSessions = true;
		sessionsNotice = '';
		setBanner('', '');
		try {
			const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					fullName: user.full_name || '',
					email: user.email || '',
					phone: user.phone || '',
					isActive: Boolean(user.is_active ?? true),
					revokeSessions: true
				})
			});
			const payload = await parseJsonSafe(res);
			if (!res.ok) {
				sessionsNotice = payload?.message || 'Could not revoke sessions.';
				return;
			}
			sessions = [];
			sessionUser = { ...user, active_sessions: 0 };
			users = users.map((u) => (u.id === user.id ? { ...u, active_sessions: 0 } : u));
			setBanner('ok', `Revoked all active sessions for ${user.email}.`);
			sessionsNotice = 'All active sessions revoked.';
		} catch {
			sessionsNotice = 'Network error while revoking sessions.';
		} finally {
			revokingAllSessions = false;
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
			setBanner('ok', `${nextActive ? 'Activated' : 'Deactivated'} ${user.email}.`);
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
			if (sessionUser?.id === user.id) closeSessionsModal();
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
	const activeUsersOnPage = $derived(users.filter((u) => Boolean(u.is_active ?? true)).length);
	const totalActiveSessions = $derived(
		users.reduce((sum, u) => sum + Number(u.active_sessions || 0), 0)
	);
</script>

<section class="min-h-screen bg-[#faf7f4] px-4 py-6 text-[#1c1e1b] sm:px-6 lg:px-8">
	<div class="mx-auto flex max-w-7xl flex-col gap-4">
		<!-- Header (matches Order Management) -->
		<header class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<p class="text-[11px] font-bold tracking-[0.08em] text-[#9e3b24] uppercase">
					Treasure Of Memories · Admin
				</p>
				<h1 class="text-2xl font-bold tracking-tight text-[#1c1e1b]">User Management</h1>
			</div>
			<div class="flex flex-wrap items-center gap-2">
				<a
					href="/admin"
					class="inline-flex h-[38px] items-center rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3.5 text-[13px] font-semibold text-[#1c1e1b] transition hover:bg-[#eae4dc]"
				>
					← Admin Home
				</a>
				<button
					type="button"
					class="inline-flex h-[38px] items-center rounded-[10px] bg-[#c92d14] px-4 text-[13px] font-semibold text-white transition hover:bg-[#b22610]"
					onclick={() => (showCreate = !showCreate)}
				>
					{showCreate ? 'Close Form' : '+ Add User'}
				</button>
			</div>
		</header>

		<!-- KPI Row (matches Order Management) -->
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
			<div class="rounded-[14px] border border-[#1c1e1b]/10 bg-white px-4 py-3.5">
				<span class="text-xs text-[#676a64]">Total Users</span>
				<strong class="mt-1 block text-[22px] font-bold text-[#1c1e1b]">{pagination.total}</strong>
			</div>
			<div class="rounded-[14px] border border-[#1c1e1b]/10 bg-white px-4 py-3.5">
				<span class="text-xs text-[#676a64]">Active on Page</span>
				<strong class="mt-1 block text-[22px] font-bold text-emerald-700">{activeUsersOnPage}</strong>
			</div>
			<div class="rounded-[14px] border border-[#b92d15]/25 bg-[#fff9f7] px-4 py-3.5">
				<span class="text-xs text-[#676a64]">Active Sessions (Page)</span>
				<strong class="mt-1 block text-[22px] font-bold text-[#c92d14]">
					{totalActiveSessions}
				</strong>
			</div>
		</div>

		<!-- Filter Bar -->
		<form
			class="flex flex-wrap gap-2.5 rounded-[14px] border border-[#1c1e1b]/10 bg-white p-2.5"
			onsubmit={handleSearchSubmit}
		>
			<input
				type="search"
				class="h-[38px] min-w-[240px] flex-1 rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] text-[#1c1e1b] outline-none focus:border-[#c92d14]"
				placeholder="Search by name, email, or phone…"
				bind:value={search}
			/>
			<button
				type="submit"
				class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3.5 text-[13px] font-semibold text-[#1c1e1b] hover:bg-[#eae4dc] disabled:opacity-50"
				disabled={loading}
			>
				Filter
			</button>
			<button
				type="button"
				class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3.5 text-[13px] font-semibold text-[#1c1e1b] hover:bg-[#eae4dc] disabled:opacity-50"
				onclick={() => fetchPage(pagination.page, pagination.pageSize)}
				disabled={loading}
			>
				{loading ? 'Syncing…' : 'Refresh'}
			</button>
		</form>

		{#if banner.text}
			<div
				class={`rounded-xl border px-3.5 py-2.5 text-[13px] font-medium ${
					banner.type === 'ok'
						? 'border-[#abefc6] bg-[#ecfdf3] text-[#067647]'
						: 'border-[#fecdca] bg-[#fef3f2] text-[#b42318]'
				}`}
			>
				{banner.text}
			</div>
		{/if}

		<!-- Create User Panel -->
		{#if showCreate}
			<form
				class="rounded-2xl border border-[#1c1e1b]/10 bg-white p-5"
				onsubmit={handleCreate}
			>
				<div class="flex items-center justify-between gap-2">
					<h2 class="text-[15px] font-bold text-[#1c1e1b]">Create Customer Account</h2>
					<button
						type="button"
						class="rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3 py-1.5 text-xs font-semibold"
						onclick={() => (showCreate = false)}
					>
						Close
					</button>
				</div>

				<div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
					<label class="flex flex-col gap-1 text-xs font-semibold text-[#363834]">
						<span>Full Name</span>
						<input
							class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
							type="text"
							bind:value={createForm.fullName}
							required
						/>
					</label>
					<label class="flex flex-col gap-1 text-xs font-semibold text-[#363834]">
						<span>Email</span>
						<input
							class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
							type="email"
							bind:value={createForm.email}
							required
						/>
					</label>
					<label class="flex flex-col gap-1 text-xs font-semibold text-[#363834]">
						<span>Phone</span>
						<input
							class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
							type="tel"
							bind:value={createForm.phone}
						/>
					</label>
					<label class="flex flex-col gap-1 text-xs font-semibold text-[#363834]">
						<span>Initial Password</span>
						<div class="relative flex items-center">
							<input
								class="h-[38px] w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white pr-14 pl-3 text-[13px] outline-none focus:border-[#c92d14]"
								type={showCreatePassword ? 'text' : 'password'}
								placeholder="8+ chars, letter & num"
								bind:value={createForm.password}
								required
							/>
							<button
								type="button"
								class="absolute right-2 rounded-md border border-[#1c1e1b]/15 bg-[#fcfbfa] px-2 py-0.5 text-[11px] font-semibold text-[#363834] hover:bg-[#f3efe9]"
								onclick={() => (showCreatePassword = !showCreatePassword)}
							>
								{showCreatePassword ? 'Hide' : 'Show'}
							</button>
						</div>
					</label>
				</div>

				<div class="mt-4 flex flex-wrap items-center justify-between gap-3">
					<label class="inline-flex items-center gap-2 text-xs font-semibold text-[#363834]">
						<input type="checkbox" class="h-4 w-4 accent-[#c92d14]" bind:checked={createForm.isActive} />
						<span>Account active (can sign in)</span>
					</label>
					<div class="flex items-center gap-2">
						<button
							type="button"
							class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3.5 text-[13px] font-semibold"
							onclick={() => (showCreate = false)}
						>
							Cancel
						</button>
						<button
							type="submit"
							class="h-[38px] rounded-[10px] bg-[#c92d14] px-4 text-[13px] font-semibold text-white disabled:opacity-60"
							disabled={creating}
						>
							{creating ? 'Creating…' : 'Create User'}
						</button>
					</div>
				</div>
			</form>
		{/if}

		<!-- Table Panel (matches Order Management) -->
		<div class="overflow-hidden rounded-2xl border border-[#1c1e1b]/10 bg-white">
			<div class="overflow-x-auto">
				<table class="w-full border-collapse text-left text-[13px]">
					<thead>
						<tr class="border-b border-[#1c1e1b]/10 bg-[#fcfbfa] text-[11px] tracking-[0.06em] text-[#676a64] uppercase">
							<th class="px-3.5 py-3">User</th>
							<th class="px-3.5 py-3">Phone</th>
							<th class="px-3.5 py-3">Status</th>
							<th class="px-3.5 py-3">Sessions</th>
							<th class="px-3.5 py-3">Joined</th>
							<th class="sticky right-0 bg-[#fcfbfa] px-3.5 py-3 text-right shadow-[-8px_0_12px_-10px_rgba(28,30,27,0.14)]">
								Actions
							</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-[#1c1e1b]/7">
						{#if users.length === 0}
							<tr>
								<td colspan="6" class="px-4 py-8 text-center text-[#676a64]">
									No matching users found.
								</td>
							</tr>
						{:else}
							{#each users as user (user.id)}
								{@const isActive = Boolean(user.is_active ?? true)}
								{@const sessionCount = Number(user.active_sessions ?? 0)}
								<tr class="hover:bg-[#fcfbfa]">
									<td class="px-3.5 py-3">
										<div class="font-semibold text-[#1c1e1b]">{user.full_name || '—'}</div>
										<div class="text-xs text-[#676a64]">{user.email}</div>
									</td>
									<td class="px-3.5 py-3 text-[#363834]">{user.phone || '—'}</td>
									<td class="px-3.5 py-3">
										<span
											class={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
												isActive ? 'bg-[#ecfdf3] text-[#067647]' : 'bg-[#f3efe9] text-[#363834]'
											}`}
										>
											{isActive ? 'Active' : 'Inactive'}
										</span>
									</td>
									<td class="px-3.5 py-3">
										<button
											type="button"
											class={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
												sessionCount > 0
													? 'bg-[#fff1f0] text-[#b42318] hover:bg-[#ffe3e0]'
													: 'bg-[#f3efe9] text-[#363834] hover:bg-[#eae4dc]'
											}`}
											onclick={() => openSessionsModal(user)}
										>
											<span>{sessionCount} active</span>
											<span class="underline">Manage</span>
										</button>
									</td>
									<td class="px-3.5 py-3 text-xs whitespace-nowrap text-[#676a64]">
										{user.created_at
											? new Date(user.created_at).toLocaleDateString('en-IN')
											: '—'}
									</td>
									<td class="sticky right-0 bg-white px-3.5 py-3 text-right whitespace-nowrap shadow-[-8px_0_12px_-10px_rgba(28,30,27,0.14)]">
										<div class="inline-flex items-center gap-1.5">
											<button
												type="button"
												class="h-[30px] rounded-[10px] bg-[#f3efe9] px-2.5 text-xs font-semibold text-[#1c1e1b] hover:bg-[#eae4dc] disabled:opacity-50"
												disabled={togglingId === user.id}
												onclick={() => handleToggleActive(user)}
											>
												{togglingId === user.id
													? '…'
													: isActive
														? 'Deactivate'
														: 'Activate'}
											</button>
											<button
												type="button"
												class="h-[30px] rounded-[10px] bg-[#f3efe9] px-2.5 text-xs font-semibold text-[#1c1e1b] hover:bg-[#eae4dc]"
												onclick={() => openEdit(user)}
											>
												Edit
											</button>
											<button
												type="button"
												class="h-[30px] rounded-[10px] bg-[#fff1f0] px-2.5 text-xs font-semibold text-[#b42318] hover:bg-[#ffe3e0] disabled:opacity-50"
												disabled={deletingId === user.id}
												onclick={() => handleDelete(user)}
											>
												{deletingId === user.id ? '…' : 'Delete'}
											</button>
										</div>
									</td>
								</tr>
							{/each}
						{/if}
					</tbody>
				</table>
			</div>

			<div class="flex flex-wrap items-center justify-between gap-2.5 bg-[#fcfbfa] px-4 py-3 text-xs text-[#676a64]">
				<div>
					Showing <strong class="text-[#1c1e1b]">{rangeStart}–{rangeEnd}</strong> of
					<strong class="text-[#1c1e1b]">{pagination.total}</strong>
				</div>
				<div class="flex flex-wrap items-center gap-2">
					<select
						class="h-[34px] rounded-[10px] border border-[#1c1e1b]/15 bg-white px-2.5 text-xs font-semibold text-[#1c1e1b]"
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
						class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3 text-xs font-semibold text-[#1c1e1b] disabled:opacity-45"
						disabled={loading || pagination.page <= 1}
						onclick={() => fetchPage(pagination.page - 1, pagination.pageSize)}
					>
						← Prev
					</button>
					<span class="px-1 text-xs font-semibold text-[#1c1e1b]">
						Page {pagination.page} / {pagination.totalPages}
					</span>
					<button
						type="button"
						class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3 text-xs font-semibold text-[#1c1e1b] disabled:opacity-45"
						disabled={loading || pagination.page >= pagination.totalPages}
						onclick={() => fetchPage(pagination.page + 1, pagination.pageSize)}
					>
						Next →
					</button>
				</div>
			</div>
		</div>
	</div>

	<!-- Edit User Drawer/Modal -->
	{#if editingUser}
		<div
			class="fixed inset-0 z-50 flex justify-end bg-[#141513]/40"
			role="dialog"
			aria-modal="true"
			aria-label="Edit user"
			onclick={closeEdit}
		>
			<form
				class="flex h-full w-full max-w-[520px] flex-col bg-white shadow-2xl"
				onsubmit={handleUpdate}
				onclick={(e) => e.stopPropagation()}
			>
				<div class="flex items-start justify-between gap-3 border-b border-[#1c1e1b]/10 px-5 py-4">
					<div class="min-w-0">
						<p class="text-[11px] font-bold tracking-[0.08em] text-[#9e3b24] uppercase">
							Edit Account
						</p>
						<h2 class="truncate text-lg font-bold text-[#1c1e1b]">{editingUser.email}</h2>
					</div>
					<button
						type="button"
						class="h-[34px] rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3 text-xs font-semibold text-[#1c1e1b]"
						onclick={closeEdit}
					>
						Close
					</button>
				</div>

				<div class="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
					<label class="flex flex-col gap-1 text-xs font-semibold text-[#363834]">
						<span>Full Name</span>
						<input
							class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
							type="text"
							bind:value={editForm.fullName}
							required
						/>
					</label>

					<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<label class="flex flex-col gap-1 text-xs font-semibold text-[#363834]">
							<span>Email</span>
							<input
								class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
								type="email"
								bind:value={editForm.email}
								required
							/>
						</label>
						<label class="flex flex-col gap-1 text-xs font-semibold text-[#363834]">
							<span>Phone</span>
							<input
								class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
								type="tel"
								bind:value={editForm.phone}
							/>
						</label>
					</div>

					<label class="flex flex-col gap-1 text-xs font-semibold text-[#363834]">
						<span>Account Status</span>
						<select
							class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-white px-3 text-[13px] outline-none focus:border-[#c92d14]"
							bind:value={editForm.isActive}
						>
							<option value={true}>Active</option>
							<option value={false}>Inactive (Deactivated)</option>
						</select>
					</label>

					<label class="flex flex-col gap-1 text-xs font-semibold text-[#363834]">
						<span>Reset Password (optional)</span>
						<div class="relative flex items-center">
							<input
								class="h-[38px] w-full rounded-[10px] border border-[#1c1e1b]/15 bg-white pr-14 pl-3 text-[13px] outline-none focus:border-[#c92d14]"
								type={showEditPassword ? 'text' : 'password'}
								placeholder="Leave blank to keep current password"
								bind:value={editForm.password}
							/>
							<button
								type="button"
								class="absolute right-2 rounded-md border border-[#1c1e1b]/15 bg-[#fcfbfa] px-2 py-0.5 text-[11px] font-semibold text-[#363834] hover:bg-[#f3efe9]"
								onclick={() => (showEditPassword = !showEditPassword)}
							>
								{showEditPassword ? 'Hide' : 'Show'}
							</button>
						</div>
					</label>

					<label class="flex items-center gap-2 rounded-xl border border-[#1c1e1b]/10 bg-[#fcfbfa] px-3.5 py-2.5 text-xs font-semibold text-[#363834]">
						<input
							type="checkbox"
							class="h-4 w-4 accent-[#c92d14]"
							bind:checked={editForm.revokeSessions}
						/>
						<span>Revoke all active sessions for this user</span>
					</label>
				</div>

				<div class="flex items-center justify-end gap-2 border-t border-[#1c1e1b]/10 px-5 py-3.5">
					<button
						type="button"
						class="h-[38px] rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3.5 text-[13px] font-semibold text-[#1c1e1b]"
						onclick={closeEdit}
					>
						Cancel
					</button>
					<button
						type="submit"
						class="h-[38px] rounded-[10px] bg-[#c92d14] px-4 text-[13px] font-semibold text-white disabled:opacity-60"
						disabled={savingEdit}
					>
						{savingEdit ? 'Saving…' : 'Save Changes'}
					</button>
				</div>
			</form>
		</div>
	{/if}

	<!-- Active Sessions Modal -->
	{#if sessionUser}
		<div
			class="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/45 p-4"
			role="dialog"
			aria-modal="true"
			aria-label="Manage active sessions"
			onclick={closeSessionsModal}
		>
			<div
				class="w-full max-w-lg rounded-2xl border border-[#1c1e1b]/10 bg-white p-5 shadow-2xl"
				onclick={(e) => e.stopPropagation()}
			>
				<div class="flex items-start justify-between gap-3 border-b border-[#1c1e1b]/10 pb-3">
					<div class="min-w-0">
						<p class="text-[11px] font-bold tracking-[0.08em] text-[#9e3b24] uppercase">
							Active Sessions · {sessionUser.active_sessions ?? 0}
						</p>
						<h2 class="truncate text-base font-bold text-[#1c1e1b]">{sessionUser.email}</h2>
					</div>
					<button
						type="button"
						class="h-[34px] rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3 text-xs font-semibold text-[#1c1e1b]"
						onclick={closeSessionsModal}
					>
						Close
					</button>
				</div>

				{#if sessionsNotice}
					<div class="mt-3 rounded-lg bg-[#eef4ff] px-3 py-2 text-xs font-medium text-[#1d4ed8]">
						{sessionsNotice}
					</div>
				{/if}

				<div class="mt-3.5 max-h-72 space-y-2 overflow-y-auto pr-1">
					{#if loadingSessions}
						<div class="rounded-xl border border-[#1c1e1b]/10 bg-[#fcfbfa] p-4 text-center text-xs text-[#676a64]">
							Loading sessions…
						</div>
					{:else if sessions.length === 0}
						<div class="rounded-xl border border-[#1c1e1b]/10 bg-[#fcfbfa] p-4 text-center text-xs text-[#676a64]">
							No individual session rows returned ({sessionUser.active_sessions ?? 0} active reported).
						</div>
					{:else}
						{#each sessions as s (s.id)}
							<div class="flex items-center justify-between gap-3 rounded-xl border border-[#1c1e1b]/10 bg-[#fcfbfa] px-3.5 py-2.5">
								<div class="min-w-0">
									<div class="truncate text-xs font-semibold text-[#1c1e1b]">
										{s.user_agent || s.device || `Session ${String(s.id).slice(0, 8)}`}
									</div>
									<div class="mt-0.5 text-[11px] text-[#676a64]">
										{s.ip_address ? `IP: ${s.ip_address} · ` : ''}
										Created: {formatDateTime(s.created_at)}
										{s.expires_at ? ` · Expires: ${formatDateTime(s.expires_at)}` : ''}
									</div>
								</div>
								<button
									type="button"
									class="h-[30px] shrink-0 rounded-[10px] bg-[#fff1f0] px-2.5 text-xs font-semibold text-[#b42318] hover:bg-[#ffe3e0] disabled:opacity-50"
									disabled={revokingSessionId === s.id}
									onclick={() => handleRevokeSingleSession(s.id)}
								>
									{revokingSessionId === s.id ? '…' : 'Revoke'}
								</button>
							</div>
						{/each}
					{/if}
				</div>

				<div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1c1e1b]/10 pt-3.5">
					<button
						type="button"
						class="h-9 rounded-[10px] border border-[#b42318]/25 bg-[#fff1f0] px-3.5 text-xs font-semibold text-[#b42318] hover:bg-[#ffe3e0] disabled:opacity-50"
						disabled={revokingAllSessions || (sessionUser.active_sessions ?? 0) === 0}
						onclick={() => handleRevokeAllSessions(sessionUser)}
					>
						{revokingAllSessions ? 'Revoking…' : 'Revoke All Sessions'}
					</button>
					<button
						type="button"
						class="h-9 rounded-[10px] border border-[#1c1e1b]/15 bg-[#f3efe9] px-3.5 text-xs font-semibold text-[#1c1e1b]"
						onclick={closeSessionsModal}
					>
						Done
					</button>
				</div>
			</div>
		</div>
	{/if}
</section>