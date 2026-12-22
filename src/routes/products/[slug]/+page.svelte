<script>
	import { region, setRegion, REGION_CONFIG } from '$lib/region.js';
	import GlassProductCard from '$lib/components/GlassProductCard.svelte';

	let { data } = $props();

	let activeThumb = $state(0);
	let activeTab = $state('overview'); // 'overview' | 'benefits' | 'specs' | 'compare' | 'fit'
	let selectedFit = $state('daily');
	let brokenImages = $state(new Set());
	let savedIds = $state(new Set());
	let copiedLink = $state(false);

	let activeRegion = $derived($region === 'US' ? 'US' : 'IN');
	let altRegion = $derived(activeRegion === 'IN' ? 'US' : 'IN');
	let currencySymbol = $derived(
		REGION_CONFIG[activeRegion]?.currency ?? (activeRegion === 'IN' ? '₹' : '$')
	);
	let storeLabel = $derived(
		REGION_CONFIG[activeRegion]?.storeLabel ??
			(activeRegion === 'IN' ? 'Amazon.in' : 'Amazon.com')
	);

	let product = $derived(data?.product ?? null);
	let inOffer = $derived(product?.offers?.IN ?? null);
	let usOffer = $derived(product?.offers?.US ?? null);
	let offer = $derived(product?.offers?.[activeRegion] ?? null);
	let altOffer = $derived(product?.offers?.[altRegion] ?? null);

	function hasValidOffer(itemOffer) {
		if (!itemOffer || typeof itemOffer !== 'object') return false;
		const hasPrice =
			itemOffer.price != null &&
			itemOffer.price !== '' &&
			Number.isFinite(Number(itemOffer.price));
		const hasUrl = Boolean(String(itemOffer.amazon_url ?? '').trim());
		return hasPrice || hasUrl;
	}

	function productMatchesRegion(item, regionCode) {
		if (!item) return false;
		const code = regionCode === 'US' ? 'US' : 'IN';
		const oppCode = code === 'IN' ? 'US' : 'IN';

		const avail = String(
			item.availability ?? item.region_availability ?? item.region ?? ''
		)
			.trim()
			.toUpperCase();

		if (avail === `${oppCode}_ONLY` || avail === oppCode) return false;
		if (avail === `${code}_ONLY` || avail === code) return true;

		const activeHasOffer = hasValidOffer(item.offers?.[code]);
		const oppHasOffer = hasValidOffer(item.offers?.[oppCode]);

		if (activeHasOffer) return true;
		if (oppHasOffer) return false;

		return true;
	}

	let related = $derived(
		(Array.isArray(data?.related) ? data.related : []).filter((item) =>
			productMatchesRegion(item, activeRegion)
		)
	);

	let isSaved = $derived(product?.id != null ? savedIds.has(product.id) : false);

	const fitProfiles = [
		{
			id: 'daily',
			label: 'Daily Routine',
			note: 'Balanced for repeat morning/evening use without overload.'
		},
		{
			id: 'sensitive',
			label: 'Sensitive / Barrier',
			note: 'Prioritizes low-irritation specs & verified seller authenticity.'
		},
		{
			id: 'value',
			label: 'Value Hunt',
			note: 'Compare live INR/USD offers & ASIN availability before checkout.'
		}
	];

	const thumbPresets = [
		{ filter: 'none', transform: 'scale(1)' },
		{ filter: 'contrast(1.08) saturate(1.12)', transform: 'scale(1.06) rotate(-2deg)' },
		{ filter: 'brightness(0.94) contrast(1.12)', transform: 'scale(1.04) rotate(2deg)' },
		{ filter: 'saturate(0.85) contrast(1.05)', transform: 'scale(1.08)' }
	];

	function markBroken(src) {
		if (!src) return;
		const next = new Set(brokenImages);
		next.add(src);
		brokenImages = next;
	}

	function canShow(src) {
		return Boolean(src) && !brokenImages.has(src);
	}

	function toggleSave(id) {
		if (id == null) return;
		const next = new Set(savedIds);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		savedIds = next;
	}

	async function copyProductLink() {
		if (typeof window === 'undefined' || !navigator?.clipboard) return;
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

	function norm(val) {
		return val == null ? '' : String(val).trim().toLowerCase();
	}

	function coerceStringArray(raw) {
		if (Array.isArray(raw)) return raw;
		if (typeof raw !== 'string') return [];
		const trimmed = raw.trim();
		if (!trimmed) return [];

		if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
			try {
				const parsed = JSON.parse(trimmed);
				if (Array.isArray(parsed)) return parsed;
			} catch {
				// fall through
			}
		}

		if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
			const inner = trimmed.slice(1, -1);
			const matches = [...inner.matchAll(/"((?:\\.|[^"])*)"|([^,]+)/g)];
			return matches.map((m) =>
				m[1] != null ? m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : m[2]
			);
		}

		return trimmed.split(/\r?\n+/);
	}

	function parseBenefits(rawBenefits) {
		return coerceStringArray(rawBenefits)
			.map((s) =>
				String(s ?? '')
					.replace(/^[-•*]\s*/, '')
					.trim()
			)
			.filter(Boolean);
	}

	function parseDescriptionBullets(rawDescription) {
		const text = String(rawDescription ?? '').trim();
		if (!text) return [];

		return text
			.replace(/\r\n/g, '\n')
			.replace(/\s+[•▪▸]\s+/g, '\n')
			.split(/\n+/)
			.map((line) => line.replace(/^[-•*]\s*/, '').trim())
			.filter(Boolean);
	}

	function parseHighlights(rawSummary, explicitHighlights) {
		if (Array.isArray(explicitHighlights) && explicitHighlights.length > 0) {
			return explicitHighlights
				.map((item) => String(item ?? '').trim())
				.filter(Boolean)
				.slice(0, 5);
		}

		const text = String(rawSummary ?? '').trim();
		if (!text) {
			return [
				'Vetted for everyday safety, clean specs, and seller reliability',
				'Live multi-region pricing synced across India and US storefronts',
				'Direct affiliate checkout with zero paid ranking fluff'
			];
		}

		const normalized = text
			.replace(/\r\n/g, '\n')
			.replace(/\s+[•▪▸]\s+/g, '\n')
			.replace(/\s+-\s+(?=[A-Z]{2,})/g, '\n');

		const chunks = normalized
			.split(/\n+/)
			.flatMap((part) => {
				const trimmed = part.trim();
				if (!trimmed) return [];
				const sentences = trimmed.match(/[^.!?]+[.!?]?/g) ?? [trimmed];
				if (sentences.length <= 2) return [trimmed];
				const grouped = [];
				for (let i = 0; i < sentences.length; i += 2) {
					grouped.push(sentences.slice(i, i + 2).join(' ').trim());
				}
				return grouped;
			})
			.map((line) => line.replace(/^[-•*]\s*/, '').trim())
			.filter(Boolean);

		const deduped = [];
		const seen = new Set();
		for (const chunk of chunks) {
			const key = chunk
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, ' ')
				.slice(0, 48);
			if (!seen.has(key)) {
				seen.add(key);
				deduped.push(chunk);
			}
			if (deduped.length >= 4) break;
		}

		return deduped;
	}

	let productSummary = $derived.by(() => String(product?.summary ?? '').trim());
	let productDescription = $derived.by(() => String(product?.description ?? '').trim());
	let productBenefits = $derived.by(() => parseBenefits(product?.benefits));
	let productDescriptionBullets = $derived.by(() => parseDescriptionBullets(productDescription));

	let descriptionBullets = $derived.by(() =>
		parseHighlights(productSummary || productDescription, product?.highlights)
	);

	let activeFitProfile = $derived(
		fitProfiles.find((f) => f.id === selectedFit) ?? fitProfiles[0]
	);

	let trustChecks = $derived.by(() => {
		const hasIn = inOffer?.price != null;
		const hasUs = usOffer?.price != null;
		const hasActives = Array.isArray(product?.actives) && product.actives.length > 0;
		return [
			{ label: 'Multi-region price check', ok: hasIn || hasUs },
			{
				label: 'Specs & actives documented',
				ok: hasActives || Boolean(productSummary || productDescription)
			},
			{ label: 'Direct storefront link', ok: Boolean(offer?.amazon_url) }
		];
	});

	let seoTitle = $derived.by(() => {
		if (!product) return 'Product Not Found — The Order Loft';
		return (
			product?.meta_title?.trim() ||
			[product.title, product.brand].filter(Boolean).join(' — ') + ' — The Order Loft'
		);
	});

	let seoDescription = $derived.by(() => {
		if (!product) return '';
		return (
			product?.meta_description?.trim() ||
			productSummary ||
			productDescription ||
			''
		).slice(0, 160);
	});

	let canonicalUrl = $derived.by(() => {
		const slug = product?.slug;
		if (!slug) return '';
		const origin = data?.origin || 'https://theorderloft.com';
		return `${origin.replace(/\/+$/, '')}/products/${slug}`;
	});

	let primaryImage = $derived.by(() => {
		if (!product) return '';
		if (Array.isArray(product.images) && product.images.length > 0) {
			return String(product.images[0] ?? '').trim();
		}
		return String(product.image_url ?? '').trim();
	});

	let productJsonLd = $derived.by(() => {
		if (!product) return null;

		const images =
			Array.isArray(product.images) && product.images.length > 0
				? product.images.map((u) => String(u ?? '').trim()).filter(Boolean)
				: primaryImage
					? [primaryImage]
					: [];

		const schema = {
			'@context': 'https://schema.org',
			'@type': 'Product',
			name: product.title,
			...(seoDescription ? { description: seoDescription } : {}),
			...(product.id != null ? { sku: String(product.id) } : {}),
			...(canonicalUrl ? { url: canonicalUrl } : {}),
			...(images.length > 0 ? { image: images } : {}),
			...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {})
		};

		if (offer && offer.price != null && offer.price !== '') {
			const isInStock =
				product.availability === 'BOTH' ||
				(activeRegion === 'IN' && product.availability === 'IN_ONLY') ||
				(activeRegion === 'US' && product.availability === 'US_ONLY') ||
				!product.availability;

			schema.offers = {
				'@type': 'Offer',
				price: String(offer.price),
				priceCurrency: offer.currency || (activeRegion === 'US' ? 'USD' : 'INR'),
				availability: isInStock
					? 'https://schema.org/InStock'
					: 'https://schema.org/OutOfStock',
				...(offer.amazon_url ? { url: offer.amazon_url } : {})
			};
		}

		return schema;
	});

	let jsonLdScript = $derived(
		productJsonLd ? JSON.stringify(productJsonLd).replace(/</g, '\\u003c') : ''
	);

	function detectAudience(item) {
		const text = [
			item?.parent_category_name,
			item?.parent_category_slug,
			item?.category_name,
			item?.category_slug,
			item?.subcategory_name,
			item?.slug,
			item?.title
		]
			.map(norm)
			.join(' ');

		const hasWomen = /\b(women|woman|ladies|female|girls)\b/.test(text);
		const hasMen = /\b(men|man|mens|male|boys)\b/.test(text);

		if (hasWomen && !hasMen) return 'women';
		if (hasMen && !hasWomen) return 'men';
		return 'unisex';
	}

	function getCategoryTokens(item) {
		return new Set(
			[
				item?.category_id,
				item?.category_slug,
				item?.category_name,
				item?.subcategory_id,
				item?.subcategory_slug,
				item?.subcategory_name
			]
				.map(norm)
				.filter(Boolean)
		);
	}

	function isSameCategory(item, current) {
		if (!item || !current) return false;
		if (item.id != null && current.id != null && String(item.id) === String(current.id)) {
			return false;
		}
		if (current.slug && item.slug && norm(item.slug) === norm(current.slug)) {
			return false;
		}

		const currentTokens = getCategoryTokens(current);
		const itemTokens = getCategoryTokens(item);
		for (const token of currentTokens) {
			if (itemTokens.has(token)) return true;
		}
		return false;
	}

	$effect(() => {
		if (product?.id) {
			activeThumb = 0;
			activeTab = 'overview';
			copiedLink = false;
		}
	});

	let gallery = $derived.by(() => {
		if (!product) return [];

		const rawList =
			Array.isArray(product.images) && product.images.length > 0
				? product.images
				: [product.image_url];

		const uniqueUrls = Array.from(
			new Set(
				rawList
					.map((src) => String(src ?? '').trim())
					.filter((src) => Boolean(src) && !brokenImages.has(src))
			)
		);

		return uniqueUrls.map((src, i) => ({
			src,
			preset: thumbPresets[i % thumbPresets.length]
		}));
	});

	let activeSlide = $derived(
		gallery[activeThumb] ?? {
			src: product?.image_url ?? null,
			preset: thumbPresets[0]
		}
	);

	let popularProducts = $derived.by(() => {
		if (!product || related.length === 0) return [];

		const currentAudience = detectAudience(product);
		const sameCat = related.filter((item) => isSameCategory(item, product));

		if (currentAudience === 'unisex') {
			return sameCat.slice(0, 4);
		}

		const sameCatAndAudience = sameCat.filter(
			(item) => detectAudience(item) === currentAudience
		);
		return (sameCatAndAudience.length > 0 ? sameCatAndAudience : sameCat).slice(0, 4);
	});

	let bentoProducts = $derived.by(() => {
		if (!product || related.length === 0) return [];
		const sameCat = related.filter((item) => isSameCategory(item, product));
		return (sameCat.length >= 3 ? sameCat : related).slice(0, 4);
	});

	let newArrivals = $derived(related);
