<script>
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	let { data, form } = $props();

	const IMAGE_KEYS = [
		'image',
		'imageUrl',
		'image_url',
		'driveUrl',
		'drive_url',
		'driveLink',
		'drive_link',
		'photoUrl',
		'photo_url',
		'src'
	];

	const EMPTY_FORM = {
		id: '',
		originalId: '',
		word: '',
		title: '',
		desc: '',
		meta: '',
		rating: '4.9',
		reviews: '0',
		tagsText: 'FACE, BOTANICAL',
		price: '$42.00',
		size: '50 ml',
		batch: 'N°01',
		tagline: 'Calm skin.\nDaily ritual.',
		remaining: '40',
		theme: 'light',
		bgLight: '#F4D5B8',
		bg: '#E7C19E',
		bgDeep: '#D4A57D',
		accent: '#C49A76',
		bottleType: 'pump',
		bottleColor: '#EFEAE2',
		assetKind: 'cloud',
		image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
		amazonAffiliateLink: '',
		calloutTitle: 'BOTANICAL EXTRACT',
		calloutSub: 'Cold-pressed',
		dotColor: '#F7E7B4',
		sortOrder: 0,
		isActive: true
	};

	let searchInput = $state(data.filters?.q ?? '');
	let themeFilter = $state(data.filters?.theme ?? 'all');
	let drawerOpen = $state(false);
	let editingSlide = $state(null);
	let draft = $state({ ...EMPTY_FORM });
	let deleteTarget = $state(null);
	let submitting = $state(false);
	let thumbIndices = $state({});
	let thumbFailed = $state({});

	function extractDriveId(raw) {
		if (typeof raw !== 'string') return '';
		const trimmed = raw.trim();
		if (!trimmed) return '';

		const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
		if (fileMatch?.[1]) return fileMatch[1];

		try {
			const url = new URL(trimmed);
			if (
				url.hostname.includes('drive.google.com') ||
				url.hostname.includes('docs.google.com') ||
				url.hostname.includes('googleusercontent.com')
			) {
				const idParam = url.searchParams.get('id');
				if (idParam) return idParam;
				const dMatch = url.pathname.match(/\/d\/([a-zA-Z0-9_-]+)/);
				if (dMatch?.[1]) return dMatch[1];
			}
		} catch {
			// Ignore invalid URL
		}

		return '';
	}

	function extractGoogleImageRedirect(raw) {
		try {
			const url = new URL(raw);
			if (url.hostname.includes('google.') && url.pathname === '/imgres') {
				const imgurl = url.searchParams.get('imgurl');
				if (imgurl) return imgurl;
			}
		} catch {
			// Ignore invalid URL
		}
		return '';
	}

	function buildImageCandidates(raw) {
		if (typeof raw !== 'string') return [];
		let trimmed = raw.trim();
		if (!trimmed) return [];

		const unwrapped = extractGoogleImageRedirect(trimmed);
		if (unwrapped) trimmed = unwrapped;

		const driveId = extractDriveId(trimmed);
		if (driveId) {
			const enc = encodeURIComponent(driveId);
			return [
				`https://lh3.googleusercontent.com/d/${enc}=w800`,
				`https://drive.google.com/thumbnail?id=${enc}&sz=w800`,
				`https://drive.usercontent.google.com/download?id=${enc}&export=view`,
				`https://drive.google.com/uc?export=view&id=${enc}`
			];
		}

		if (/^(www\.)?(m\.)?amazon\.[a-z.]{2,}\//i.test(trimmed)) {
			return [`https://${trimmed}`];
		}

		return [trimmed];
	}

	function getSlideImageCandidates(slide) {
		if (!slide || typeof slide !== 'object') return [EMPTY_FORM.image];
		const list = [];
		for (const key of IMAGE_KEYS) {
			const val = slide[key];
			if (typeof val === 'string' && val.trim()) {
				list.push(...buildImageCandidates(val));
			}
		}
		list.push(EMPTY_FORM.image);
		return [...new Set(list)];
	}

	function getThumbSrc(slide) {
		const key = slide?.id ?? slide?.word ?? '';
		const candidates = getSlideImageCandidates(slide);
		const idx = thumbIndices[key] ?? 0;
		return candidates[Math.min(idx, candidates.length - 1)] ?? EMPTY_FORM.image;
	}

	function handleThumbError(slide) {
		const key = slide?.id ?? slide?.word ?? '';
		const candidates = getSlideImageCandidates(slide);
		const currentIdx = thumbIndices[key] ?? 0;
		if (currentIdx + 1 < candidates.length) {
			thumbIndices = { ...thumbIndices, [key]: currentIdx + 1 };
			return;
		}
		thumbFailed = { ...thumbFailed, [key]: true };
	}

	function formatTags(tags) {
		if (Array.isArray(tags)) return tags.join(', ');
		if (typeof tags === 'string') return tags;
		return '';
	}

	function openCreateModal() {
		editingSlide = null;
		draft = { ...EMPTY_FORM, sortOrder: (data.pagination?.total ?? 0) + 1 };
		drawerOpen = true;
	}

	function openEditModal(slide) {
		editingSlide = slide;
		const callout = slide.callout && typeof slide.callout === 'object' ? slide.callout : {};
		draft = {
			id: slide.id ?? '',
			originalId: slide.id ?? '',
			word: slide.word ?? '',
			title: slide.title ?? '',
			desc: slide.desc ?? '',
			meta: slide.meta ?? '',
			rating: String(slide.rating ?? '4.9'),
			reviews: String(slide.reviews ?? '0'),
			tagsText: formatTags(slide.tags),
			price: slide.price ?? '$0.00',
			size: slide.size ?? '50 ml',
			batch: slide.batch ?? 'N°01',
			tagline: slide.tagline ?? '',
			remaining: String(slide.remaining ?? '40'),
			theme: slide.theme === 'dark' ? 'dark' : 'light',
			bgLight: slide.bgLight ?? '#F4D5B8',
			bg: slide.bg ?? '#E7C19E',
			bgDeep: slide.bgDeep ?? '#D4A57D',
			accent: slide.accent ?? '#C49A76',
			bottleType: slide.bottleType ?? 'pump',
			bottleColor: slide.bottleColor ?? '#EFEAE2',
			assetKind: slide.assetKind ?? 'cloud',
			image: slide.image ?? EMPTY_FORM.image,
			amazonAffiliateLink: slide.amazonAffiliateLink ?? '',
			calloutTitle: callout.title ?? 'SMALL BATCH',
			calloutSub: callout.sub ?? 'Edition',
			dotColor: slide.dotColor ?? '#F7E7B4',
			sortOrder: Number(slide.sortOrder ?? 0),
			isActive: Boolean(slide.isActive ?? true)
		};
		drawerOpen = true;
	}

	function closeDrawer() {
		drawerOpen = false;
		editingSlide = null;
	}

	function navigateQuery({
		q = searchInput,
		theme = themeFilter,
		pageNum = 1,
		limit = data.pagination?.pageSize ?? 8
	}) {
		const params = new URLSearchParams(page.url.searchParams);
		if (q.trim()) params.set('q', q.trim());
		else params.delete('q');

		if (theme && theme !== 'all') params.set('theme', theme);
		else params.delete('theme');

		params.set('page', String(pageNum));
		params.set('limit', String(limit));

		goto(`${page.url.pathname}?${params.toString()}`, { keepFocus: true, noScroll: true });
	}

	function handleSearchSubmit(e) {
		e.preventDefault();
		navigateQuery({ q: searchInput, theme: themeFilter, pageNum: 1 });
	}

	function resetFilters() {
		searchInput = '';
		themeFilter = 'all';
		navigateQuery({ q: '', theme: 'all', pageNum: 1 });
	}

	function handleFormSubmit() {
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			await update({ reset: false });
			if (result.type === 'success') {
				thumbIndices = {};
				thumbFailed = {};
				closeDrawer();
				deleteTarget = null;
			}
		};
	}
