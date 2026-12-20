<script>
	import { goto } from '$app/navigation';

	/** @type {import('./$types').PageData} */
	export let data;

	/** @typedef {'all' | 'frames' | 'brochures' | 'albums'} Category */
	/** @typedef {import('./$types').PageData['products'][number]} MemoryProduct */

	const PAGE_SIZE = 9;

	/** @type {Category} */
	let activeCategory = 'all';
	let activeFormat =
		data.products?.[1]?.name ?? data.products?.[0]?.name ?? 'Acrylic Frame · 12×18"';
	let orderRef = '';
	let currentPage = 1;
	/** @type {Set<string>} */
	let savedSlugs = new Set();

	const steps = [
		{
			step: '01',
			phase: 'Capture',
			title: 'Choose your favorite frame style or album style',
			description:
				'Select from acrylic frames (12×8" to 24×30"), gallery walls, wooden collage layouts, albums, books, or video brochures.',
			previewTitle: 'Format & Size Locked',
			previewDetail: 'Cast acrylic, tabletop standoffs, or tri-fold brochure with a dedicated QR zone.',
			icon: 'frame'
		},
		{
			step: '02',
			phase: 'Customize',
			title: 'Share your memories with videos.',
			description:
				'Pair your print photo with a short video clip and order ID—sent straight to our WhatsApp desk or attached to your memory_orders row.',
			previewTitle: 'Media Linked to Token',
			previewDetail: 'Photo crop verified for print; video hosted behind a permanent /v/[token] route.',
			icon: 'video'
		},
		{
			step: '03',
			phase: 'Connect',
			title: 'We create a frame that speaks your story with lifetime free access.',
			description:
				'Every piece ships with built-in scan technology so recipients can watch anytime—and you can swap the linked clip later without reprinting.',
			previewTitle: 'Scan → Instant Playback',
			previewDetail: 'Opens in mobile browsers with zero app install required.',
			icon: 'qr'
		},
		{
			step: '04',
			phase: 'Celebrate',
			title: 'We craft and deliver you a perfect frame.',
			description:
				'Printed, protective-filmed, and packed for pan-India (₹) dispatch with a quick-scan card for future video updates.',
			previewTitle: 'Quality Check & Dispatch',
			previewDetail: 'Protective film, corner guards, and WhatsApp support card included.',
			icon: 'ship'
		}
	];

	let activeIndex = 0;
	$: activeStep = steps[activeIndex];

	const colLeft = [
		{
			src: 'https://i.etsystatic.com/22658620/r/il/2071a9/3191130186/il_fullxfull.3191130186_cvhc.jpg',
			alt: 'Custom framed print'
		},
		{
			src: 'https://www.photoland.in/wp-content/uploads/2021/12/photo-frame_set-of-8-Family-tree-d4-a-1-600x600.jpg',
			alt: 'Family gallery frame set'
		}
	];

	const colCenter = [
		{
			src: 'https://m.media-amazon.com/images/I/41I5h3JPgUL.jpg',
			alt: 'Tabletop photo frame'
		},
		{
			src: 'https://m.media-amazon.com/images/I/81gawEVRD1L._UF894,1000_QL80_.jpg',
			alt: 'Video-linked acrylic display'
		},
		{
			src: 'https://m.media-amazon.com/images/I/617Yz5mVNHL.jpg',
			alt: 'Keepsake wall frame'
		}
	];

	const colRight = [
		{
			src: 'https://homafy.com/wp-content/uploads/2023/03/love-photo-frame.jpg',
			alt: 'Couple memory frame'
		},
		{
			src: 'https://riverandcoast.co.uk/wp-content/uploads/2024/08/Name-Frame_Personalised-PhotoFrame_Personalised-Frame_Text-Frame-3-768x1024.jpg',
			alt: 'Personalized name frame'
		}
	];

	const mobileAndTabletFrames = [...colLeft, ...colCenter, ...colRight].slice(0, 6);

	$: products = data.products ?? [];
	$: whatsappNumber = data.whatsappNumber ?? '919008527266';

	$: filteredProducts =
		activeCategory === 'all'
			? products
			: products.filter((p) => p.category === activeCategory);

	$: totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));

	$: if (currentPage > totalPages) {
		currentPage = totalPages;
	}

	$: paginatedProducts = filteredProducts.slice(
		(currentPage - 1) * PAGE_SIZE,
		currentPage * PAGE_SIZE
	);

	$: startItem = filteredProducts.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
	$: endItem = Math.min(currentPage * PAGE_SIZE, filteredProducts.length);

	/** @param {Category} category */
	function selectCategory(category) {
		activeCategory = category;
		currentPage = 1;
	}

	/** @param {number} page */
	function goToPage(page) {
		currentPage = Math.min(Math.max(1, page), totalPages);
		document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	$: waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
		`Treasure of Memories (India ₹) — ${activeFormat}${orderRef ? ` | Order: ${orderRef}` : ''} | Video QR link setup.`
	)}`;

	/** @param {string} slug */
	function getDetailsHref(slug) {
	const params = new URLSearchParams();
	if (orderRef.trim()) params.set('orderRef', orderRef.trim());
	const query = params.toString();
	return `/gifts/${encodeURIComponent(slug)}${query ? `?${query}` : ''}`;
}

	/** @param {MemoryProduct} item */
	function openProductDetails(item) {
		activeFormat = item.name;
		void goto(getDetailsHref(item.slug));
	}

	/** @param {string} slug */
	function toggleSaved(slug) {
		const next = new Set(savedSlugs);
		if (next.has(slug)) next.delete(slug);
		else next.add(slug);
		savedSlugs = next;
	}
</script>

<div class="min-h-screen overflow-x-hidden bg-[#171d14] text-[#eef3ea] pb-24">
	<header class="border-b border-white/10">
		<div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
			<div class="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
				<!-- Copy & CTAs -->
				<div class="figma-hero-glass rounded-3xl border border-white/10 p-6 sm:p-8 lg:col-span-6 xl:col-span-5 space-y-4">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="glass-chip rounded-full px-3 py-1 text-xs font-semibold text-[#f39ab0]">
							Every Frame Has Built-In Video Technology
						</span>
						<span class="text-xs font-medium text-[#9ec48c]">India (₹)</span>
					</div>

					<h1 class="text-3xl font-bold tracking-tight text-white sm:text-5xl leading-[1.08]">
						Unique styles are finally here
					</h1>

					<p class="text-sm sm:text-base lg:text-lg text-[#c7d3c0] leading-relaxed">
						Every Photo Frame, Album, Brochure, or Greeting Card you order comes with built-in video technology. Scan any photo and the video plays instantly on mobile.
					</p>

					<div class="flex flex-col sm:flex-row sm:flex-wrap gap-3 pt-2">
						<a
							href="#categories"
							class="w-full sm:w-auto text-center rounded-xl bg-[#d94b5a] px-6 py-3 text-sm font-semibold text-white hover:bg-[#e25c6a] transition"
						>
							Buy Photo Frames
						</a>
						<a
							href={waHref}
							target="_blank"
							rel="noopener noreferrer"
							class="w-full sm:w-auto text-center glass-subcard rounded-xl border border-white/15 px-5 py-3 text-sm font-medium text-[#eef3ea] hover:bg-white/10 transition"
						>
							WhatsApp Upload Desk
						</a>
					</div>
				</div>

				<!-- Mobile: horizontal swipe strip -->
				<div class="no-scrollbar flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory md:hidden">
					{#each mobileAndTabletFrames as frame}
						<div class="h-52 w-36 shrink-0 snap-start overflow-hidden rounded-2xl border border-white/10 bg-black/30">
							<img src={frame.src} alt={frame.alt} loading="lazy" class="size-full object-cover" />
						</div>
					{/each}
				</div>

				<!-- Tablet (md): balanced 3-column grid -->
				<div class="hidden md:grid md:grid-cols-3 md:gap-4 lg:hidden">
					{#each mobileAndTabletFrames as frame}
						<div class="aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-black/30">
							<img src={frame.src} alt={frame.alt} loading="lazy" class="size-full object-cover" />
						</div>
					{/each}
				</div>

				<!-- Desktop (lg+): staggered 3-column collage inside grid -->
				<div class="hidden lg:grid lg:col-span-6 xl:col-span-7 lg:grid-cols-3 lg:items-center lg:gap-4">
					<div class="grid gap-4">
						{#each colLeft as frame}
							<div class="aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-black/30">
								<img src={frame.src} alt={frame.alt} loading="lazy" class="size-full object-cover" />
							</div>
						{/each}
					</div>

					<div class="grid gap-4 lg:-my-6">
						{#each colCenter as frame}
							<div class="aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-black/30">
								<img src={frame.src} alt={frame.alt} loading="lazy" class="size-full object-cover" />
							</div>
						{/each}
					</div>

					<div class="grid gap-4">
						{#each colRight as frame}
							<div class="aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-black/30">
								<img src={frame.src} alt={frame.alt} loading="lazy" class="size-full object-cover" />
							</div>
						{/each}
					</div>
				</div>
			</div>
		</div>
	</header>

	<!-- Memory Studio Product Cards (Max 9 per page + Details Redirect) -->
	<section id="categories" aria-labelledby="categories-heading" class="border-b border-white/10 bg-[#121710]/70">
		<div class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
			<div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<span class="glass-chip inline-flex items-center rounded-full px-3 py-1 text-xs font-medium text-[#9ec48c]">
						memory_products · India (₹)
					</span>
					<h2 id="categories-heading" class="mt-3 text-3xl font-semibold tracking-tight text-white">
						Acrylic Frames, Brochures &amp; Albums
					</h2>
					<p class="mt-1.5 text-sm text-[#b5c3ae]">
						Click any card to open product details and link your <span class="font-mono text-[#cde7bf]">/v/&lt;token&gt;</span> video.
					</p>
				</div>

				<div class="flex flex-wrap gap-2">
					{#each [
						{ id: 'all', label: 'All' },
						{ id: 'frames', label: 'Acrylic Frames' },
						{ id: 'brochures', label: 'Brochures' },
						{ id: 'albums', label: 'Albums & Books' }
					] as tab}
						<button
							type="button"
							on:click={() => selectCategory(/** @type {Category} */ (tab.id))}
							class="glass-tab rounded-full px-4 py-1.5 text-xs font-medium border transition {activeCategory === tab.id
								? 'border-[#9ec48c] bg-[#9ec48c] text-[#12180f] font-semibold'
								: 'border-white/10 text-[#c7d3c0] hover:border-white/25'}"
						>
							{tab.label}
						</button>
					{/each}
				</div>
			</div>

			<div class="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
				{#each paginatedProducts as item}
					{@const isSaved = savedSlugs.has(item.slug)}
					{@const detailsHref = getDetailsHref(item.slug)}
					<article
						role="button"
						tabindex="0"
						on:click={() => openProductDetails(item)}
						on:keydown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.preventDefault();
								openProductDetails(item);
							}
						}}
						class="glass-subcard group flex h-full cursor-pointer flex-col rounded-2xl border border-white/10 bg-[#1a2217]/80 p-3.5 transition hover:border-[#9ec48c]/60 hover:bg-white/[0.06] focus:outline-none focus:ring-2 focus:ring-[#9ec48c]/60"
					>
						<div class="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-black/40">
							<img
								src={item.src}
								alt={item.alt}
								loading="lazy"
								class="size-full object-cover transition duration-300 group-hover:scale-[1.03]"
							/>
						</div>

						<div class="mt-3.5 flex flex-1 flex-col justify-between">
							<div>
								<p class="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9fb095]">
									{item.kicker}
								</p>
								<h3 class="mt-1 text-base font-semibold leading-snug text-white">
									{item.name}
								</h3>
								<p class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#b5c3ae]">
									{item.spec}
								</p>
							</div>

							<div class="mt-4 flex items-center justify-between gap-2 pt-1">
								<span class="text-sm font-semibold text-white">{item.priceINR}</span>

								<div class="flex items-center gap-2">
									<button
										type="button"
										aria-label={isSaved ? `Remove ${item.name} from saved` : `Save ${item.name}`}
										aria-pressed={isSaved}
										on:click|stopPropagation={() => toggleSaved(item.slug)}
										class="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/30 text-white/80 transition hover:border-white/35 hover:text-white"
									>
										<svg
											viewBox="0 0 24 24"
											class="h-4 w-4 {isSaved ? 'fill-[#f39ab0] text-[#f39ab0]' : 'fill-none stroke-current'}"
											stroke-width="1.8"
											aria-hidden="true"
										>
											<path d="M12 20.5l-1.45-1.32C5.4 14.5 2 11.42 2 7.65 2 4.58 4.42 2.2 7.5 2.2c1.74 0 3.41.81 4.5 2.09A5.96 5.96 0 0 1 16.5 2.2C19.58 2.2 22 4.58 22 7.65c0 3.77-3.4 6.85-8.55 11.54L12 20.5z" />
										</svg>
									</button>

									<a
										href={detailsHref}
										on:click|stopPropagation={() => (activeFormat = item.name)}
										class="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white transition group-hover:border-[#9ec48c] group-hover:bg-[#9ec48c] group-hover:text-[#12180f]"
									>
										Buy <span aria-hidden="true">&nearr;</span>
									</a>
								</div>
							</div>
						</div>
					</article>
				{/each}
			</div>

			<!-- Pagination (Max 9 per page) -->
			<div class="mt-8 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 sm:flex-row">
				<p class="text-xs text-[#9fb095]">
					Showing {startItem}&ndash;{endItem} of {filteredProducts.length} (max {PAGE_SIZE} per page)
				</p>

				<nav class="flex items-center gap-1.5" aria-label="Product pagination">
					<button
						type="button"
						disabled={currentPage === 1}
						on:click={() => goToPage(currentPage - 1)}
						class="glass-subcard rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium text-[#eef3ea] transition hover:border-[#9ec48c]/60 disabled:cursor-not-allowed disabled:opacity-40"
					>
						Prev
					</button>

					{#each Array.from({ length: totalPages }, (_, i) => i + 1) as page}
						<button
							type="button"
							aria-current={page === currentPage ? 'page' : undefined}
							on:click={() => goToPage(page)}
							class="h-8 min-w-8 rounded-full border px-2.5 text-xs font-medium transition {page === currentPage
								? 'border-[#9ec48c] bg-[#9ec48c] font-semibold text-[#12180f]'
								: 'glass-subcard border-white/15 text-[#c7d3c0] hover:border-white/30'}"
						>
							{page}
						</button>
					{/each}

					<button
						type="button"
						disabled={currentPage === totalPages}
						on:click={() => goToPage(currentPage + 1)}
						class="glass-subcard rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium text-[#eef3ea] transition hover:border-[#9ec48c]/60 disabled:cursor-not-allowed disabled:opacity-40"
					>
						Next
					</button>
				</nav>
			</div>
		</div>
	</section>

	<!-- How It Works -->
	<section id="how-it-works" aria-labelledby="how-it-works-heading" class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
		<div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
			<div>
				<span class="glass-chip inline-flex items-center rounded-full px-3 py-1 text-xs font-medium text-[#9ec48c]">
					Memory Studio Workflow
				</span>
				<h2 id="how-it-works-heading" class="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
					How It Works
				</h2>
				<p class="mt-2 text-base sm:text-lg text-[#b9c7b2]">
					Capture &rarr; Customize &rarr; Celebrate
				</p>
			</div>

			<a
				href={waHref}
				target="_blank"
				rel="noopener noreferrer"
				class="glass-subcard self-start sm:self-auto rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-[#eef3ea] hover:border-[#9ec48c]/70 transition"
			>
				Start Step {activeStep.step} on WhatsApp &rarr;
			</a>
		</div>

		<div class="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7" role="tablist" aria-label="How it works steps">
				{#each steps as item, idx}
					{@const selected = activeIndex === idx}
					<button
						type="button"
						role="tab"
						aria-selected={selected}
						on:click={() => (activeIndex = idx)}
						class="glass-subcard group relative flex h-full flex-col justify-between rounded-2xl border p-6 text-left transition {selected
							? 'border-[#9ec48c] bg-white/10 ring-1 ring-[#9ec48c]/40'
							: 'border-white/10 hover:border-white/25'}"
					>
						<div>
							<div class="flex items-center justify-between gap-3">
								<span class="flex h-10 w-10 items-center justify-center rounded-xl bg-[#9ec48c]/15 text-[#9ec48c]">
									{#if item.icon === 'frame'}
										<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
											<rect x="3" y="4" width="18" height="16" rx="2.5" />
											<path d="M8 15l3-3 2.5 2.5L17 11l3 4" />
										</svg>
									{:else if item.icon === 'video'}
										<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
											<rect x="3" y="5" width="14" height="14" rx="2.5" />
											<path d="M17 10l4-2.5v9L17 14v-4z" />
										</svg>
									{:else if item.icon === 'qr'}
										<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
											<rect x="4" y="4" width="6" height="6" rx="1" />
											<rect x="14" y="4" width="6" height="6" rx="1" />
											<rect x="4" y="14" width="6" height="6" rx="1" />
											<path d="M14 14h3v3h-3zM17 17h3v3h-3z" />
										</svg>
									{:else}
										<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
											<path d="M21 8l-9-5-9 5 9 5 9-5z" />
											<path d="M3 8v8l9 5 9-5V8" />
										</svg>
									{/if}
								</span>
								<span class="font-mono text-xs font-semibold text-[#9ec48c]">
									{item.step} &middot; {item.phase}
								</span>
							</div>

							<h3 class="mt-5 text-base font-semibold leading-snug text-white">
								{item.title}
							</h3>
							<p class="mt-2.5 text-sm leading-relaxed text-[#b5c3ae]">
								{item.description}
							</p>
						</div>

						<div class="mt-5 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-[#cde0c3]">
							<span>{selected ? 'Viewing live preview' : 'Preview step'}</span>
							<span class="transition-transform group-hover:translate-x-0.5">&rarr;</span>
						</div>
					</button>
				{/each}
			</div>

			<aside class="figma-hero-glass rounded-3xl border border-white/10 p-6 sm:p-8 lg:col-span-5 lg:sticky lg:top-24 space-y-5">
				<div class="flex items-center justify-between text-xs">
					<span class="rounded-full bg-[#9ec48c]/20 px-3 py-1 font-semibold text-[#cde7bf]">
						Step {activeStep.step} of 04
					</span>
					<span class="text-[#9fb095] truncate max-w-[180px]">{activeFormat}</span>
				</div>

				<div class="rounded-2xl border border-white/10 bg-black/40 p-5 space-y-4">
					<div class="flex items-center justify-between">
						<span class="text-xs uppercase tracking-wider text-[#9ec48c]">{activeStep.phase}</span>
						<span class="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#171d14]">
							/v/&lt;token&gt;
						</span>
					</div>
					<h3 class="text-xl font-semibold text-white">{activeStep.previewTitle}</h3>
					<p class="text-sm text-[#c7d3c0] leading-relaxed">{activeStep.previewDetail}</p>
				</div>

				<div class="grid grid-cols-4 gap-2">
					{#each steps as s, i}
						<button
							type="button"
							aria-label={`Jump to step ${s.step}`}
							on:click={() => (activeIndex = i)}
							class="h-1.5 rounded-full transition {i <= activeIndex ? 'bg-[#9ec48c]' : 'bg-white/15'}"
						></button>
					{/each}
				</div>

				<div class="space-y-2">
					<label class="sr-only" for="memory-order-ref">Order ID</label>
					<input
						id="memory-order-ref"
						type="text"
						bind:value={orderRef}
						placeholder="Order ID (optional, for WhatsApp handoff)"
						class="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-[#9ec48c] focus:outline-none"
					/>
				</div>

				<div class="flex flex-col sm:flex-row gap-2.5 pt-1">
					<a
						href={waHref}
						target="_blank"
						rel="noopener noreferrer"
						class="flex-1 rounded-xl bg-[#9ec48c] px-4 py-3 text-center text-sm font-semibold text-[#12180f] hover:bg-[#aed19d] transition"
					>
						Send Photo &amp; Video
					</a>
					<a
						href="#categories"
						class="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-center text-sm font-medium text-[#eef3ea] hover:bg-white/10 transition"
					>
						Pick Size
					</a>
				</div>
			</aside>
		</div>
	</section>

	<!-- Clean Full-Width Bottom Dock -->
	<div class="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#121710]/90 backdrop-blur-md">
		<div class="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
			<div class="min-w-0 text-xs sm:text-sm">
				<span class="font-semibold text-[#9ec48c]">India (₹)</span>
				<span class="mx-1.5 text-white/30">·</span>
				<span class="truncate text-[#eef3ea]">{activeFormat}</span>
			</div>

			<div class="flex shrink-0 items-center gap-2">
				<input
					type="text"
					bind:value={orderRef}
					placeholder="Order ID"
					class="hidden w-32 rounded-full border border-white/15 bg-[#1a2217] px-3 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-[#9ec48c] focus:outline-none sm:block"
				/>
				<a
					href={waHref}
					target="_blank"
					rel="noopener noreferrer"
					class="rounded-full bg-[#9ec48c] px-4 py-1.5 text-xs font-semibold text-[#12180f] hover:bg-[#aed19d] transition whitespace-nowrap"
				>
					Send Media &nearr;
				</a>
			</div>
		</div>
	</div>
</div>

<style>
	.no-scrollbar::-webkit-scrollbar {
		display: none;
	}
	.no-scrollbar {
		-ms-overflow-style: none;
		scrollbar-width: none;
	}
</style>