</script>

<svelte:head>
	<title>{seoTitle}</title>
	{#if seoDescription}
		<meta name="description" content={seoDescription} />
	{/if}
	{#if canonicalUrl}
		<link rel="canonical" href={canonicalUrl} />
	{/if}
	<meta property="og:type" content="product" />
	<meta property="og:title" content={seoTitle} />
	{#if seoDescription}
		<meta property="og:description" content={seoDescription} />
	{/if}
	{#if canonicalUrl}
		<meta property="og:url" content={canonicalUrl} />
	{/if}
	{#if primaryImage}
		<meta property="og:image" content={primaryImage} />
	{/if}
	{#if jsonLdScript}
		{@html `<script type="application/ld+json">${jsonLdScript}</script>`}
	{/if}
</svelte:head>

<section class="min-h-screen w-full overflow-x-clip text-[#eef2ec]">
	<div class="mx-auto w-[min(1240px,calc(100%-2rem))] min-w-0 space-y-12 py-6 sm:space-y-16 sm:py-12">
		<!-- Top Breadcrumb -->
		<div class="flex min-w-0 flex-wrap items-center justify-between gap-3 text-xs font-semibold text-[#9aa696]">
			<div class="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
				<a href="/" class="shrink-0 no-underline transition hover:text-[#eef2ec]">Home</a>
				<span class="shrink-0">/</span>
				{#if product?.parent_category_name}
					<span class="truncate">{product.parent_category_name}</span>
					<span class="shrink-0">/</span>
				{/if}
				{#if product?.category_name}
					<span class="truncate">{product.category_name}</span>
					<span class="shrink-0">/</span>
				{/if}
				<span class="min-w-0 break-words font-bold text-[#eef2ec]">{product?.title || 'Product'}</span>
			</div>

			<a
				href="/#catalog"
				class="glass-chip shrink-0 rounded-full px-4 py-1.5 text-xs font-bold text-[#eef2ec] no-underline"
			>
				← Back to Catalog
			</a>
		</div>

		{#if !product}
			<div class="glass-panel space-y-3 rounded-[28px] p-12 text-center">
				<h1 class="text-2xl font-black uppercase tracking-tight text-[#eef2ec]">Product Not Found</h1>
				<p class="text-sm text-[#9aa696]">This item may have been removed or renamed.</p>
			</div>
		{:else}
			<!-- 1. Hero Section -->
			<section class="figma-hero-glass relative min-w-0 overflow-x-clip rounded-[28px] p-5 sm:p-10">
				<div class="grid min-w-0 items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
					<div class="relative z-10 min-w-0 space-y-5">
						<div class="min-w-0 space-y-2.5">
							<div class="flex flex-wrap items-center gap-2">
								<span class="text-xs font-extrabold uppercase tracking-[0.2em] text-[#b9d4ae]">
									{product.brand || 'The Order Loft Select'}
									{#if product.category_name} · {product.category_name}{/if}
								</span>
								<span class="glass-badge rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#dcefd4]">
									✓ Verified Pick
								</span>
							</div>
							<h1 class="break-words text-2xl font-black uppercase leading-[1.06] tracking-tight text-[#eef2ec] sm:text-4xl">
								{product.title}
							</h1>
						</div>

						<!-- Interactive Product Lab Panel -->
						<div class="glass-subcard min-w-0 space-y-4 rounded-2xl p-4 sm:p-5">
							<div class="flex min-w-0 flex-wrap items-center justify-between gap-2">
								<div class="flex min-w-0 flex-wrap gap-1.5" role="tablist" aria-label="Product details">
									<button
										type="button"
										role="tab"
										aria-selected={activeTab === 'overview'}
										onclick={() => (activeTab = 'overview')}
										class="glass-tab rounded-full px-3 py-1 text-[11px] font-bold"
										class:glass-tab--active={activeTab === 'overview'}
									>
										Highlights
									</button>

									<button
										type="button"
										role="tab"
										aria-selected={activeTab === 'specs'}
										onclick={() => (activeTab = 'specs')}
										class="glass-tab rounded-full px-3 py-1 text-[11px] font-bold"
										class:glass-tab--active={activeTab === 'specs'}
									>
										Safety &amp; Specs
									</button>
									<button
										type="button"
										role="tab"
										aria-selected={activeTab === 'compare'}
										onclick={() => (activeTab = 'compare')}
										class="glass-tab rounded-full px-3 py-1 text-[11px] font-bold"
										class:glass-tab--active={activeTab === 'compare'}
									>
										IN vs US
									</button>
									<!-- <button
										type="button"
										role="tab"
										aria-selected={activeTab === 'fit'}
										onclick={() => (activeTab = 'fit')}
										class="glass-tab rounded-full px-3 py-1 text-[11px] font-bold"
										class:glass-tab--active={activeTab === 'fit'}
									>
										Fit Check
									</button> -->
								</div>
								<span class="text-[10px] font-semibold uppercase tracking-wider text-[#9aa696]">
									{storeLabel}
								</span>
							</div>

							{#if activeTab === 'overview'}
								<ul class="space-y-2 text-xs leading-relaxed text-[#dce4d9] sm:text-[13px]">
									{#each descriptionBullets as point}
										<li class="flex min-w-0 items-start gap-2.5">
											<span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b9d4ae]"></span>
											<span class="min-w-0 break-words">{point}</span>
										</li>
									{/each}
								</ul>
							{:else if activeTab === 'benefits'}
								<ul class="space-y-2 text-xs leading-relaxed text-[#dce4d9] sm:text-[13px]">
									{#each productBenefits as benefit}
										<li class="flex min-w-0 items-start gap-2.5">
											<span class="mt-0.5 shrink-0 font-black text-[#b9d4ae]">✓</span>
											<span class="min-w-0 break-words">{benefit}</span>
										</li>
									{/each}
								</ul>
							{:else if activeTab === 'specs'}
								<div class="grid min-w-0 gap-2.5 sm:grid-cols-2">
									{#each trustChecks as check}
										<div class="min-w-0 rounded-xl border border-[#e2ebde]/15 bg-black/20 px-3 py-2 text-xs">
											<span class="break-words font-bold text-[#dcefd4]">{check.ok ? '✓' : '•'} {check.label}</span>
										</div>
									{/each}
									<div class="min-w-0 rounded-xl border border-[#e2ebde]/15 bg-black/20 px-3 py-2 text-xs">
										<p class="text-[10px] uppercase tracking-wider text-[#9aa696]">Actives / Materials</p>
										<p class="break-words font-bold text-[#eef2ec]">{(product.actives || []).join(', ') || 'Standard'}</p>
									</div>
								</div>
							{:else if activeTab === 'compare'}
								<div class="grid min-w-0 gap-3 sm:grid-cols-2">
									<div class="min-w-0 rounded-xl border border-[#e2ebde]/15 bg-black/20 p-3">
										<div class="flex items-center justify-between gap-2 text-xs">
											<span class="font-bold text-[#eef2ec]">🇮🇳 India (Amazon.in)</span>
											<button
												type="button"
												onclick={() => setRegion('IN')}
												class="shrink-0 text-[10px] font-bold text-[#b9d4ae] underline"
											>
												{activeRegion === 'IN' ? 'Active' : 'Switch'}
											</button>
										</div>
										<p class="mt-1 text-lg font-black text-[#eef2ec]">
											{inOffer?.price != null ? `₹${Number(inOffer.price).toLocaleString()}` : 'Not listed'}
										</p>
									</div>
									<div class="min-w-0 rounded-xl border border-[#e2ebde]/15 bg-black/20 p-3">
										<div class="flex items-center justify-between gap-2 text-xs">
											<span class="font-bold text-[#eef2ec]">🇺🇸 US (Amazon.com)</span>
											<button
												type="button"
												onclick={() => setRegion('US')}
												class="shrink-0 text-[10px] font-bold text-[#b9d4ae] underline"
											>
												{activeRegion === 'US' ? 'Active' : 'Switch'}
											</button>
										</div>
										<p class="mt-1 text-lg font-black text-[#eef2ec]">
											{usOffer?.price != null ? `$${Number(usOffer.price).toLocaleString()}` : 'Not listed'}
										</p>
									</div>
								</div>
							{:else}
								<div class="min-w-0 space-y-2.5">
									<div class="flex flex-wrap gap-1.5">
										{#each fitProfiles as profile}
											<button
												type="button"
												onclick={() => (selectedFit = profile.id)}
												class="glass-tab rounded-full px-3 py-1 text-[11px] font-semibold"
												class:glass-tab--active={selectedFit === profile.id}
											>
												{profile.label}
											</button>
										{/each}
									</div>
									<p class="break-words text-xs leading-relaxed text-[#dce4d9]">
										{activeFitProfile.note}
									</p>
								</div>
							{/if}
						</div>

						<!-- Price & Quick Actions -->
						<div class="flex min-w-0 flex-wrap items-center justify-between gap-4">
							<div class="flex flex-wrap items-baseline gap-3">
								<span class="text-2xl font-black text-[#eef2ec] sm:text-3xl">
									{#if offer?.price != null}
										{currencySymbol}{Number(offer.price).toLocaleString()}
									{:else}
										Out of Stock ({activeRegion})
									{/if}
								</span>
							</div>

							<div class="flex items-center gap-2">
								<button
									type="button"
									onclick={() => toggleSave(product.id)}
									class="glass-chip rounded-full px-3.5 py-1.5 text-[11px] font-bold text-[#eef2ec]"
									aria-pressed={isSaved}
								>
									{isSaved ? '♥ Saved' : '♡ Save'}
								</button>
								<button
									type="button"
									onclick={copyProductLink}
									class="glass-chip rounded-full px-3.5 py-1.5 text-[11px] font-bold text-[#eef2ec]"
								>
									{copiedLink ? '✓ Copied' : 'Share'}
								</button>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-3 pt-0.5">
							{#if offer?.amazon_url}
								<a
									href={offer.amazon_url}
									target="_blank"
									rel="noopener noreferrer sponsored"
									class="glass-cta-primary inline-flex items-center justify-center rounded-full px-8 py-3 text-xs font-extrabold text-[#141a11] no-underline transition"
								>
									Shop on {storeLabel} ↗
								</a>
							{:else}
								<button
									type="button"
									disabled
									class="glass-chip inline-flex cursor-not-allowed items-center justify-center rounded-full px-8 py-3 text-xs font-extrabold opacity-45"
								>
									Unavailable ({activeRegion})
								</button>
							{/if}

							<a
								href="#details"
								class="glass-chip inline-flex items-center gap-1.5 rounded-full px-7 py-3 text-xs font-bold text-[#eef2ec] no-underline"
							>
								Specs &amp; Fit →
							</a>
						</div>
					</div>

					<!-- Right: Product Stage with Vertical Glass Watermark -->
					<div class="relative flex min-w-0 flex-col items-center justify-center">
						<div
							aria-hidden="true"
							class="pointer-events-none absolute -right-2 top-1/2 hidden -translate-y-1/2 select-none flex-col items-end text-[clamp(4.5rem,9vw,8rem)] font-black uppercase leading-[0.82] tracking-tighter sm:flex"
							style="color: rgba(169, 214, 152, 0.11); writing-mode: vertical-rl;"
						>
							{product.brand || 'Theorderloft'}
						</div>

						<div class="glass-stage relative z-10 flex h-[300px] w-full max-w-[480px] items-center justify-center overflow-hidden rounded-[32px] p-4 sm:h-[400px] sm:p-6">
							{#if canShow(activeSlide.src)}
								{#key `${activeThumb}-${activeSlide.src}`}
									<img
										src={activeSlide.src}
										alt={`${product.title} view ${activeThumb + 1}`}
										onerror={() => markBroken(activeSlide.src)}
										class="h-full w-full rounded-2xl object-cover drop-shadow-[0_24px_34px_rgba(0,0,0,0.5)] transition-all duration-300"
										style={`filter: ${activeSlide.preset.filter}; transform: ${activeSlide.preset.transform};`}
									/>
								{/key}
							{:else}
								<div class="space-y-2 text-center">
									<div class="glass-chip mx-auto flex h-24 w-24 items-center justify-center rounded-3xl text-3xl font-black text-[#dcefd4]">
										{(product.brand || product.title || 'C').slice(0, 2).toUpperCase()}
									</div>
									<p class="text-xs font-semibold text-[#9aa696]">Image unavailable</p>
								</div>
							{/if}
						</div>
						{#if gallery.length > 1}
							<div class="mt-4 flex max-w-full flex-wrap items-center justify-center gap-2.5 sm:mt-5 sm:gap-3">
								{#each gallery as slide, i}
									<button
										type="button"
										onclick={() => {
											activeThumb = i;
										}}
										class="glass-thumb flex h-12 w-14 items-center justify-center overflow-hidden rounded-xl p-1 outline-none transition"
										class:glass-thumb--active={activeThumb === i}
										aria-pressed={activeThumb === i}
										aria-label={`View image ${i + 1}`}
									>
										<img
											src={slide.src}
											alt=""
											onerror={() => markBroken(slide.src)}
											class="h-full w-full rounded-lg object-cover"
											style={`filter: ${slide.preset.filter};`}
										/>
									</button>
								{/each}
							</div>
						{/if}
					</div>
				</div>
			</section>

			<!-- Summary, Description & Benefits -->
			{#if productSummary || productDescription || productBenefits.length > 0}
				<section class="grid min-w-0 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
					<div class="min-w-0 space-y-6">
						{#if productSummary}
							<div class="glass-panel min-w-0 space-y-2 rounded-[28px] p-6 sm:p-8">
								<p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#b9d4ae]">
									Summary
								</p>
								<p class="break-words text-sm font-medium leading-relaxed text-[#eef2ec]">
									{productSummary}
								</p>
							</div>
						{/if}

						{#if productDescription}
							<div class="glass-panel min-w-0 space-y-3 rounded-[28px] p-6 sm:p-8">
								<p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#b9d4ae]">
									Description
								</p>
								{#if productDescriptionBullets.length > 1}
									<ul class="space-y-2.5 text-sm leading-relaxed text-[#dce4d9]">
										{#each productDescriptionBullets as item}
											{@const colonIdx = item.indexOf(':')}
											<li class="flex min-w-0 items-start gap-2.5">
												<span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b9d4ae]"></span>
												<span class="min-w-0 break-words">
													{#if colonIdx > 0 && colonIdx < 48}
														<strong class="font-bold text-[#b9d4ae]">{item.slice(0, colonIdx + 1)}</strong>
														<span>{item.slice(colonIdx + 1)}</span>
													{:else}
														{item}
													{/if}
												</span>
											</li>
										{/each}
									</ul>
								{:else}
									<p class="break-words text-sm leading-relaxed text-[#dce4d9]">
										{productDescription}
									</p>
								{/if}
							</div>
						{/if}
					</div>

					{#if productBenefits.length > 0}
						<div class="glass-panel min-w-0 space-y-3 rounded-[28px] p-6 sm:p-8">
							<p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#b9d4ae]">
								Benefits
							</p>
							<ul class="space-y-2.5 text-sm leading-relaxed text-[#dce4d9]">
								{#each productBenefits as benefit}
									{@const colonIdx = benefit.indexOf(':')}
									<li class="flex min-w-0 items-start gap-2.5">
										<span class="mt-0.5 shrink-0 font-black text-[#b9d4ae]">✓</span>
										<span class="min-w-0 break-words">
											{#if colonIdx > 0 && colonIdx < 40}
												<strong class="font-bold text-[#eef2ec]">{benefit.slice(0, colonIdx + 1)}</strong>
												<span>{benefit.slice(colonIdx + 1)}</span>
											{:else}
												{benefit}
											{/if}
										</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</section>
			{/if}

			<!-- Product Spec Strip -->
			<section id="details" class="grid min-w-0 gap-4 sm:grid-cols-3">
				<div class="glass-panel min-w-0 space-y-1 rounded-2xl p-5">
					<p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#b9d4ae]">
						Types / Fit
					</p>
					<p class="break-words capitalize text-sm font-bold text-[#eef2ec]">
						{(product.skin_types || []).join(', ') || 'Universal'}
					</p>
				</div>
				<div class="glass-panel min-w-0 space-y-1 rounded-2xl p-5">
					<p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#b9d4ae]">
						Concerns
					</p>
					<p class="break-words capitalize text-sm font-bold text-[#eef2ec]">
						{(product.concerns || []).join(', ') || 'Everyday Essentials'}
					</p>
				</div>
				<div class="glass-panel min-w-0 space-y-1 rounded-2xl p-5">
					<p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#b9d4ae]">
						Actives / Materials
					</p>
					<p class="break-words capitalize text-sm font-bold text-[#eef2ec]">
						{(product.actives || []).join(', ') || 'Standard'}
					</p>
				</div>
			</section>

			<!-- 2. Our Popular Products (Strict same-category only) -->
			{#if popularProducts.length > 0}
				<section class="min-w-0 space-y-6">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<h2 class="text-xl font-black tracking-tight text-[#eef2ec] sm:text-2xl">
							More {product.category_name || 'Popular'} Products
						</h2>
						<a
							href="/#catalog"
							class="glass-chip rounded-full px-4 py-1.5 text-xs font-bold text-[#eef2ec] no-underline"
						>
							Explore More →
						</a>
					</div>

					<div class="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
						{#each popularProducts as item (item.id)}
							<div class="min-w-0">
								<GlassProductCard
									product={item}
									saved={savedIds.has(item.id)}
									onToggleSave={toggleSave}
								/>
							</div>
						{/each}
					</div>
				</section>
			{/if}

			<!-- 3. Best Collection Bento Grid -->
			{#if bentoProducts.length >= 3}
				<section class="min-w-0 space-y-6">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<h2 class="text-xl font-black tracking-tight text-[#eef2ec] sm:text-2xl">
							Best {product.category_name || ''} Collection
						</h2>
						<a
							href="/#catalog"
							class="glass-chip rounded-full px-4 py-1.5 text-xs font-bold text-[#eef2ec] no-underline"
						>
							Explore More →
						</a>
					</div>

					<div class="grid min-w-0 gap-4 md:grid-cols-3">
						<a
							href={`/products/${bentoProducts[0].slug || bentoProducts[0].id}`}
							class="glass-stage flex h-64 min-w-0 items-center justify-center overflow-hidden rounded-2xl no-underline transition hover:border-[#cce0be]/40 md:h-auto"
						>
							{#if canShow(bentoProducts[0].image_url)}
								<img
									src={bentoProducts[0].image_url}
									alt={bentoProducts[0].title}
									onerror={() => markBroken(bentoProducts[0].image_url)}
									class="h-full w-full object-cover"
								/>
							{:else}
								<span class="px-4 text-center text-sm font-black text-[#eef2ec]">{bentoProducts[0].title}</span>
							{/if}
						</a>

						<div class="grid min-w-0 gap-4">
							{#each bentoProducts.slice(1, 3) as mid (mid.id)}
								<a
									href={`/products/${mid.slug || mid.id}`}
									class="glass-stage flex h-44 min-w-0 items-center justify-center overflow-hidden rounded-2xl no-underline transition hover:border-[#cce0be]/40"
								>
									{#if canShow(mid.image_url)}
										<img
											src={mid.image_url}
											alt={mid.title}
											onerror={() => markBroken(mid.image_url)}
											class="h-full w-full object-cover"
										/>
									{:else}
										<span class="px-4 text-center text-sm font-black text-[#eef2ec]">{mid.title}</span>
									{/if}
								</a>
							{/each}
						</div>

						{#if bentoProducts[3]}
							<a
								href={`/products/${bentoProducts[3].slug || bentoProducts[3].id}`}
								class="glass-stage flex h-64 min-w-0 items-center justify-center overflow-hidden rounded-2xl no-underline transition hover:border-[#cce0be]/40 md:h-auto"
							>
								{#if canShow(bentoProducts[3].image_url)}
									<img
										src={bentoProducts[3].image_url}
										alt={bentoProducts[3].title}
										onerror={() => markBroken(bentoProducts[3].image_url)}
										class="h-full w-full object-cover"
									/>
								{:else}
									<span class="px-4 text-center text-sm font-black text-[#eef2ec]">{bentoProducts[3].title}</span>
								{/if}
							</a>
						{/if}
					</div>
				</section>
			{/if}

			<!-- 4. Feature Promo Banner -->
			<section class="glass-panel grid min-w-0 items-center gap-6 rounded-[28px] p-6 sm:p-12 md:grid-cols-[1.1fr_0.9fr]">
				<div class="min-w-0 space-y-4">
					<h2 class="break-words text-2xl font-black uppercase tracking-tight text-[#eef2ec] sm:text-4xl">
						{product.brand || product.title}
					</h2>
					<ul class="max-w-md space-y-1.5 text-sm text-[#9aa696]">
						{#each (productBenefits.length > 0 ? productBenefits : descriptionBullets).slice(0, 3) as point}
							<li class="flex min-w-0 items-start gap-2">
								<span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b9d4ae]"></span>
								<span class="min-w-0 break-words">{point}</span>
							</li>
						{/each}
					</ul>
					<div class="flex flex-wrap gap-3 pt-1">
						{#if offer?.amazon_url}
							<a
								href={offer.amazon_url}
								target="_blank"
								rel="noopener noreferrer sponsored"
								class="glass-cta-primary rounded-full px-7 py-2.5 text-xs font-extrabold text-[#141a11] no-underline transition"
							>
								Shop Now
							</a>
						{/if}
						<a
							href="/#catalog"
							class="glass-chip rounded-full px-6 py-2.5 text-xs font-bold text-[#eef2ec] no-underline"
						>
							More →
						</a>
					</div>
				</div>

				<div class="flex flex-wrap items-center justify-center gap-4">
					{#if canShow(product.image_url)}
						<img
							src={product.image_url}
							alt={product.title}
							onerror={() => markBroken(product.image_url)}
							class="glass-stage h-28 w-28 rounded-2xl object-cover"
						/>
					{/if}
					{#if offer?.price != null}
						<div class="glass-chip rounded-2xl px-6 py-4 text-center">
							<p class="text-[11px] font-bold uppercase tracking-wider text-[#9aa696]">
								Live {activeRegion} Price
							</p>
							<p class="mt-1 text-3xl font-black text-[#eef2ec]">
								{currencySymbol}{Number(offer.price).toLocaleString()}
							</p>
							{#if offer.asin}
								<p class="mt-1 text-[11px] text-[#9aa696]">ASIN: {offer.asin}</p>
							{/if}
						</div>
					{/if}
				</div>
			</section>

			<!-- 5. New Arrivals Grid -->
			{#if newArrivals.length > 0}
				<section class="min-w-0 space-y-6">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<h2 class="text-xl font-black tracking-tight text-[#eef2ec] sm:text-2xl">New Arrivals</h2>
						<a
							href="/#catalog"
							class="glass-chip rounded-full px-4 py-1.5 text-xs font-bold text-[#eef2ec] no-underline"
						>
							Explore More →
						</a>
					</div>

					<div class="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
						{#each newArrivals as item (item.id)}
							<div class="min-w-0">
								<GlassProductCard
									product={item}
									saved={savedIds.has(item.id)}
									onToggleSave={toggleSave}
								/>
							</div>
						{/each}
					</div>
				</section>
			{/if}
		{/if}
	</div>
</section>

<style>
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
		touch-action: pan-y;
	}

	.glass-tab {
		cursor: pointer;
		color: #b7c5b3;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(226, 235, 222, 0.14);
		transition: all 150ms ease;
		touch-action: manipulation;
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
		touch-action: manipulation;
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
		touch-action: manipulation;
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
		touch-action: pan-y;
	}

	.glass-thumb {
		cursor: pointer;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(226, 235, 222, 0.16);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
		touch-action: manipulation;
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
		touch-action: pan-y;
	}
</style>