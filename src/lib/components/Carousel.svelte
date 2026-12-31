<script>
	import { onMount, onDestroy } from 'svelte';
	import { fly, fade } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';

	const AFFILIATE_KEYS = [
		'amazonAffiliateLink',
		'amazon_affiliate_link',
		'amazonLink',
		'amazon_link',
		'affiliateUrl',
		'affiliate_url'
	];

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
				`https://lh3.googleusercontent.com/d/${enc}=w1600`,
				`https://drive.google.com/thumbnail?id=${enc}&sz=w1600`,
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
		if (!slide || typeof slide !== 'object') return [];
		for (const key of IMAGE_KEYS) {
			const val = slide[key];
			if (typeof val === 'string' && val.trim()) {
				return buildImageCandidates(val);
			}
		}
		return [];
	}

	function getAffiliateUrl(slide) {
		if (!slide || typeof slide !== 'object') return '';
		let raw = '';
		for (const key of AFFILIATE_KEYS) {
			if (typeof slide[key] === 'string' && slide[key].trim()) {
				raw = slide[key].trim();
				break;
			}
		}
		if (!raw) return '';

		if (/^(www\.)?amazon\.[a-z.]{2,}\//i.test(raw) || /^amzn\.[a-z]{2,}\//i.test(raw)) {
			raw = `https://${raw}`;
		}

		try {
			const parsed = new URL(raw);
			if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
				return parsed.toString();
			}
		} catch {
			return '';
		}
		return '';
	}

	function formatPrice(val) {
		const raw = String(val ?? '').trim();
		if (!raw) return '0';
		return raw.replace(/^[$₹]\s*/, '');
	}

	const FALLBACK_SLIDES = [
		{
			id: 'jasmine',
			word: 'JASMINE',
			title: 'Jasmine Hand Cream',
			desc: 'A soft jasmine cream for dry hands and wrists. Fast-absorbing, zero residue, and lightly floral.',
			meta: '01 / 06 · HAND CREAM',
			rating: '4.9',
			reviews: '1,284',
			tags: ['BODY', 'JASMINE', 'SHEA'],
			price: '320',
			size: '75 ml',
			batch: 'N°01',
			tagline: 'Soft hands.\nNo hurry.',
			remaining: '40',
			theme: 'light',
			bgLight: '#FAF5EE',
			bg: '#EFE4D3',
			bgDeep: '#DEC9AD',
			accent: '#D3A25D',
			assetKind: 'jasmine',
			image: '/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png',
			callout: { title: 'JASMINE FLOWER', sub: 'Grasse, FR' },
			amazonAffiliateLink: ''
		},
		{
			id: 'dew',
			word: 'DEW',
			title: 'Dew Serum',
			desc: 'A weightless golden serum with squalane and sea fennel for rested skin by morning.',
			meta: '02 / 06 · FACE SERUM',
			rating: '4.8',
			reviews: '912',
			tags: ['FACE', 'SEA FENNEL', 'SQUALANE'],
			price: '580',
			size: '30 ml',
			batch: 'N°02',
			tagline: 'Lit from\nwithin.',
			remaining: '40',
			theme: 'light',
			bgLight: '#FCF8EE',
			bg: '#F2E4C2',
			bgDeep: '#E0C78E',
			accent: '#D3A25D',
			assetKind: 'dew',
			image: '/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png',
			callout: { title: 'GOLDEN SQUALANE', sub: 'Cold-pressed' },
			amazonAffiliateLink: ''
		},
		{
			id: 'cloud',
			word: 'CLOUD',
			title: 'Cloud Cream',
			desc: 'Oat milk and ceramides whipped into an airy cream that holds moisture all day without weight.',
			meta: '03 / 06 · FACE CREAM',
			rating: '4.9',
			reviews: '2,031',
			tags: ['CERAMIDES', 'FACE', 'OAT'],
			price: '460',
			size: '50 ml',
			batch: 'N°03',
			tagline: 'Light as\na cloud.',
			remaining: '40',
			theme: 'light',
			bgLight: '#FAF5EE',
			bg: '#E9E3D6',
			bgDeep: '#CFC6B4',
			accent: '#4E5C46',
			assetKind: 'cloud',
			image: '/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png',
			callout: { title: 'ROLLED OATS', sub: 'Colloidal' },
			amazonAffiliateLink: ''
		},
		{
			id: 'rose',
			word: 'ROSE',
			title: 'Rose Mist',
			desc: 'Steam-distilled rose water in a fine mist that settles like dew over makeup or bare skin.',
			meta: '04 / 06 · FACE MIST',
			rating: '4.9',
			reviews: '764',
			tags: ['FACE', 'DAMASK ROSE', 'MIST'],
			price: '280',
			size: '100 ml',
			batch: 'N°04',
			tagline: 'A veil,\nany hour.',
			remaining: '40',
			theme: 'light',
			bgLight: '#FCF5F2',
			bg: '#F2DFD7',
			bgDeep: '#DFBFA9',
			accent: '#C48E76',
			assetKind: 'rose',
			image: '/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png',
			callout: { title: 'DAMASK ROSE', sub: 'Steam-distilled' },
			amazonAffiliateLink: ''
		},
		{
			id: 'night',
			word: 'NIGHT',
			title: 'Night Oil',
			desc: 'Rosehip, jojoba, and neroli pressed in as the final evening step for calm recovery.',
			meta: '05 / 06 · FACE OIL',
			rating: '4.9',
			reviews: '508',
			tags: ['FACE', 'NEROLI', 'ROSEHIP'],
			price: '520',
			size: '30 ml',
			batch: 'N°05',
			tagline: 'Works while\nyou sleep.',
			remaining: '40',
			theme: 'dark',
			bgLight: '#3B4834',
			bg: '#283324',
			bgDeep: '#1E251A',
			accent: '#D3A25D',
			assetKind: 'night',
			image: '/carasol-imgs/vecteezy_elegant-spa-setup-with-brown-towels-and-brown-liquid-soap_56098741.png',
			callout: { title: 'ROSEHIP', sub: 'Wild-harvested' },
			amazonAffiliateLink: ''
		},
		{
			id: 'milk',
			word: 'MILK',
			title: 'Milk Cleanser',
			desc: 'A low-foam almond milk cleanser that lifts the day away while keeping skin barriers supple.',
			meta: '06 / 06 · CLEANSER',
			rating: '4.9',
			reviews: '1,147',
			tags: ['ALMOND MILK', 'FACE', 'AM'],
			price: '300',
			size: '150 ml',
			batch: 'N°06',
			tagline: 'Clean,\nnever tight.',
			remaining: '40',
			theme: 'light',
			bgLight: '#F7F5EE',
			bg: '#E3E6DC',
			bgDeep: '#C5CEBA',
			accent: '#2E3B29',
			assetKind: 'milk',
			image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
			callout: { title: 'SWEET ALMOND', sub: 'Cold-pressed oil' },
			amazonAffiliateLink: ''
		}
	];

	function normalizeSlide(raw, idx) {
		const fallback = FALLBACK_SLIDES[idx % FALLBACK_SLIDES.length];
		const cleaned = Object.fromEntries(
			Object.entries(raw || {}).filter(([, v]) => v !== null && v !== undefined)
		);
		const affiliateLink = getAffiliateUrl(cleaned) || getAffiliateUrl(fallback);
		const candidates = getSlideImageCandidates(cleaned);
		const fallbackCandidates = buildImageCandidates(fallback.image);
		const imageCandidates = [...new Set([...candidates, ...fallbackCandidates])];

		return {
			...fallback,
			...cleaned,
			image: imageCandidates[0] || fallback.image,
			imageCandidates,
			amazonAffiliateLink: affiliateLink,
			tags: Array.isArray(cleaned.tags) ? cleaned.tags : fallback.tags,
			callout:
				cleaned.callout && typeof cleaned.callout === 'object'
					? { ...fallback.callout, ...cleaned.callout }
					: fallback.callout
		};
	}

	function buildSlidesSignature(list) {
		if (!Array.isArray(list)) return '';
		return JSON.stringify(
			list.map((s) => [
				s?.id,
				s?.image,
				s?.imageUrl,
				s?.driveUrl,
				s?.driveLink,
				s?.photoUrl,
				s?.src,
				s?.amazonAffiliateLink,
				s?.amazon_affiliate_link,
				s?.title
			])
		);
	}

	let { slides = null, endpoint = '/api/carousel' } = $props();

	let dbSlides = $state(
		Array.isArray(slides) && slides.length > 0
			? slides.map((s, i) => normalizeSlide(s, i))
			: FALLBACK_SLIDES.map((s, i) => normalizeSlide(s, i))
	);

	const DURATION = 6000;
	let activeIndex = $state(0);
	let direction = $state(1);
	let isPlaying = $state(true);
	let progress = $state(0);
	let toastMessage = $state('');
	let showToast = $state(false);
	let failedImages = $state({});
	let candidateIndices = $state({});

	let rafId;
	let lastTime = 0;
	let toastTimer;
	let touchStartX = 0;
	let lastSlidesSig = '';

	const SLIDES = $derived(dbSlides);
	const active = $derived(dbSlides[activeIndex] ?? dbSlides[0]);
	const isDark = $derived(active.theme === 'dark');
	const activeAffiliateUrl = $derived(getAffiliateUrl(active));
	const activeImageSrc = $derived.by(() => {
		const list = active.imageCandidates?.length
			? active.imageCandidates
			: buildImageCandidates(active.image);
		const idx = candidateIndices[active.id] ?? 0;
		return list[Math.min(idx, Math.max(0, list.length - 1))] || active.image;
	});
	const circumference = 2 * Math.PI * 11;
	const dashOffset = $derived(circumference - (progress / 100) * circumference);

	async function loadSlidesFromDb() {
		if (!endpoint) return;
		try {
			const res = await fetch(endpoint, { cache: 'no-store' });
			if (!res.ok) return;
			const data = await res.json();
			const rows = data.slides ?? data.carouselSlides ?? (Array.isArray(data) ? data : []);
			if (Array.isArray(rows) && rows.length > 0) {
				const prevById = new Map(dbSlides.map((s) => [s.id, s]));
				dbSlides = rows.map((s, i) => {
					const prev = prevById.get(s.id);
					const fetchedUrl = getAffiliateUrl(s);
					const merged =
						!fetchedUrl && prev?.amazonAffiliateLink
							? { ...s, amazonAffiliateLink: prev.amazonAffiliateLink }
							: s;
					return normalizeSlide(merged, i);
				});
				candidateIndices = {};
				failedImages = {};
				if (activeIndex >= dbSlides.length) activeIndex = 0;
			}
		} catch (err) {
			console.error('Failed to fetch carousel slides:', err);
		}
	}

	function markImageFailed(id) {
		failedImages = { ...failedImages, [id]: true };
	}

	function handleImageError(slide = active) {
		const list = slide.imageCandidates?.length
			? slide.imageCandidates
			: buildImageCandidates(slide.image);
		const currentIdx = candidateIndices[slide.id] ?? 0;
		if (currentIdx + 1 < list.length) {
			candidateIndices = { ...candidateIndices, [slide.id]: currentIdx + 1 };
			return;
		}
		markImageFailed(slide.id);
	}

	function goTo(index) {
		const nextIdx = (index + dbSlides.length) % dbSlides.length;
		if (nextIdx === activeIndex) return;
		direction = nextIdx > activeIndex ? 1 : -1;
		activeIndex = nextIdx;
		progress = 0;
	}

	function next() {
		direction = 1;
		activeIndex = (activeIndex + 1) % dbSlides.length;
		progress = 0;
	}

	function prev() {
		direction = -1;
		activeIndex = (activeIndex - 1 + dbSlides.length) % dbSlides.length;
		progress = 0;
	}

	function togglePlay() {
		isPlaying = !isPlaying;
	}

	function handleBuy() {
		if (activeAffiliateUrl) {
			isPlaying = false;
			window.location.assign(activeAffiliateUrl);
			return;
		}
		toastMessage = `No Amazon link set for ${active.title}`;
		showToast = true;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (showToast = false), 2600);
	}

	function handleKeydown(e) {
		if (e.key === 'ArrowRight') next();
		else if (e.key === 'ArrowLeft') prev();
		else if (e.key === ' ') {
			const tag = document.activeElement?.tagName;
			if (tag === 'INPUT' || tag === 'TEXTAREA') return;
			e.preventDefault();
			togglePlay();
		}
	}

	function handleTouchStart(e) {
		touchStartX = e.changedTouches[0].screenX;
	}

	function handleTouchEnd(e) {
		const dx = e.changedTouches[0].screenX - touchStartX;
		if (Math.abs(dx) > 45) {
			dx < 0 ? next() : prev();
		}
	}

	function tick(now) {
		if (!lastTime) lastTime = now;
		const dt = now - lastTime;
		lastTime = now;

		if (isPlaying && dbSlides.length > 0) {
			progress += (dt / DURATION) * 100;
			if (progress >= 100) {
				next();
			}
		}

		rafId = requestAnimationFrame(tick);
	}

	$effect(() => {
		if (!Array.isArray(slides) || slides.length === 0) return;
		const nextSig = buildSlidesSignature(slides);
		if (nextSig === lastSlidesSig) return;
		lastSlidesSig = nextSig;

		dbSlides = slides.map((s, i) => normalizeSlide(s, i));
		candidateIndices = {};
		failedImages = {};
		if (activeIndex >= dbSlides.length) activeIndex = 0;
	});

	onMount(() => {
		if (!(Array.isArray(slides) && slides.length > 0)) {
			loadSlidesFromDb();
		}
		rafId = requestAnimationFrame(tick);
	});

	onDestroy(() => {
		if (rafId) cancelAnimationFrame(rafId);
		clearTimeout(toastTimer);
	});
