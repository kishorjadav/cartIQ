<script>
	/** @type {import('./$types').PageData} */
	export let data;

	const WHATSAPP_NUMBER = data.whatsappNumber || '919008527266';

	/** @typedef {'overview' | 'specs' | 'compare' | 'fit'} DetailTab */
	/** @type {DetailTab} */
	let activeTab = 'overview';
	let activeThumb = 0;
	let selectedFit = 'wall';
	let orderRef = data.orderRef || '';
	let isSaved = false;
	let copiedLink = false;
	/** @type {Set<string>} */
	let brokenSrcs = new Set();

	const presets = [
		{ filter: 'none', transform: 'scale(1)' },
		{ filter: 'contrast(1.06) saturate(1.08)', transform: 'scale(1.03)' },
		{ filter: 'brightness(1.03) contrast(1.04)', transform: 'scale(1.02)' }
	];

	const fitProfiles = [
		{
			id: 'wall',
			label: 'Feature Wall',
			note: 'Best for 16×24", 18×24", and 24×30" acrylic prints with standoff mounts and mobile-scannable /v/<token> placement.'
		},
		{
			id: 'desk',
			label: 'Desk / Shelf',
			note: 'Ideal for 12×8" and 12×18" formats—easy to pick up and scan on mobile without unmounting.'
		},
		{
			id: 'gift',
			label: 'Gifting & Events',
			note: 'Pairs brochures and albums with a quick-scan card so recipients can replay videos anytime.'
		}
	];

	$: product = data.product;
	$: related = data.related || [];
	$: gallery = (product?.images || [product?.image_url].filter(Boolean)).map((src, i) => ({
		src,
		preset: presets[i % presets.length]
	}));
	$: activeSlide = gallery[activeThumb] || { src: product?.image_url || '', preset: presets[0] };
	$: activeFitProfile = fitProfiles.find((f) => f.id === selectedFit) || fitProfiles[0];

	$: descriptionBullets = [
		product?.spec || 'Custom physical keepsake linked to permanent /v/<token> video playback.',
		'Pan-India (₹) dispatch with protective film, corner guards, and lifetime QR access.',
		'Swap or update the linked video clip later via WhatsApp without reprinting the frame.'
	];

	$: trustChecks = [
		{ ok: true, label: 'India (₹) Locked Pricing' },
		{ ok: true, label: 'Zero-App /v/<token> Playback' },
		{ ok: true, label: 'Protective Film & Guards' }
	];

	$: waHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
		`Treasure of Memories (India ₹) — ${product?.name || ''} (${product?.priceINR || ''})${
			orderRef.trim() ? ` | Order: ${orderRef.trim()}` : ''
		} | Video QR link setup.`
	)}`;

	/** @param {string} src */
	function canShow(src) {
		return Boolean(src) && !brokenSrcs.has(src);
	}

	/** @param {string} src */
	function markBroken(src) {
		const next = new Set(brokenSrcs);
		next.add(src);
		brokenSrcs = next;
	}

	/** @param {string} slug */
	function memoryHref(slug) {
		const params = new URLSearchParams();
		if (orderRef.trim()) params.set('orderRef', orderRef.trim());
		const q = params.toString();
		return `/memories/${encodeURIComponent(slug)}${q ? `?${q}` : ''}`;
	}

	async function copyProductLink() {
		try {
			await navigator.clipboard.writeText(window.location.href);
			copiedLink = true;
			setTimeout(() => {
				copiedLink = false;
			}, 1800);
		} catch {
			copiedLink = false;
		}
	}
</script>

<section class="min-h-screen w-full bg-[#171d14] text-[#eef2ec]">
	<div class="mx-auto w-[min(1240px,calc(100%-2rem))] space-y-14 py-8 sm:py-12">
		<!-- Top Breadcrumb -->
		<div class="flex flex-wrap items-center  justify-between gap-3 text-xs font-semibold text-[#9aa696]">
			<div class="flex flex-wrap items-center gap-2">
				<a href="/" class="no-underline transition hover:text-[#eef2ec]">Home</a>
				<span>/</span>
				<a href="/memories" class="no-underline transition hover:text-[#eef2ec]">Memory Studio</a>
				{#if product?.category}
					<span>/</span>
					<span class="capitalize">{product.category}</span>
				{/if}
				<span>/</span>
				<span class="font-bold text-[#eef2ec]">{product?.name || 'Product'}</span>
			</div>

			<a
				href="/gifts#categories"
				class="glass-chip rounded-full px-4 py-1.5 text-xs font-bold text-[#eef2ec] no-underline"
			>
				&larr; Back to Memory Studio
			</a>
		</div>

		{#if !product}
			<div class="glass-panel space-y-3 rounded-[28px] p-12 text-center">
				<h1 class="text-2xl font-black uppercase tracking-tight text-[#eef2ec]">Product Not Found</h1>
				<p class="text-sm text-[#9aa696]">This memory item may have been removed or renamed.</p>
			</div>
		{:else}
			<!-- 1. Hero Section -->
			<section class="figma-hero-glass relative overflow-hidden mt-14 rounded-[32px] border border-white/10 p-6 sm:p-10">
				<div class="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
					<div class="relative z-10 space-y-5">
						<div class="space-y-2.5">
							<div class="flex flex-wrap items-center gap-2">
								<span class="text-xs font-extrabold uppercase tracking-[0.2em] text-[#b9d4ae]">
									{product.kicker || 'Treasure Of Memories'}
								</span>
								<span class="glass-badge rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#dcefd4]">
									&checkmark; {product.badge || 'India (₹)'}
								</span>
							</div>
							<h1 class="text-3xl font-black uppercase leading-[1.04] tracking-tight text-[#eef2ec] sm:text-5xl">
								{product.name}
							</h1>
						</div>

						<!-- Interactive Product Lab Panel -->
						<div class="glass-subcard space-y-4 rounded-2xl p-4 sm:p-5">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Product details">
									<button
										type="button"
										role="tab"
										aria-selected={activeTab === 'overview'}
										on:click={() => (activeTab = 'overview')}
										class="glass-tab rounded-full px-3 py-1 text-[11px] font-bold"
										class:glass-tab--active={activeTab === 'overview'}
									>
										Highlights
									</button>
									<button
										type="button"
										role="tab"
										aria-selected={activeTab === 'specs'}
										on:click={() => (activeTab = 'specs')}
										class="glass-tab rounded-full px-3 py-1 text-[11px] font-bold"
										class:glass-tab--active={activeTab === 'specs'}
									>
										QR &amp; Print Specs
									</button>
									<button
										type="button"
										role="tab"
										aria-selected={activeTab === 'compare'}
										on:click={() => (activeTab = 'compare')}
										class="glass-tab rounded-full px-3 py-1 text-[11px] font-bold"
										class:glass-tab--active={activeTab === 'compare'}
									>
										Region Lock
									</button>
									<button
										type="button"
										role="tab"
										aria-selected={activeTab === 'fit'}
										on:click={() => (activeTab = 'fit')}
										class="glass-tab rounded-full px-3 py-1 text-[11px] font-bold"
										class:glass-tab--active={activeTab === 'fit'}
									>
										Fit Check
									</button>
								</div>
								
							</div>

							{#if activeTab === 'overview'}
								<ul class="space-y-2 text-xs leading-relaxed text-[#dce4d9] sm:text-[13px]">
									{#each descriptionBullets as point}
										<li class="flex items-start gap-2.5">
											<span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b9d4ae]"></span>
											<span>{point}</span>
										</li>
									{/each}
								</ul>
							{:else if activeTab === 'specs'}
								<div class="grid gap-2.5 sm:grid-cols-2">
									{#each trustChecks as check}
										<div class="rounded-xl border border-[#e2ebde]/15 bg-black/20 px-3 py-2 text-xs">
											<span class="font-bold text-[#dcefd4]">&checkmark; {check.label}</span>
										</div>
									{/each}
									<div class="rounded-xl border border-[#e2ebde]/15 bg-black/20 px-3 py-2 text-xs">
										<p class="text-[10px] uppercase tracking-wider text-[#9aa696]">Fulfillment Desk</p>
										<p class="font-bold text-[#eef2ec]">WhatsApp {WHATSAPP_NUMBER}</p>
									</div>
								</div>
							{:else if activeTab === 'compare'}
								<div class="grid gap-3 sm:grid-cols-2">
									<div class="rounded-xl border border-[#9ec48c]/40 bg-black/25 p-3">
										<div class="flex items-center justify-between text-xs">
											<span class="font-bold text-[#eef2ec]">India (INR)</span>
											<span class="text-[10px] font-bold text-[#b9d4ae]">Active</span>
										</div>
										<p class="mt-1 text-lg font-black text-[#eef2ec]">{product.priceINR}</p>
									</div>
									<div class="rounded-xl border border-[#e2ebde]/15 bg-black/20 p-3 opacity-70">
										<div class="flex items-center justify-between text-xs">
											<span class="font-bold text-[#eef2ec]">US Store</span>
											<span class="text-[10px] font-semibold text-[#9aa696]">Locked</span>
										</div>
										<p class="mt-1 text-sm font-bold text-[#9aa696]">India-only studio</p>
									</div>
								</div>
							{:else}
								<div class="space-y-2.5">
									<div class="flex flex-wrap gap-1.5">
										{#each fitProfiles as profile}
											<button
												type="button"
												on:click={() => (selectedFit = profile.id)}
												class="glass-tab rounded-full px-3 py-1 text-[11px] font-semibold"
												class:glass-tab--active={selectedFit === profile.id}
											>
												{profile.label}
											</button>
										{/each}
									</div>
									<p class="text-xs leading-relaxed text-[#dce4d9]">
										{activeFitProfile.note}
									</p>
								</div>
							{/if}
						</div>

					

						<!-- Price & Quick Actions -->
						<div class="flex flex-wrap items-center justify-between gap-4">
							<div class="flex flex-wrap items-baseline gap-3">
								<span class="text-3xl font-black text-[#eef2ec]">{product.priceINR}</span>
								<span class="text-xs font-semibold text-[#9aa696]">India · Lifetime QR Access</span>
							</div>

							<div class="flex items-center gap-2">
								<button
									type="button"
									on:click={() => (isSaved = !isSaved)}
									class="glass-chip rounded-full px-3.5 py-1.5 text-[11px] font-bold text-[#eef2ec]"
									aria-pressed={isSaved}
								>
									{isSaved ? '♥ Saved' : '♡ Save'}
								</button>
								<button
									type="button"
									on:click={copyProductLink}
									class="glass-chip rounded-full px-3.5 py-1.5 text-[11px] font-bold text-[#eef2ec]"
								>
									{copiedLink ? '✓ Copied' : 'Share'}
								</button>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-3 pt-0.5">
							<a
								href={waHref}
								target="_blank"
								rel="noopener noreferrer"
								class="glass-cta-primary inline-flex items-center justify-center rounded-full px-8 py-3 text-xs font-extrabold text-[#141a11] no-underline transition"
							>
								Send Photo &amp; Video on WhatsApp &nearr;
							</a>

							
						</div>
					</div>

					<!-- Right: Product Stage with Vertical Glass Watermark -->
					<div class="relative flex flex-col items-center justify-center">
						<div
							aria-hidden="true"
							class="pointer-events-none absolute -right-2 top-1/2 hidden -translate-y-1/2 select-none flex-col items-end text-[clamp(4.5rem,9vw,8rem)] font-black uppercase leading-[0.82] tracking-tighter sm:flex"
							style="color: rgba(169, 214, 152, 0.11); writing-mode: vertical-rl;"
						>
							MEMORIES
						</div>

						<div class="glass-stage relative z-10 flex h-[320px] w-full max-w-[480px] items-center justify-center overflow-hidden rounded-[32px] p-5 sm:h-[400px]">
							{#if canShow(activeSlide.src)}
								{#key `${activeThumb}-${activeSlide.src}`}
									<img
										src={activeSlide.src}
										alt={product.alt || product.name}
										on:error={() => markBroken(activeSlide.src)}
										class="h-full w-full rounded-2xl object-cover drop-shadow-[0_24px_34px_rgba(0,0,0,0.5)] transition-all duration-300"
										style={`filter: ${activeSlide.preset.filter}; transform: ${activeSlide.preset.transform};`}
									/>
								{/key}
							{:else}
								<div class="space-y-2 text-center">
									<div class="glass-chip mx-auto flex h-24 w-24 items-center justify-center rounded-3xl text-3xl font-black text-[#dcefd4]">
										{(product.name || 'TM').slice(0, 2).toUpperCase()}
									</div>
									<p class="text-xs font-semibold text-[#9aa696]">Image unavailable</p>
								</div>
							{/if}
						</div>

						<div class="mt-5 flex items-center justify-center gap-3">
							{#each gallery as slide, i}
								<button
									type="button"
									on:click={() => {
										activeThumb = i;
									}}
									class="glass-thumb flex h-12 w-14 items-center justify-center overflow-hidden rounded-xl p-1 outline-none transition"
									class:glass-thumb--active={activeThumb === i}
									aria-pressed={activeThumb === i}
									aria-label={`View image ${i + 1}`}
								>
									{#if canShow(slide.src)}
										<img
											src={slide.src}
											alt=""
											on:error={() => markBroken(slide.src)}
											class="h-full w-full rounded-lg object-cover"
											style={`filter: ${slide.preset.filter};`}
										/>
									{:else}
										<span class="text-[10px] font-bold text-[#9aa696]">0{i + 1}</span>
									{/if}
								</button>
							{/each}
						</div>
					</div>
				</div>
			</section>

			<!-- Product Spec Strip -->
			<section id="details" class="grid gap-4 sm:grid-cols-3 mt-14">
				<div class="glass-panel space-y-1 rounded-2xl p-5">
					<p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#b9d4ae]">
						Format / Badge
					</p>
					<p class="text-sm font-bold text-[#eef2ec]">{product.badge || 'Custom Print'}</p>
				</div>
				<div class="glass-panel space-y-1 rounded-2xl p-5">
					<p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#b9d4ae]">
						Video Route
					</p>
					<p class="font-mono text-sm font-bold text-[#eef2ec]">/v/&lt;token&gt; QR Scan</p>
				</div>
				<div class="glass-panel space-y-1 rounded-2xl p-5">
					<p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#b9d4ae]">
						Dispatch &amp; Pricing
					</p>
					<p class="text-sm font-bold text-[#eef2ec]">Pan-India · {product.priceINR}</p>
				</div>
			</section>

			<!-- Related Memory Products Grid -->
			{#if related.length > 0}
				<section class="space-y-6 mt-14">
					<div class="flex items-center justify-between gap-3">
						<h2 class="text-2xl font-black tracking-tight text-[#eef2ec]">
							More in Memory Studio
						</h2>
						<a
							href="/gifts"
							class="glass-chip rounded-full px-4 py-1.5 text-xs font-bold text-[#eef2ec] no-underline"
						>
							Explore More &rarr;
						</a>
					</div>

					<div class="grid grid-cols-2 gap-6 sm:grid-cols-2 lg:grid-cols-4">
						{#each related.slice(0, 4) as item (item.id)}
							<a
								href={memoryHref(item.slug)}
								class="glass-subcard group flex flex-col rounded-2xl p-3.5 no-underline transition hover:border-[#cce0be]/40"
							>
								<div class="aspect-[16/10] w-full overflow-hidden rounded-xl bg-black/35">
									{#if canShow(item.image_url)}
										<img
											src={item.image_url}
											alt={item.alt || item.name}
											loading="lazy"
											on:error={() => markBroken(item.image_url)}
											class="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
										/>
									{/if}
								</div>
								<p class="mt-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#9aa696]">
									{item.kicker}
								</p>
								<h3 class="mt-1 text-sm font-bold text-[#eef2ec]">{item.name}</h3>
								<span class="mt-2 text-xs font-black text-[#b9d4ae]">{item.priceINR}</span>
							</a>
						{/each}
					</div>
				</section>
			{/if}

			

			<!-- Feature Promo Banner -->
			<section class="glass-panel grid mt-14 items-center gap-6 rounded-[28px] p-8 sm:p-12 md:grid-cols-[1.1fr_0.9fr]">
				<div class="space-y-4">
					<h2 class="text-3xl font-black uppercase tracking-tight text-[#eef2ec] sm:text-4xl">
						Cart IQ
					</h2>
					<ul class="max-w-md space-y-1.5 text-sm text-[#9aa696]">
						{#each descriptionBullets as point}
							<li class="flex items-start gap-2">
								<span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b9d4ae]"></span>
								<span>{point}</span>
							</li>
						{/each}
					</ul>
					<div class="flex flex-wrap gap-3 pt-1">
						<a
							href={waHref}
							target="_blank"
							rel="noopener noreferrer"
							class="glass-cta-primary rounded-full px-7 py-2.5 text-xs font-extrabold text-[#141a11] no-underline transition"
						>
							Start on WhatsApp
						</a>
						<a
							href="/memories#categories"
							class="glass-chip rounded-full px-6 py-2.5 text-xs font-bold text-[#eef2ec] no-underline"
						>
							More &rarr;
						</a>
					</div>
				</div>

				<div class="flex items-center justify-center gap-4">
					{#if canShow(product.image_url)}
						<img
							src={product.image_url}
							alt={product.name}
							on:error={() => markBroken(product.image_url)}
							class="glass-stage h-28 w-28 rounded-2xl object-cover"
						/>
					{/if}
					<div class="glass-chip rounded-2xl px-6 py-4 text-center">
						<p class="text-[11px] font-bold uppercase tracking-wider text-[#9aa696]">
							India (₹) Price
						</p>
						<p class="mt-1 text-3xl font-black text-[#eef2ec]">{product.priceINR}</p>
						<p class="mt-1 font-mono text-[11px] text-[#9aa696]">/v/&lt;token&gt;</p>
					</div>
				</div>
			</section>
		{/if}
	</div>
</section>

<style>
	.glass-panel {
		background: rgba(255, 255, 255, 0.035);
		border: 1px solid rgba(226, 235, 222, 0.14);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
	}

	.glass-badge {
		background: rgba(169, 214, 152, 0.14);
		border: 1px solid rgba(204, 240, 190, 0.35);
	}

	.glass-subcard {
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(226, 235, 222, 0.16);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
	}

	.glass-tab {
		cursor: pointer;
		color: #b7c5b3;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(226, 235, 222, 0.14);
		transition: all 150ms ease;
	}

	.glass-tab:hover {
		color: #eef2ec;
		border-color: rgba(226, 235, 222, 0.32);
	}

	.glass-tab--active {
		color: #eef8ea;
		background: rgba(169, 214, 152, 0.22);
		border-color: rgba(204, 240, 190, 0.58);
	}

	.glass-chip {
		cursor: pointer;
		background: linear-gradient(
			180deg,
			rgba(255, 255, 255, 0.11) 0%,
			rgba(255, 255, 255, 0.025) 100%
		);
		border: 1px solid rgba(226, 235, 222, 0.2);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.22),
			0 8px 20px rgba(0, 0, 0, 0.28);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
	}

	.glass-chip:hover {
		border-color: rgba(226, 235, 222, 0.36);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.32),
			0 10px 24px rgba(0, 0, 0, 0.36);
	}

	.glass-cta-primary {
		background: linear-gradient(180deg, #eef6ea 0%, #cfe0c6 100%);
		border: 1px solid rgba(235, 250, 228, 0.72);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.85),
			0 12px 26px rgba(0, 0, 0, 0.38);
	}

	.glass-cta-primary:hover {
		background: linear-gradient(180deg, #f6faf4 0%, #dcebd4 100%);
	}

	.glass-stage {
		background: rgba(255, 255, 255, 0.035);
		border: 1px solid rgba(226, 235, 222, 0.16);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.14),
			0 20px 44px rgba(0, 0, 0, 0.38);
		backdrop-filter: blur(18px);
		-webkit-backdrop-filter: blur(18px);
	}

	.glass-thumb {
		cursor: pointer;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(226, 235, 222, 0.16);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
	}

	.glass-thumb--active {
		background: linear-gradient(
			180deg,
			rgba(169, 214, 152, 0.28) 0%,
			rgba(110, 154, 96, 0.14) 100%
		);
		border-color: rgba(204, 240, 190, 0.65);
		box-shadow:
			inset 0 1px 0 rgba(235, 250, 228, 0.45),
			0 0 0 1px rgba(155, 184, 141, 0.2);
	}

	.figma-hero-glass {
		background:
			radial-gradient(circle at 80% 20%, rgba(169, 214, 152, 0.08), transparent 55%),
			rgba(255, 255, 255, 0.03);
	}
</style>