</script>

<svelte:head>
	<title>Carousel Management · Admin</title>
</svelte:head>

<div class="min-h-screen bg-[#EFEAE2] px-4 py-8 text-[#1C1E1B] md:px-10 mt-20">
	<div class="mx-auto max-w-7xl space-y-6">
		<!-- Header -->
		<header class="flex flex-col gap-4 rounded-3xl border border-[#1C1E1B]/12 bg-[#F6F2EA] p-6 md:flex-row md:items-end md:justify-between">
			<div class="space-y-1.5">
				<p class="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#1C1E1B]/60">
					Admin Studio · Carousel CMS
				</p>
				<h1 class="font-serif text-3xl tracking-tight md:text-4xl">Carousel Slides</h1>
				<p class="text-xs text-[#1C1E1B]/70">
					Manage active showcase slides, palette tokens, bottle assets, affiliate links, and display ordering.
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-3">
				<span class="rounded-full border border-[#1C1E1B]/15 bg-[#EFEAE2] px-3.5 py-1.5 text-[11px] font-medium">
					{data.pagination?.total ?? 0} total slides
				</span>
				<button
					type="button"
					onclick={openCreateModal}
					class="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#1C1E1B] px-5 py-2.5 text-xs font-medium text-[#F6F2EA] transition hover:bg-[#31342F]"
				>
					<span>+ Add Slide</span>
				</button>
			</div>
		</header>

		<!-- Status Feedback -->
		{#if form?.message}
			<div
				class="rounded-2xl border px-4 py-3 text-xs font-medium {form.success
					? 'border-[#3C5A3E]/30 bg-[#E6EFE7] text-[#1F3A21]'
					: 'border-[#8C2D19]/30 bg-[#F9EAE6] text-[#6E1F0F]'}"
			>
				{form.message}
			</div>
		{/if}

		{#if data.error}
			<div class="rounded-2xl border border-[#8C2D19]/30 bg-[#F9EAE6] px-4 py-3 text-xs font-medium text-[#6E1F0F]">
				{data.error}
			</div>
		{/if}

		<!-- Search & Filters -->
		<form
			onsubmit={handleSearchSubmit}
			class="flex flex-col gap-3 rounded-3xl border border-[#1C1E1B]/12 bg-[#F6F2EA] p-4 md:flex-row md:items-center md:justify-between"
		>
			<div class="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
				<input
					type="search"
					bind:value={searchInput}
					placeholder="Search by id, word, title, meta, batch, or link..."
					class="w-full rounded-full border border-[#1C1E1B]/18 bg-[#EFEAE2] px-4 py-2 text-xs text-[#1C1E1B] placeholder:text-[#1C1E1B]/45 focus:border-[#1C1E1B] focus:outline-none sm:max-w-sm"
				/>

				<select
					bind:value={themeFilter}
					onchange={() => navigateQuery({ q: searchInput, theme: themeFilter, pageNum: 1 })}
					class="cursor-pointer rounded-full border border-[#1C1E1B]/18 bg-[#EFEAE2] px-4 py-2 text-xs text-[#1C1E1B] focus:border-[#1C1E1B] focus:outline-none"
				>
					<option value="all">All themes</option>
					<option value="light">Light slides</option>
					<option value="dark">Dark slides</option>
				</select>
			</div>

			<div class="flex items-center gap-2">
				<button
					type="submit"
					class="cursor-pointer rounded-full bg-[#1C1E1B] px-4 py-2 text-xs font-medium text-[#F6F2EA] transition hover:bg-[#31342F]"
				>
					Search
				</button>
				{#if searchInput || themeFilter !== 'all'}
					<button
						type="button"
						onclick={resetFilters}
						class="cursor-pointer rounded-full border border-[#1C1E1B]/20 px-4 py-2 text-xs font-medium text-[#1C1E1B]/80 transition hover:bg-[#EFEAE2]"
					>
						Reset
					</button>
				{/if}
			</div>
		</form>

		<!-- Data Table -->
		<div class="overflow-hidden rounded-3xl border border-[#1C1E1B]/12 bg-[#F6F2EA]">
			<div class="overflow-x-auto">
				<table class="w-full border-collapse text-left text-xs">
					<thead>
						<tr class="border-b border-[#1C1E1B]/12 bg-[#EFEAE2]/70 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1C1E1B]/65">
							<th class="px-4 py-3.5">Order</th>
							<th class="px-4 py-3.5">Slide</th>
							<th class="px-4 py-3.5">Palette</th>
							<th class="px-4 py-3.5">Theme</th>
							<th class="px-4 py-3.5">Price & Size</th>
							<th class="px-4 py-3.5">Batch</th>
							<th class="px-4 py-3.5">Amazon Link</th>
							<th class="px-4 py-3.5">Status</th>
							<th class="px-4 py-3.5 text-right">Actions</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-[#1C1E1B]/10">
						{#if data.slides.length === 0}
							<tr>
								<td colspan="9" class="px-6 py-12 text-center text-xs text-[#1C1E1B]/60">
									No carousel slides match your current filters.
								</td>
							</tr>
						{:else}
							{#each data.slides as slide (slide.id)}
								<tr class="transition hover:bg-[#EFEAE2]/60">
									<td class="px-4 py-3.5 font-mono text-[11px] text-[#1C1E1B]/70">
										#{slide.sortOrder ?? 0}
									</td>
									<td class="px-4 py-3.5">
										<div class="flex items-center gap-3">
											<div
												class="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#1C1E1B]/12"
												style="background: linear-gradient(135deg, {slide.bgLight ?? '#F4D5B8'}, {slide.bgDeep ?? '#D4A57D'});"
											>
												{#if slide.image}
													<img
														src={getThumbSrc(slide)}
														alt={slide.title}
														loading="lazy"
														decoding="async"
														referrerpolicy="no-referrer"
														onerror={() => handleThumbError(slide)}
														class="h-10 w-10 rounded-full object-cover"
													/>
												{/if}
											</div>
											<div>
												<div class="font-medium text-[#1C1E1B]">{slide.title}</div>
												<div class="text-[11px] text-[#1C1E1B]/55">
													<span class="font-semibold tracking-wider">{slide.word}</span> · <code>{slide.id}</code>
												</div>
											</div>
										</div>
									</td>
									<td class="px-4 py-3.5">
										<div class="flex items-center gap-1.5">
											<span class="h-4 w-4 rounded-full border border-black/15" style="background:{slide.bgLight};" title="bgLight"></span>
											<span class="h-4 w-4 rounded-full border border-black/15" style="background:{slide.bg};" title="bg"></span>
											<span class="h-4 w-4 rounded-full border border-black/15" style="background:{slide.accent};" title="accent"></span>
										</div>
									</td>
									<td class="px-4 py-3.5">
										<span
											class="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] {slide.theme === 'dark'
												? 'bg-[#2C1627] text-[#F6F1F4]'
												: 'border border-[#1C1E1B]/15 bg-[#EFEAE2] text-[#1C1E1B]'}"
										>
											{slide.theme}
										</span>
									</td>
									<td class="px-4 py-3.5">
										<div class="font-medium">{slide.price}</div>
										<div class="text-[11px] text-[#1C1E1B]/55">{slide.size}</div>
									</td>
									<td class="px-4 py-3.5 text-[11px] text-[#1C1E1B]/75">
										{slide.batch} · {slide.remaining} left
									</td>
									<td class="px-4 py-3.5">
										{#if slide.amazonAffiliateLink}
											<a
												href={slide.amazonAffiliateLink}
												target="_blank"
												rel="noopener noreferrer nofollow sponsored"
												class="inline-flex items-center gap-1 rounded-full border border-[#1C1E1B]/20 bg-[#EFEAE2] px-2.5 py-1 text-[10px] font-medium text-[#1C1E1B] transition hover:bg-[#1C1E1B] hover:text-[#F6F2EA]"
											>
												<span>Amazon</span>
												<span aria-hidden="true">↗</span>
											</a>
										{:else}
											<span class="text-[11px] text-[#1C1E1B]/40">—</span>
										{/if}
									</td>
									<td class="px-4 py-3.5">
										<span
											class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium {slide.isActive
												? 'bg-[#E6EFE7] text-[#1F3A21]'
												: 'bg-[#EFEAE2] text-[#1C1E1B]/55'}"
										>
											<span class="h-1.5 w-1.5 rounded-full {slide.isActive ? 'bg-[#2E7D32]' : 'bg-[#1C1E1B]/35'}"></span>
											{slide.isActive ? 'Active' : 'Draft'}
										</span>
									</td>
									<td class="px-4 py-3.5 text-right">
										<div class="inline-flex items-center gap-2">
											<button
												type="button"
												onclick={() => openEditModal(slide)}
												class="cursor-pointer rounded-full border border-[#1C1E1B]/20 px-3 py-1 text-[11px] font-medium transition hover:bg-[#1C1E1B] hover:text-[#F6F2EA]"
											>
												Edit
											</button>
											<button
												type="button"
												onclick={() => (deleteTarget = slide)}
												class="cursor-pointer rounded-full border border-[#8C2D19]/30 px-3 py-1 text-[11px] font-medium text-[#8C2D19] transition hover:bg-[#8C2D19] hover:text-white"
											>
												Delete
											</button>
										</div>
									</td>
								</tr>
							{/each}
						{/if}
					</tbody>
				</table>
			</div>

			<!-- Pagination Bar -->
			<div class="flex flex-col gap-3 border-t border-[#1C1E1B]/12 bg-[#EFEAE2]/50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
				<div class="flex items-center gap-3 text-[11px] text-[#1C1E1B]/65">
					<span>
						Page <strong>{data.pagination?.page ?? 1}</strong> of <strong>{data.pagination?.totalPages ?? 1}</strong>
					</span>
					<label class="inline-flex items-center gap-1.5">
						<span>Rows:</span>
						<select
							value={data.pagination?.pageSize ?? 8}
							onchange={(e) =>
								navigateQuery({
									q: searchInput,
									theme: themeFilter,
									pageNum: 1,
									limit: Number(e.currentTarget.value)
								})}
							class="cursor-pointer rounded-full border border-[#1C1E1B]/18 bg-[#F6F2EA] px-2.5 py-1 text-[11px]"
						>
							<option value={5}>5</option>
							<option value={8}>8</option>
							<option value={12}>12</option>
							<option value={20}>20</option>
						</select>
					</label>
				</div>

				<div class="flex items-center gap-1.5">
					<button
						type="button"
						disabled={(data.pagination?.page ?? 1) <= 1}
						onclick={() => navigateQuery({ pageNum: (data.pagination?.page ?? 1) - 1 })}
						class="cursor-pointer rounded-full border border-[#1C1E1B]/20 bg-[#F6F2EA] px-3 py-1 text-[11px] font-medium disabled:cursor-not-allowed disabled:opacity-40"
					>
						Prev
					</button>

					{#each Array.from({ length: data.pagination?.totalPages ?? 1 }, (_, i) => i + 1) as p}
						<button
							type="button"
							onclick={() => navigateQuery({ pageNum: p })}
							class="h-7 min-w-7 cursor-pointer rounded-full px-2 text-[11px] font-medium transition {p === data.pagination?.page
								? 'bg-[#1C1E1B] text-[#F6F2EA]'
								: 'border border-[#1C1E1B]/15 bg-[#F6F2EA] text-[#1C1E1B] hover:bg-[#EFEAE2]'}"
						>
							{p}
						</button>
					{/each}

					<button
						type="button"
						disabled={(data.pagination?.page ?? 1) >= (data.pagination?.totalPages ?? 1)}
						onclick={() => navigateQuery({ pageNum: (data.pagination?.page ?? 1) + 1 })}
						class="cursor-pointer rounded-full border border-[#1C1E1B]/20 bg-[#F6F2EA] px-3 py-1 text-[11px] font-medium disabled:cursor-not-allowed disabled:opacity-40"
					>
						Next
					</button>
				</div>
			</div>
		</div>
	</div>
</div>

<!-- Create / Edit Slide Drawer -->
{#if drawerOpen}
	<div class="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]">
		<div class="flex h-full w-full max-w-2xl flex-col overflow-hidden bg-[#F6F2EA] text-[#1C1E1B] shadow-2xl">
			<div class="flex items-center justify-between border-b border-[#1C1E1B]/12 px-6 py-4">
				<div>
					<p class="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1C1E1B]/55">
						{editingSlide ? 'Update Slide' : 'Create Slide'}
					</p>
					<h2 class="font-serif text-2xl">{editingSlide ? editingSlide.title : 'New Carousel Slide'}</h2>
				</div>
				<button
					type="button"
					onclick={closeDrawer}
					class="cursor-pointer rounded-full border border-[#1C1E1B]/20 px-3 py-1.5 text-xs font-medium hover:bg-[#EFEAE2]"
				>
					Close
				</button>
			</div>

			<form
				method="POST"
				action={editingSlide ? '?/update' : '?/create'}
				use:enhance={handleFormSubmit}
				class="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs"
			>
				{#if editingSlide}
					<input type="hidden" name="originalId" value={draft.originalId} />
				{/if}

				<div class="grid gap-4 sm:grid-cols-3">
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Slide ID</span>
						<input
							name="id"
							required
							readonly={Boolean(editingSlide)}
							bind:value={draft.id}
							class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2 read-only:opacity-60"
						/>
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Display Word</span>
						<input
							name="word"
							required
							bind:value={draft.word}
							class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2 uppercase"
						/>
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Sort Order</span>
						<input
							type="number"
							name="sortOrder"
							bind:value={draft.sortOrder}
							class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2"
						/>
					</label>
				</div>

				<div class="grid gap-4 sm:grid-cols-2">
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Title</span>
						<input
							name="title"
							required
							bind:value={draft.title}
							class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2"
						/>
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Meta Label</span>
						<input
							name="meta"
							bind:value={draft.meta}
							placeholder="01 / 06 · HAND CREAM"
							class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2"
						/>
					</label>
				</div>

				<label class="block space-y-1">
					<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Description</span>
					<textarea
						name="desc"
						rows="3"
						bind:value={draft.desc}
						class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2"
					></textarea>
				</label>

				<div class="grid gap-4 sm:grid-cols-4">
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Price</span>
						<input name="price" bind:value={draft.price} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Size</span>
						<input name="size" bind:value={draft.size} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Batch</span>
						<input name="batch" bind:value={draft.batch} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Remaining</span>
						<input name="remaining" bind:value={draft.remaining} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
					</label>
				</div>

				<div class="grid gap-4 sm:grid-cols-3">
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Rating</span>
						<input name="rating" bind:value={draft.rating} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Reviews</span>
						<input name="reviews" bind:value={draft.reviews} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Theme</span>
						<select name="theme" bind:value={draft.theme} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2">
							<option value="light">light</option>
							<option value="dark">dark</option>
						</select>
					</label>
				</div>

				<div class="grid gap-4 sm:grid-cols-2">
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Tags (comma separated)</span>
						<input name="tags" bind:value={draft.tagsText} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Tagline</span>
						<input name="tagline" bind:value={draft.tagline} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
					</label>
				</div>

				<div class="grid gap-4 sm:grid-cols-5">
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">BG Light</span>
						<input type="color" name="bgLight" bind:value={draft.bgLight} class="h-10 w-full cursor-pointer rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] p-1" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">BG Mid</span>
						<input type="color" name="bg" bind:value={draft.bg} class="h-10 w-full cursor-pointer rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] p-1" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">BG Deep</span>
						<input type="color" name="bgDeep" bind:value={draft.bgDeep} class="h-10 w-full cursor-pointer rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] p-1" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Accent</span>
						<input type="color" name="accent" bind:value={draft.accent} class="h-10 w-full cursor-pointer rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] p-1" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Dot</span>
						<input type="color" name="dotColor" bind:value={draft.dotColor} class="h-10 w-full cursor-pointer rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] p-1" />
					</label>
				</div>

				<div class="grid gap-4 sm:grid-cols-3">
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Bottle Type</span>
						<select name="bottleType" bind:value={draft.bottleType} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2">
							<option value="pump">pump</option>
							<option value="spray">spray</option>
							<option value="jar">jar</option>
							<option value="dropper">dropper</option>
							<option value="oil">oil</option>
							<option value="tube">tube</option>
						</select>
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Asset Kind</span>
						<select name="assetKind" bind:value={draft.assetKind} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2">
							<option value="jasmine">jasmine</option>
							<option value="dew">dew</option>
							<option value="cloud">cloud</option>
							<option value="rose">rose</option>
							<option value="night">night</option>
						</select>
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Bottle Color</span>
						<input type="color" name="bottleColor" bind:value={draft.bottleColor} class="h-10 w-full cursor-pointer rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] p-1" />
					</label>
				</div>

				<div class="grid gap-4 sm:grid-cols-2">
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Callout Title</span>
						<input name="calloutTitle" bind:value={draft.calloutTitle} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
					</label>
					<label class="space-y-1">
						<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Callout Subtitle</span>
						<input name="calloutSub" bind:value={draft.calloutSub} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
					</label>
				</div>

				<label class="block space-y-1">
					<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Image Path</span>
					<input name="image" bind:value={draft.image} class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2" />
				</label>

				<label class="block space-y-1">
					<span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C1E1B]/65">Amazon Affiliate Link</span>
					<input
						type="url"
						name="amazonAffiliateLink"
						bind:value={draft.amazonAffiliateLink}
						placeholder="https://www.amazon.in/dp/... or https://amzn.to/..."
						class="w-full rounded-xl border border-[#1C1E1B]/20 bg-[#EFEAE2] px-3 py-2 placeholder:text-[#1C1E1B]/40 focus:border-[#1C1E1B] focus:outline-none"
					/>
				</label>

				<label class="inline-flex cursor-pointer items-center gap-2.5 pt-1">
					<input type="checkbox" name="isActive" checked={draft.isActive} class="h-4 w-4 rounded accent-[#1C1E1B]" />
					<span class="text-xs font-medium">Active in public carousel</span>
				</label>

				<div class="flex items-center justify-end gap-3 border-t border-[#1C1E1B]/12 pt-4">
					<button
						type="button"
						onclick={closeDrawer}
						class="cursor-pointer rounded-full border border-[#1C1E1B]/20 px-4 py-2 text-xs font-medium hover:bg-[#EFEAE2]"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={submitting}
						class="cursor-pointer rounded-full bg-[#1C1E1B] px-5 py-2 text-xs font-medium text-[#F6F2EA] hover:bg-[#31342F] disabled:opacity-50"
					>
						{submitting ? 'Saving...' : editingSlide ? 'Save Changes' : 'Create Slide'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<!-- Delete Confirmation Modal -->
{#if deleteTarget}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
		<div class="w-full max-w-md space-y-4 rounded-3xl border border-[#1C1E1B]/15 bg-[#F6F2EA] p-6 text-[#1C1E1B] shadow-2xl">
			<p class="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C2D19]">Confirm Deletion</p>
			<h3 class="font-serif text-2xl">Delete "{deleteTarget.title}"?</h3>
			<p class="text-xs leading-relaxed text-[#1C1E1B]/70">
				This permanently removes <code>{deleteTarget.id}</code> from <code>carousel_slides</code>.
			</p>
			<form method="POST" action="?/delete" use:enhance={handleFormSubmit} class="flex items-center justify-end gap-2.5 pt-2">
				<input type="hidden" name="id" value={deleteTarget.id} />
				<button
					type="button"
					onclick={() => (deleteTarget = null)}
					class="cursor-pointer rounded-full border border-[#1C1E1B]/20 px-4 py-2 text-xs font-medium hover:bg-[#EFEAE2]"
				>
					Cancel
				</button>
				<button
					type="submit"
					disabled={submitting}
					class="cursor-pointer rounded-full bg-[#8C2D19] px-5 py-2 text-xs font-medium text-white hover:bg-[#6E1F0F] disabled:opacity-50"
				>
					{submitting ? 'Deleting...' : 'Delete Slide'}
				</button>
			</form>
		</div>
	</div>
{/if}