</script>

<svelte:window onkeydown={handleKeydown} />

<section
	class="relative w-full overflow-x-clip mt-[30%] pt-24 sm:mt-[13%] lg:mt-[5%] sm:pt-[80%] scroll-mt-36 select-none font-sans transition-colors duration-700 ease-out md:pt-24 md:scroll-mt-24 {isDark
		? 'text-[#FAF5EE]'
		: 'text-[#1E251A]'}"
	style="background: radial-gradient(ellipse 90% 80% at 50% 45%, {active.bgLight} 0%, {active.bg} 62%, {active.bgDeep} 100%);"
	ontouchstart={handleTouchStart}
	ontouchend={handleTouchEnd}
	aria-label="The Order Loft Product Showcase"
>
	<!-- Subtle Single-Line Watermark -->
	<div class="pointer-events-none absolute inset-x-0 top-1/2 z-0 -translate-y-1/2 overflow-hidden px-4">
		{#key active.id}
			<div
				class="truncate text-center font-sans text-[15vw] font-black leading-none tracking-[-0.04em] whitespace-nowrap lg:text-[11vw] {isDark
					? 'text-[#FAF5EE]/[0.06]'
					: 'text-[#1E251A]/[0.05]'}"
				in:fade={{ duration: 400 }}
			>
				{active.word}
			</div>
		{/key}
	</div>

	<!-- Full Per-Slide Botanical & Ingredient Background Props -->
	<div class="pointer-events-none absolute inset-0 z-0 overflow-hidden">
		{#key active.id}
			<div class="absolute inset-0" in:fade={{ duration: 420 }}>
				{#if active.assetKind === 'jasmine'}
					<svg class="animate-float-delayed absolute -left-8 top-[30%] h-24 w-24 opacity-60 blur-[2px] md:h-36 md:w-36" viewBox="0 0 120 120">
						<path d="M58 66 L52 96" stroke="#4E5C46" stroke-width="4" stroke-linecap="round" />
						<g transform="translate(60 56)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-24" rx="11" ry="25" fill="#FAF5EE" transform="rotate({deg})" />
							{/each}
							<circle r="6" fill="#D3A25D" />
						</g>
					</svg>
					<svg class="animate-float-slow absolute left-[9%] top-[16%] h-16 w-16 opacity-70 md:h-24 md:w-24" viewBox="0 0 120 120">
						<path d="M62 68 L68 98" stroke="#4E5C46" stroke-width="3.5" stroke-linecap="round" />
						<g transform="translate(60 56) rotate(-14)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-23" rx="10.5" ry="23" fill="#FFFFFF" transform="rotate({deg})" />
							{/each}
							<circle r="5.5" fill="#D3A25D" />
						</g>
					</svg>
					<svg class="animate-float-delayed absolute left-[24%] top-[12%] hidden h-16 w-16 opacity-65 sm:block" viewBox="0 0 120 120">
						<g transform="translate(60 56) rotate(22)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-22" rx="10" ry="22" fill="#FAF5EE" transform="rotate({deg})" />
							{/each}
							<circle r="5" fill="#D3A25D" />
						</g>
					</svg>
					<svg class="animate-float-slow absolute left-[34%] top-[24%] hidden h-12 w-12 opacity-60 md:block" viewBox="0 0 80 80">
						<circle cx="40" cy="40" r="24" fill="#FFFFFF" />
						<path d="M24 44 C26 26, 52 24, 56 42" fill="none" stroke="#D3A25D" stroke-width="3" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-delayed absolute left-[58%] top-[15%] hidden h-12 w-12 opacity-55 md:block" viewBox="0 0 80 80">
						<circle cx="40" cy="40" r="22" fill="#FAF5EE" />
					</svg>
					<svg class="animate-float-slow absolute right-[28%] top-[15%] hidden h-16 w-16 opacity-65 sm:block" viewBox="0 0 120 120">
						<g transform="translate(60 56) rotate(12)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-21" rx="9.5" ry="21" fill="#FFFFFF" transform="rotate({deg})" />
							{/each}
							<circle r="5" fill="#D3A25D" />
						</g>
					</svg>
					<svg class="animate-float-delayed absolute right-[8%] top-[34%] hidden h-28 w-28 opacity-55 blur-[1px] lg:block" viewBox="0 0 120 120">
						<circle cx="60" cy="64" r="42" fill="#FAF5EE" />
						<path d="M26 66 C28 38, 66 24, 86 48" fill="none" stroke="#D3A25D" stroke-width="4" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-slow absolute bottom-[16%] right-[20%] hidden h-16 w-16 opacity-65 md:block" viewBox="0 0 120 120">
						<g transform="translate(60 56) rotate(-25)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-21" rx="9.5" ry="21" fill="#FFFFFF" transform="rotate({deg})" />
							{/each}
							<circle r="5" fill="#D3A25D" />
						</g>
					</svg>
				{:else if active.assetKind === 'dew'}
					<svg class="animate-float-delayed absolute -left-10 top-[28%] h-28 w-28 opacity-55 blur-[3px] md:h-40 md:w-40" viewBox="0 0 120 120">
						<circle cx="60" cy="60" r="46" fill="#D3A25D" opacity="0.6" />
						<ellipse cx="42" cy="35" rx="16" ry="8" transform="rotate(-28 42 35)" fill="#FAF5EE" opacity="0.85" />
					</svg>
					<svg class="animate-float-slow absolute left-[10%] top-[16%] h-16 w-16 opacity-70 md:h-24 md:w-24" viewBox="0 0 120 120">
						<circle cx="60" cy="60" r="42" fill="#D3A25D" opacity="0.65" />
						<ellipse cx="44" cy="36" rx="13" ry="7" transform="rotate(-26 44 36)" fill="#FFFFFF" opacity="0.85" />
					</svg>
					<svg class="animate-float-delayed absolute left-[24%] top-[12%] hidden h-14 w-14 opacity-60 sm:block" viewBox="0 0 120 120">
						<circle cx="60" cy="60" r="38" fill="#D3A25D" opacity="0.5" />
					</svg>
					<svg class="animate-float-slow absolute left-[32%] top-[27%] hidden h-14 w-14 opacity-65 md:block" viewBox="0 0 80 80" fill="none">
						<path d="M22 62 Q42 42 60 18 M30 52 L22 36 M42 42 L62 40" stroke="#2E3B29" stroke-width="3.2" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-delayed absolute left-[56%] top-[14%] hidden h-12 w-12 opacity-60 md:block" viewBox="0 0 80 80" fill="none">
						<path d="M18 58 Q40 40 62 22 M30 48 L24 30" stroke="#2E3B29" stroke-width="3" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-slow absolute right-[29%] top-[16%] hidden h-16 w-16 opacity-65 sm:block" viewBox="0 0 120 120">
						<circle cx="60" cy="60" r="40" fill="#D3A25D" opacity="0.55" />
					</svg>
					<svg class="animate-float-delayed absolute right-[10%] top-[34%] hidden h-28 w-28 opacity-55 blur-[1px] lg:block" viewBox="0 0 120 120" fill="none">
						<path d="M24 98 Q60 66 96 26 M40 82 L28 54 M58 64 L92 60" stroke="#2E3B29" stroke-width="4.5" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-slow absolute bottom-[18%] right-[22%] hidden h-14 w-14 opacity-65 md:block" viewBox="0 0 120 120">
						<circle cx="60" cy="60" r="38" fill="#D3A25D" opacity="0.6" />
					</svg>
				{:else if active.assetKind === 'cloud'}
					<svg class="animate-float-delayed absolute -left-8 top-[30%] h-28 w-28 opacity-60 blur-[2.5px] md:h-36 md:w-36" viewBox="0 0 120 120">
						<ellipse cx="52" cy="56" rx="26" ry="14" transform="rotate(-18 52 56)" fill="#FFFFFF" />
						<ellipse cx="70" cy="68" rx="20" ry="11" transform="rotate(16 70 68)" fill="#D3A25D" opacity="0.45" />
					</svg>
					<svg class="animate-float-slow absolute left-[12%] top-[16%] h-16 w-16 opacity-70 md:h-24 md:w-24" viewBox="0 0 120 120">
						<circle cx="60" cy="60" r="34" fill="#FFFFFF" />
					</svg>
					<svg class="animate-float-delayed absolute left-[24%] top-[12%] hidden h-14 w-14 opacity-60 sm:block" viewBox="0 0 120 120">
						<ellipse cx="56" cy="56" rx="24" ry="12" fill="#FAF5EE" />
					</svg>
					<svg class="animate-float-slow absolute left-[34%] top-[27%] hidden h-12 w-12 opacity-65 md:block" viewBox="0 0 80 80">
						<circle cx="40" cy="42" r="21" fill="#FFFFFF" />
					</svg>
					<svg class="animate-float-delayed absolute left-[56%] top-[15%] hidden h-12 w-12 opacity-60 md:block" viewBox="0 0 80 80">
						<circle cx="40" cy="42" r="20" fill="#FAF5EE" />
					</svg>
					<svg class="animate-float-slow absolute right-[29%] top-[16%] hidden h-16 w-16 opacity-65 sm:block" viewBox="0 0 120 120">
						<ellipse cx="54" cy="54" rx="22" ry="11" fill="#FFFFFF" />
					</svg>
					<svg class="animate-float-delayed absolute right-[10%] top-[36%] hidden h-28 w-28 opacity-55 lg:block" viewBox="0 0 120 120">
						<path d="M62 24 C74 36, 98 54, 96 74 C94 94, 72 104, 52 98" fill="#FAF5EE" stroke="#4E5C46" stroke-width="3.2" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-slow absolute bottom-[18%] right-[22%] hidden h-16 w-16 opacity-60 md:block" viewBox="0 0 120 120">
						<ellipse cx="58" cy="58" rx="22" ry="11" fill="#D3A25D" opacity="0.5" />
					</svg>
				{:else if active.assetKind === 'rose'}
					<svg class="animate-float-delayed absolute -left-8 top-[30%] h-28 w-28 opacity-60 blur-[2.5px] md:h-36 md:w-36" viewBox="0 0 120 120">
						<path d="M60 16 C92 26 106 62 86 94 C68 112 36 104 26 76 Z" fill="#E8C6BA" />
					</svg>
					<svg class="animate-float-slow absolute left-[14%] top-[16%] h-16 w-16 opacity-70 md:h-24 md:w-24" viewBox="0 0 120 120">
						<path d="M58 16 C88 24 102 58 84 88 C66 106 38 98 28 74 Z" fill="#FAF5EE" />
					</svg>
					<svg class="animate-float-delayed absolute left-[24%] top-[12%] hidden h-14 w-14 opacity-60 sm:block" viewBox="0 0 120 120">
						<path d="M60 18 C88 26 98 56 80 84 Z" fill="#E8C6BA" />
					</svg>
					<svg class="animate-float-slow absolute left-[34%] top-[27%] hidden h-12 w-12 opacity-65 md:block" viewBox="0 0 100 100">
						<circle cx="48" cy="52" r="14" fill="#FFFFFF" opacity="0.7" />
					</svg>
					<svg class="animate-float-delayed absolute left-[56%] top-[15%] hidden h-12 w-12 opacity-60 md:block" viewBox="0 0 100 100">
						<circle cx="52" cy="48" r="11" fill="#FFFFFF" opacity="0.65" />
					</svg>
					<svg class="animate-float-slow absolute right-[29%] top-[16%] hidden h-16 w-16 opacity-65 sm:block" viewBox="0 0 120 120">
						<path d="M58 20 C86 28 96 56 78 84 Z" fill="#FAF5EE" />
					</svg>
					<svg class="animate-float-delayed absolute right-[10%] top-[34%] hidden h-28 w-28 opacity-55 lg:block" viewBox="0 0 120 120">
						<circle cx="54" cy="62" r="22" fill="#FFFFFF" opacity="0.7" />
						<circle cx="78" cy="44" r="13" fill="#D3A25D" opacity="0.35" />
					</svg>
					<svg class="animate-float-slow absolute bottom-[18%] right-[22%] hidden h-16 w-16 opacity-60 md:block" viewBox="0 0 120 120">
						<path d="M60 22 C84 30 94 56 78 80 Z" fill="#E8C6BA" />
					</svg>
				{:else if active.assetKind === 'night'}
					<svg class="animate-float-delayed absolute -left-8 top-[32%] h-28 w-28 opacity-55 blur-[2.5px] md:h-36 md:w-36" viewBox="0 0 120 120">
						<path d="M30 86 Q60 60 88 30" stroke="#D3A25D" stroke-width="4" stroke-linecap="round" fill="none" />
						<ellipse cx="46" cy="52" rx="14" ry="18" transform="rotate(-24 46 52)" fill="#D3A25D" opacity="0.75" />
					</svg>
					<svg class="animate-float-slow absolute left-[12%] top-[16%] h-16 w-16 opacity-65 md:h-24 md:w-24" viewBox="0 0 120 120">
						<g transform="translate(60 56)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-20" rx="8" ry="18" fill="#FAF5EE" opacity="0.85" transform="rotate({deg})" />
							{/each}
							<circle r="5" fill="#D3A25D" />
						</g>
					</svg>
					<svg class="animate-float-delayed absolute left-[24%] top-[12%] hidden h-14 w-14 opacity-55 sm:block" viewBox="0 0 120 120">
						<ellipse cx="52" cy="58" rx="14" ry="18" fill="#D3A25D" opacity="0.6" />
					</svg>
					<svg class="animate-float-slow absolute left-[34%] top-[27%] hidden h-12 w-12 opacity-60 md:block" viewBox="0 0 100 100">
						<circle cx="50" cy="50" r="14" fill="#FAF5EE" opacity="0.7" />
					</svg>
					<svg class="animate-float-delayed absolute left-[56%] top-[15%] hidden h-12 w-12 opacity-55 md:block" viewBox="0 0 100 100">
						<circle cx="50" cy="50" r="11" fill="#D3A25D" opacity="0.65" />
					</svg>
					<svg class="animate-float-slow absolute right-[29%] top-[16%] hidden h-16 w-16 opacity-60 sm:block" viewBox="0 0 120 120">
						<ellipse cx="48" cy="56" rx="13" ry="16" fill="#D3A25D" opacity="0.65" />
					</svg>
					<svg class="animate-float-delayed absolute right-[10%] top-[36%] hidden h-28 w-28 opacity-55 lg:block" viewBox="0 0 120 120">
						<ellipse cx="48" cy="62" rx="22" ry="12" transform="rotate(-28 48 62)" fill="#4E5C46" opacity="0.85" />
					</svg>
					<svg class="animate-float-slow absolute bottom-[18%] right-[22%] hidden h-16 w-16 opacity-60 md:block" viewBox="0 0 120 120">
						<ellipse cx="56" cy="56" rx="13" ry="16" fill="#D3A25D" opacity="0.6" />
					</svg>
				{:else}
					<svg class="animate-float-delayed absolute -left-8 top-[31%] h-28 w-28 opacity-60 blur-[2.5px] md:h-36 md:w-36" viewBox="0 0 120 120">
						<path d="M26 88 Q62 56 94 26" stroke="#2E3B29" stroke-width="4" stroke-linecap="round" fill="none" />
						<ellipse cx="46" cy="54" rx="16" ry="10" transform="rotate(-32 46 54)" fill="#4E5C46" />
						<ellipse cx="72" cy="40" rx="14" ry="8" transform="rotate(14 72 40)" fill="#FAF5EE" />
					</svg>
					<svg class="animate-float-slow absolute left-[12%] top-[16%] h-16 w-16 opacity-70 md:h-24 md:w-24" viewBox="0 0 120 120">
						<ellipse cx="60" cy="60" rx="22" ry="32" transform="rotate(18 60 60)" fill="#FAF5EE" stroke="#D3A25D" stroke-width="2.5" />
					</svg>
					<svg class="animate-float-delayed absolute left-[24%] top-[12%] hidden h-14 w-14 opacity-60 sm:block" viewBox="0 0 120 120">
						<ellipse cx="60" cy="60" rx="16" ry="24" transform="rotate(-20 60 60)" fill="#FFFFFF" />
					</svg>
					<svg class="animate-float-slow absolute left-[34%] top-[27%] hidden h-12 w-12 opacity-65 md:block" viewBox="0 0 80 80">
						<path d="M18 62 Q40 42 62 20" stroke="#2E3B29" stroke-width="3.5" stroke-linecap="round" fill="none" />
					</svg>
					<svg class="animate-float-delayed absolute left-[56%] top-[15%] hidden h-12 w-12 opacity-60 md:block" viewBox="0 0 80 80">
						<ellipse cx="40" cy="40" rx="14" ry="20" fill="#FAF5EE" />
					</svg>
					<svg class="animate-float-slow absolute right-[29%] top-[16%] hidden h-16 w-16 opacity-65 sm:block" viewBox="0 0 120 120">
						<ellipse cx="60" cy="60" rx="18" ry="26" transform="rotate(24 60 60)" fill="#FAF5EE" />
					</svg>
					<svg class="animate-float-delayed absolute right-[10%] top-[34%] hidden h-28 w-28 opacity-55 lg:block" viewBox="0 0 120 120">
						<path d="M24 84 Q60 54 96 24" stroke="#2E3B29" stroke-width="4" stroke-linecap="round" fill="none" />
						<ellipse cx="66" cy="52" rx="20" ry="11" transform="rotate(-20 66 52)" fill="#4E5C46" opacity="0.85" />
					</svg>
					<svg class="animate-float-slow absolute bottom-[18%] right-[22%] hidden h-16 w-16 opacity-60 md:block" viewBox="0 0 120 120">
						<ellipse cx="60" cy="60" rx="16" ry="24" fill="#D3A25D" opacity="0.45" />
					</svg>
				{/if}
			</div>
		{/key}
	</div>

	<!-- Main Responsive Container -->
	<div class="relative z-10 mx-auto flex w-full max-w-[1380px] flex-col gap-4 px-4 pt-4 pb-4 sm:px-8 md:gap-6 md:px-10 md:py-8">
		<div class="grid grid-cols-1 items-center gap-2.5 md:grid-cols-12 md:gap-8">
			<!-- Editorial Card -->
			<div class="order-2 md:order-1 md:col-span-5 lg:col-span-4">
				{#key active.id}
					<div
						class="rounded-2xl border p-3 sm:rounded-3xl sm:p-6 {isDark
							? 'border-[#FAF5EE]/15 bg-[#1E251A]/85 text-[#FAF5EE]'
							: 'border-[#1E251A]/10 bg-[#FFFFFF]/92 text-[#1E251A]'}"
						in:fly={{ y: 12, duration: 420, easing: cubicOut }}
					>
						<div class="text-[9px] font-semibold uppercase tracking-[0.2em] sm:text-[10px] {isDark ? 'text-[#D3A25D]' : 'text-[#4E5C46]'}">
							{active.meta}
						</div>

						<h2 class="mt-0.5 font-serif text-lg leading-tight tracking-tight sm:mt-1.5 sm:text-3xl lg:text-[34px]">
							{active.title}
						</h2>

						<p class="mt-1 line-clamp-1 text-[11px] leading-snug opacity-80 sm:mt-2 sm:line-clamp-3 sm:text-sm sm:leading-relaxed">
							{active.desc}
						</p>

						<div class="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-medium opacity-80 sm:mt-3 sm:gap-2 sm:text-[11px]">
							<span>{active.rating}</span>
							<span class="tracking-widest text-[#D3A25D]">★★★★★</span>
							<span>· {active.reviews} reviews</span>
						</div>

						<div class="mt-2 flex flex-wrap gap-1 sm:mt-3 sm:gap-1.5">
							{#each active.tags.slice(0, 3) as tag}
								<span
									class="rounded-full border px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] sm:px-2.5 sm:text-[10px] {isDark
										? 'border-[#FAF5EE]/20 bg-[#FAF5EE]/10 text-[#FAF5EE]'
										: 'border-[#1E251A]/12 bg-[#FAF5EE] text-[#2E3B29]'}"
								>
									{tag}
								</span>
							{/each}
						</div>

						<div class="mt-2.5 flex items-center justify-between gap-2 border-t pt-2.5 sm:mt-4 sm:gap-3 sm:pt-3.5 {isDark ? 'border-[#FAF5EE]/12' : 'border-[#1E251A]/10'}">
							<div class="flex items-baseline gap-1.5">
								<span class="text-lg font-semibold tracking-tight tabular-nums sm:text-xl">
									₹{formatPrice(active.price)}
								</span>
								<span class="text-xs opacity-65">{active.size}</span>
							</div>

							{#if activeAffiliateUrl}
								<a
									href={activeAffiliateUrl}
									target="_blank"
									rel="noopener noreferrer nofollow sponsored"
									onclick={() => {
										isPlaying = false;
									}}
									class="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition hover:opacity-95 active:scale-[0.98] sm:px-5 sm:py-2.5 {isDark
										? 'bg-[#D3A25D] text-[#1E251A]'
										: 'bg-[#2E3B29] text-[#FAF5EE]'}"
								>
									<span>Buy on Amazon</span>
									<span>→</span>
								</a>
							{:else}
								<button
									type="button"
									onclick={handleBuy}
									class="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition hover:opacity-95 active:scale-[0.98] sm:px-5 sm:py-2.5 {isDark
										? 'bg-[#D3A25D] text-[#1E251A]'
										: 'bg-[#2E3B29] text-[#FAF5EE]'}"
								>
									<span>Buy Now</span>
									<span>→</span>
								</button>
							{/if}
						</div>
					</div>
				{/key}
			</div>

			<!-- Product Stage (no overflow clip / no seam) -->
			<div class="order-1 -mx-4 flex items-center justify-center sm:mx-0 md:order-2 md:col-span-7 lg:col-span-5">
				{#key active.id}
					<div
						class="product-float-bob relative flex h-[340px] w-full items-center justify-center sm:h-[380px] lg:h-[470px]"
						in:fly={{ x: direction * 60, duration: 480, easing: cubicOut }}
					>
						{#if activeImageSrc && !failedImages[active.id]}
							<img
								src={activeImageSrc}
								alt="{active.title} ({active.size})"
								onerror={() => handleImageError(active)}
								class="h-full w-full scale-125 object-contain sm:scale-115"
							/>
						{:else}
							<div class="flex h-44 w-44 items-center justify-center rounded-2xl border border-[#1E251A]/15 bg-[#FFFFFF]/70 text-xs font-semibold text-[#1E251A]">
								{active.title}
							</div>
						{/if}
					</div>
				{/key}
			</div>

			<!-- Batch Stamp & Counter (Desktop) -->
			<div class="order-3 hidden flex-col items-end gap-4 lg:col-span-3 lg:flex">
				{#key active.id}
					<div class="flex w-full max-w-[240px] flex-col items-end gap-4 text-right" in:fade={{ duration: 380 }}>
						<div class="flex items-center gap-3">
							<div class="min-w-0">
								<div class="truncate text-[10px] font-semibold uppercase tracking-[0.16em]">
									{active.callout.title}
								</div>
								<div class="truncate font-serif italic text-xs opacity-75">
									{active.callout.sub}
								</div>
							</div>
							<div class="relative flex h-14 w-14 shrink-0 items-center justify-center">
								<svg class="h-full w-full animate-[spin_28s_linear_infinite]" viewBox="0 0 100 100">
									<path
										fill={isDark ? '#D3A25D' : '#1E251A'}
										d="M50,4 L58,12 L69,9 L74,20 L85,22 L85,33 L95,40 L90,50 L95,60 L85,67 L85,78 L74,80 L69,91 L58,88 L50,96 L42,88 L31,91 L26,80 L15,78 L15,67 L5,60 L10,50 L5,40 L15,33 L15,22 L26,20 L31,9 L42,12 Z"
									/>
								</svg>
								<span class="absolute text-[10px] font-bold {isDark ? 'text-[#1E251A]' : 'text-[#FAF5EE]'}">
									{active.batch}
								</span>
							</div>
						</div>

						<div class="w-full rounded-2xl border p-4 {isDark ? 'border-[#FAF5EE]/15 bg-[#1E251A]/70' : 'border-[#1E251A]/12 bg-[#FFFFFF]/80'}">
							<div class="whitespace-pre-line text-xs font-medium leading-snug opacity-85">
								{active.tagline}
							</div>
							<div class="mt-3 text-[9px] font-semibold uppercase tracking-[0.18em] opacity-60">
								Today's Batch
							</div>
							<div class="font-serif text-2xl leading-none tabular-nums">
								{active.remaining}<span class="ml-1 font-sans text-[10px] opacity-60">left</span>
							</div>
						</div>
					</div>
				{/key}
			</div>
		</div>

		<!-- Controls Pill (Desktop only) -->
		<div class="no-scrollbar mx-auto hidden max-w-full items-center gap-2 overflow-x-auto rounded-full border border-[#1E251A]/15 bg-[#1E251A]/95 px-3.5 py-1.5 text-[#FAF5EE] md:flex">
			<button
				type="button"
				onclick={prev}
				class="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-xs transition hover:bg-[#FAF5EE]/15"
				aria-label="Previous slide"
			>
				←
			</button>

			<div class="flex items-center gap-1.5 px-0.5">
				{#each SLIDES as slide, i}
					<button
						type="button"
						onclick={() => goTo(i)}
						class="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all {i === activeIndex
							? 'ring-2 ring-[#D3A25D]'
							: 'opacity-70 hover:opacity-100'}"
						aria-label="Go to {slide.title}"
					>
						<span
							class="flex h-full w-full items-center justify-center overflow-hidden rounded-full"
							style="background-color: {slide.bg};"
						>
							{#if slide.image && !failedImages[slide.id]}
								<img
									src={slide.image}
									alt={slide.title}
									onerror={() => markImageFailed(slide.id)}
									class="h-full w-full object-cover"
								/>
							{:else}
								<span class="text-[9px] font-bold text-[#1E251A]">{i + 1}</span>
							{/if}
						</span>
					</button>
				{/each}
			</div>

			<button
				type="button"
				onclick={next}
				class="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-xs transition hover:bg-[#FAF5EE]/15"
				aria-label="Next slide"
			>
				→
			</button>

			<span class="mx-0.5 h-4 w-px shrink-0 bg-[#FAF5EE]/20"></span>

			<span class="min-w-[38px] shrink-0 text-center text-[10px] font-medium tabular-nums opacity-85">
				0{activeIndex + 1} / 0{SLIDES.length}
			</span>

			<button
				type="button"
				onclick={togglePlay}
				class="relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition hover:bg-[#FAF5EE]/15"
				aria-label={isPlaying ? 'Pause autoplay' : 'Play autoplay'}
			>
				<svg class="h-8 w-8 -rotate-90" viewBox="0 0 28 28">
					<circle cx="14" cy="14" r="11" stroke="rgba(250,245,238,0.25)" stroke-width="1.5" fill="none" />
					<circle
						cx="14"
						cy="14"
						r="11"
						stroke="#D3A25D"
						stroke-width="1.5"
						fill="none"
						stroke-dasharray={circumference}
						stroke-dashoffset={dashOffset}
						stroke-linecap="round"
					/>
				</svg>
				<span class="absolute text-[9px] leading-none">{isPlaying ? '❚❚' : '▶'}</span>
			</button>
		</div>
	</div>

	{#if showToast}
		<div
			class="fixed right-4 top-20 z-50 rounded-full border border-[#D3A25D]/40 bg-[#1E251A] px-5 py-2.5 text-xs font-medium text-[#FAF5EE]"
			in:fly={{ y: -12, duration: 260 }}
		>
			{toastMessage}
		</div>
	{/if}
</section>

<style>
	.no-scrollbar::-webkit-scrollbar {
		display: none;
	}
	.no-scrollbar {
		-ms-overflow-style: none;
		scrollbar-width: none;
	}

	@keyframes floatSlow {
		0%, 100% {
			transform: translateY(0px) rotate(0deg);
		}
		50% {
			transform: translateY(-10px) rotate(3deg);
		}
	}

	@keyframes floatDelayed {
		0%, 100% {
			transform: translateY(0px) rotate(0deg);
		}
		50% {
			transform: translateY(9px) rotate(-3deg);
		}
	}

	.animate-float-slow {
		animation: floatSlow 6s ease-in-out infinite;
	}

	.animate-float-delayed {
		animation: floatDelayed 7s ease-in-out infinite;
	}

	@keyframes productFloatBob {
		0%, 100% {
			transform: translate3d(0, 0px, 0);
		}
		50% {
			transform: translate3d(0, -8px, 0);
		}
	}

	.product-float-bob {
		animation: productFloatBob 7s ease-in-out infinite;
		will-change: transform;
	}

	@media (prefers-reduced-motion: reduce) {
		.animate-float-slow,
		.animate-float-delayed,
		.product-float-bob {
			animation: none;
		}
	}
</style>