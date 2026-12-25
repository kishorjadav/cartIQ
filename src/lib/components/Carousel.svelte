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

	const FALLBACK_SLIDES = [
		{
			id: 'jasmine',
			word: 'JASMINE',
			title: 'Jasmine Hand Cream Dummy',
			desc: 'A soft jasmine cream for dry hands and wrists. It sinks in fast, leaves nothing greasy on your phone, and smells like...',
			meta: '01 / 06  ·  HAND CREAM',
			rating: '4.9',
			reviews: '1,284',
			tags: ['BODY', 'JASMINE', 'SHEA'],
			price: '$32.00',
			size: '75 ml',
			batch: 'N°01',
			tagline: 'Soft hands.\nNo hurry.',
			remaining: '40',
			theme: 'light',
			bgLight: '#F4D5B8',
			bg: '#E7C19E',
			bgDeep: '#D4A57D',
			accent: '#C49A76',
			bottleType: 'tube',
			bottleColor: '#EFEAE2',
			assetKind: 'jasmine',
			image: '/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png',
			callout: { title: 'JASMINE FLOWER', sub: 'Grasse, FR' },
			dotColor: '#F7E7B4',
			amazonAffiliateLink: ''
		},
		{
			id: 'dew',
			word: 'DEW',
			title: 'Dew Serum Dummy',
			desc: 'A weightless gold serum with squalane and sea fennel, for skin that looks rested by morning. Glowy, never greasy, and it sits...',
			meta: '02 / 06  ·  FACE SERUM',
			rating: '4.8',
			reviews: '912',
			tags: ['FACE', 'SEA FENNEL', 'SQUALANE'],
			price: '$58.00',
			size: '30 ml',
			batch: 'N°02',
			tagline: 'Lit from\nwithin.',
			remaining: '40',
			theme: 'light',
			bgLight: '#F2D56D',
			bg: '#E2BE47',
			bgDeep: '#C99F2B',
			accent: '#B58E24',
			bottleType: 'dropper',
			bottleColor: '#F2DC9B',
			assetKind: 'dew',
			image: '/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png',
			callout: { title: 'GOLDEN SQUALANE', sub: 'Cold-pressed' },
			dotColor: '#6D8B47',
			amazonAffiliateLink: ''
		},
		{
			id: 'cloud',
			word: 'CLOUD',
			title: 'Cloud Cream Dummy',
			desc: 'Oat milk and ceramides whipped into an airy cream that holds moisture all day without weight. The one our sensitive-skin customers stop...',
			meta: '03 / 06  ·  FACE CREAM',
			rating: '4.9',
			reviews: '2,031',
			tags: ['CERAMIDES', 'FACE', 'OAT'],
			price: '$46.00',
			size: '50 ml',
			batch: 'N°03',
			tagline: 'Light as\na cloud.',
			remaining: '40',
			theme: 'light',
			bgLight: '#DCE7F2',
			bg: '#C2D4E6',
			bgDeep: '#A5BBD2',
			accent: '#7E95AC',
			bottleType: 'jar',
			bottleColor: '#E9E6E0',
			assetKind: 'cloud',
			image: '/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png',
			callout: { title: 'ROLLED OATS', sub: 'Colloidal' },
			dotColor: '#D6B78A',
			amazonAffiliateLink: ''
		},
		{
			id: 'rose',
			word: 'ROSE',
			title: 'Rose Mist Dummy',
			desc: 'Steam-distilled rose water in a mist so fine it settles like dew. Over make-up, under serum, or on the train home.',
			meta: '04 / 06  ·  FACE MIST',
			rating: '4.9',
			reviews: '764',
			tags: ['FACE', 'DAMASK ROSE', 'MIST'],
			price: '$28.00',
			size: '100 ml',
			batch: 'N°04',
			tagline: 'A veil,\nany hour.',
			remaining: '40',
			theme: 'light',
			bgLight: '#F7D8E0',
			bg: '#EBBBC8',
			bgDeep: '#D699AB',
			accent: '#B67D8E',
			bottleType: 'spray',
			bottleColor: '#ECE6E4',
			assetKind: 'rose',
			image: '/carasol-imgs/vecteezy_luxury-spa-products-in-wicker-baskets-with-rolled-towel-and_56608467.png',
			callout: { title: 'DAMASK ROSE', sub: 'Steam-distilled' },
			dotColor: '#F3D2DA',
			amazonAffiliateLink: ''
		},
		{
			id: 'night',
			word: 'NIGHT',
			title: 'Night Oil Dummy',
			desc: 'Rosehip, jojoba and a breath of neroli. Three drops, pressed in as the last step of the night, and you wake up...',
			meta: '05 / 06  ·  FACE OIL',
			rating: '4.9',
			reviews: '508',
			tags: ['FACE', 'NEROLI', 'ROSEHIP'],
			price: '$52.00',
			size: '30 ml',
			batch: 'N°05',
			tagline: 'Works while\nyou sleep.',
			remaining: '40',
			theme: 'dark',
			bgLight: '#5C3A54',
			bg: '#44263D',
			bgDeep: '#2C1627',
			accent: '#9E5A32',
			bottleType: 'oil',
			bottleColor: '#B86B28',
			assetKind: 'night',
			image: '/carasol-imgs/vecteezy_elegant-spa-setup-with-brown-towels-and-brown-liquid-soap_56098741.png',
			callout: { title: 'ROSEHIP', sub: 'Wild-harvested' },
			dotColor: '#D64A32',
			amazonAffiliateLink: ''
		},
		{
			id: 'milk',
			word: 'MILK',
			title: 'Milk Cleanser Dummy',
			desc: 'A low-foam almond milk that lifts the day away and leaves the skin’s own oils where they belong. Never tight, even on sensitive skin.',
			meta: '06 / 06  ·  CLEANSER',
			rating: '4.9',
			reviews: '1,147',
			tags: ['ALMOND MILK', 'FACE', 'AM'],
			price: '$30.00',
			size: '150 ml',
			batch: 'N°06',
			tagline: 'Clean,\nnever tight.',
			remaining: '40',
			theme: 'light',
			bgLight: '#DCE6D8',
			bg: '#C2D1BC',
			bgDeep: '#A3B69C',
			accent: '#8A9E84',
			bottleType: 'pump',
			bottleColor: '#CFD8CA',
			assetKind: 'cloud',
			image: '/carasol-imgs/vecteezy_green-pump-bottle-of-organic-liquid-soap-with-lush-green-leaves_56608418.png',
			callout: { title: 'SWEET ALMOND', sub: 'Cold-pressed oil' },
			dotColor: '#C98A54',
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
	let loading = $state(!(Array.isArray(slides) && slides.length > 0));

	const DURATION = 6000;
	let activeIndex = $state(0);
	let direction = $state(1);
	let isPlaying = $state(true);
	let progress = $state(0);
	let toastMessage = $state('');
	let showToast = $state(false);
	let failedImages = $state({});
	let candidateIndices = $state({});

	let mouseX = $state(0);
	let mouseY = $state(0);
	let targetX = 0;
	let targetY = 0;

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
		} finally {
			loading = false;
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

	function addToBag() {
		toastMessage = `Added ${active.title} to bag`;
		showToast = true;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (showToast = false), 2600);
	}

	function handleBuy() {
		if (activeAffiliateUrl) {
			isPlaying = false;
			window.location.assign(activeAffiliateUrl);
			return;
		}
		toastMessage = `No Amazon link set for ${active.title} — added to bag`;
		showToast = true;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (showToast = false), 2600);
	}

	function handleMouseMove(e) {
		const cx = window.innerWidth / 2;
		const cy = window.innerHeight / 2;
		targetX = (e.clientX - cx) / cx;
		targetY = (e.clientY - cy) / cy;
	}

	function handleKeydown(e) {
		if (e.key === 'ArrowRight') next();
		else if (e.key === 'ArrowLeft') prev();
		else if (e.key === ' ') {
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

		mouseX += (targetX - mouseX) * 0.06;
		mouseY += (targetY - mouseY) * 0.06;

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
		loading = false;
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

<svelte:window onkeydown={handleKeydown} onmousemove={handleMouseMove} />

<section
	class="relative h-screen w-full overflow-hidden select-none font-sans transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] {isDark
		? 'text-[#F6F1F4]'
		: 'text-[#1C1E1B]'}"
	style="background: radial-gradient(ellipse 72% 66% at 50% 45%, {active.bgLight} 0%, {active.bg} 55%, {active.bgDeep} 100%);"
	ontouchstart={handleTouchStart}
	ontouchend={handleTouchEnd}
	aria-label="Brume Product Showcase"
>
	<!-- Editorial Film Grain Overlay -->
	<div
		class="pointer-events-none absolute inset-0 z-10 opacity-[0.035] mix-blend-multiply"
		style="background-image: url('data:image/svg+xml,%3Csvg viewBox=%270 0 200 200%27 xmlns=%27http://www.w3.org/2000/svg%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.85%27 numOctaves=%273%27 stitchTiles=%27stitch%27/%3E%3C/filter%3E%3Crect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27/%3E%3C/svg%3E');"
	></div>

	<!-- Corner Studio Crop Marks & Edge Index -->
	<div class="pointer-events-none fixed inset-4 z-30 hidden md:block">
		<span class="absolute left-0 top-0 h-3 w-3 border-l border-t {isDark ? 'border-white/25' : 'border-black/25'}"></span>
		<span class="absolute right-0 top-0 h-3 w-3 border-r border-t {isDark ? 'border-white/25' : 'border-black/25'}"></span>
		<span class="absolute bottom-0 left-0 h-3 w-3 border-b border-l {isDark ? 'border-white/25' : 'border-black/25'}"></span>
		<span class="absolute bottom-0 right-0 h-3 w-3 border-b border-r {isDark ? 'border-white/25' : 'border-black/25'}"></span>
	</div>
	
	<div class="pointer-events-none fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-1.5 lg:flex">
		{#each SLIDES as _, i}
			<span
				class="h-px transition-all duration-300 {i === activeIndex
					? isDark
						? 'w-4 bg-white/80'
						: 'w-4 bg-black/75'
					: isDark
						? 'w-2 bg-white/25'
						: 'w-2 bg-black/25'}"
			></span>
		{/each}
	</div>

	<!-- Giant Background Typography (Parallax Layer 1) -->
	<div
		class="pointer-events-none absolute inset-0 z-10 overflow-hidden"
		style="transform: translate3d({mouseX * -24}px, {mouseY * -16}px, 0); will-change: transform;"
	>
		{#key active.id}
			<div
				class="pointer-events-none absolute inset-0 flex items-center justify-center"
				in:fly={{ x: direction * 140, duration: 680, easing: cubicOut }}
				out:fly={{ x: direction * -140, duration: 460, easing: cubicOut }}
			>
				<h1
					class="bg-clip-text font-sans text-[28vw] font-black leading-none tracking-[-0.055em] text-transparent md:text-[23.5vw] {isDark
						? 'bg-gradient-to-b from-white/[0.16] via-white/[0.11] to-white/[0.03]'
						: 'bg-gradient-to-b from-black/[0.16] via-black/[0.11] to-black/[0.03]'}"
				>
					{active.word}
				</h1>
			</div>
		{/key}
	</div>

	<!-- Rotating Scalloped Batch Stamp + Dotted Leader Callout -->
	<div
		class="pointer-events-none absolute right-6 top-24 z-20 hidden items-center gap-2 md:right-12 md:top-28 md:flex"
		style="transform: translate3d({mouseX * 12}px, {mouseY * 12}px, 0);"
	>
		{#key active.id}
			<div class="flex items-center gap-2.5" in:fade={{ duration: 450, delay: 140 }}>
				<div class="text-right">
					<div class="text-[9px] font-semibold uppercase tracking-[0.18em]">{active.callout.title}</div>
					<div class="font-serif italic text-[10px] opacity-65">{active.callout.sub}</div>
				</div>
				<span class="w-8 border-t border-dotted {isDark ? 'border-white/45' : 'border-black/45'}"></span>
				<div class="relative flex h-20 w-20 items-center justify-center">
					<svg class="h-full w-full animate-[spin_28s_linear_infinite]" viewBox="0 0 100 100">
						<path
							fill={isDark ? '#F5F2F4' : '#1C1E1B'}
							d="M50,4 L58,12 L69,9 L74,20 L85,22 L85,33 L95,40 L90,50 L95,60 L85,67 L85,78 L74,80 L69,91 L58,88 L50,96 L42,88 L31,91 L26,80 L15,78 L15,67 L5,60 L10,50 L5,40 L15,33 L15,22 L26,20 L31,9 L42,12 Z"
						/>
					</svg>
					<div
						class="absolute inset-0 flex flex-col items-center justify-center text-center {isDark
							? 'text-[#1C1E1B]'
							: 'text-white'}"
					>
						<span class="text-[6px] uppercase tracking-[0.2em] opacity-70">Small Batch</span>
						<span class="text-[11px] font-semibold tracking-wider">{active.batch}</span>
						<span class="text-[6px] uppercase tracking-[0.2em] opacity-70">Edition</span>
					</div>
				</div>
			</div>
		{/key}
	</div>

	<!-- Floating Per-Slide Botanical Assets (Depth-of-Field Parallax Layer 2) -->
	<div
		class="pointer-events-none absolute inset-0 z-20 overflow-hidden"
		style="transform: translate3d({mouseX * 32}px, {mouseY * 24}px, 0); will-change: transform;"
	>
		{#key active.id}
			<div
				class="pointer-events-none absolute inset-0"
				in:fly={{ x: direction * 190, y: -16, duration: 720, easing: cubicOut }}
				out:fly={{ x: direction * -190, y: 16, duration: 460, easing: cubicOut }}
			>
				{#if active.assetKind === 'jasmine'}
					<svg class="animate-float-delayed absolute -left-8 top-[33%] h-32 w-32 blur-[3px] opacity-90 drop-shadow-xl md:h-40 md:w-40" viewBox="0 0 120 120">
						<path d="M58 66 L52 96" stroke="#6F8C3B" stroke-width="4" stroke-linecap="round" />
						<g transform="translate(60 56)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-24" rx="11" ry="25" fill="#FBF9F5" transform="rotate({deg})" />
							{/each}
							<circle r="6" fill="#C9A238" />
						</g>
					</svg>
					<svg class="animate-float-slow absolute left-[9%] top-[13%] h-24 w-24 drop-shadow-xl md:h-28 md:w-28" viewBox="0 0 120 120">
						<path d="M62 68 L68 98" stroke="#6F8C3B" stroke-width="3.5" stroke-linecap="round" />
						<g transform="translate(60 56) rotate(-14)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-23" rx="10.5" ry="23" fill="#FFFFFF" transform="rotate({deg})" />
							{/each}
							<circle r="5.5" fill="#C9A238" />
						</g>
					</svg>
					<svg class="animate-float-delayed absolute left-[22%] top-[5%] h-20 w-20 blur-[0.6px] drop-shadow-lg md:h-24 md:w-24" viewBox="0 0 120 120">
						<path d="M58 68 L52 94" stroke="#6F8C3B" stroke-width="3.2" stroke-linecap="round" />
						<g transform="translate(60 56) rotate(22)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-22" rx="10" ry="22" fill="#FAF8F4" transform="rotate({deg})" />
							{/each}
							<circle r="5" fill="#C9A238" />
						</g>
					</svg>
					<svg class="animate-float-slow absolute left-[30%] top-[29%] h-12 w-12 drop-shadow-md" viewBox="0 0 80 80">
						<circle cx="40" cy="40" r="24" fill="#F8F3E6" />
						<path d="M24 44 C26 26, 52 24, 56 42 C58 52, 42 58, 34 48 C30 42, 40 34, 46 40" fill="none" stroke="#DFD0B5" stroke-width="3.5" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-delayed absolute left-[56%] top-[10%] h-12 w-12 blur-[0.5px] drop-shadow-md" viewBox="0 0 80 80">
						<circle cx="40" cy="40" r="22" fill="#F8F3E6" />
						<path d="M26 42 C30 28, 50 28, 54 42 C50 52, 34 52, 32 42" fill="none" stroke="#DFD0B5" stroke-width="3" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-slow absolute right-[29%] top-[14%] h-20 w-20 drop-shadow-lg md:h-24 md:w-24" viewBox="0 0 120 120">
						<path d="M58 68 L52 94" stroke="#6F8C3B" stroke-width="3.2" stroke-linecap="round" />
						<g transform="translate(60 56) rotate(12)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-21" rx="9.5" ry="21" fill="#FFFFFF" transform="rotate({deg})" />
							{/each}
							<circle r="5" fill="#C9A238" />
						</g>
					</svg>
					<svg class="animate-float-delayed absolute right-[13%] top-[39%] h-28 w-28 blur-[1.2px] drop-shadow-xl md:h-36 md:w-36" viewBox="0 0 120 120">
						<circle cx="60" cy="64" r="42" fill="#F7F1E2" />
						<path d="M26 66 C28 38, 66 24, 86 48 C98 64, 84 92, 58 94 C38 96, 28 78, 42 64 C52 54, 72 60, 68 74" fill="none" stroke="#E0CFAF" stroke-width="5.5" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-slow absolute bottom-[19%] right-[24%] h-16 w-16 drop-shadow-md md:h-20 md:w-20" viewBox="0 0 120 120">
						<path d="M56 68 L48 92" stroke="#6F8C3B" stroke-width="3.2" stroke-linecap="round" />
						<g transform="translate(60 56) rotate(-25)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-21" rx="9.5" ry="21" fill="#FFFFFF" transform="rotate({deg})" />
							{/each}
							<circle r="5" fill="#C9A238" />
						</g>
					</svg>
				{:else if active.assetKind === 'dew'}
					<svg class="animate-float-delayed absolute -left-14 top-[28%] h-40 w-40 blur-[4px] opacity-85 drop-shadow-2xl md:h-52 md:w-52" viewBox="0 0 120 120">
						<defs>
							<radialGradient id="dew-oil-{active.id}" cx="36%" cy="30%" r="68%">
								<stop offset="0%" stop-color="#FFFBE8" stop-opacity="0.96" />
								<stop offset="38%" stop-color="#F2D16B" stop-opacity="0.82" />
								<stop offset="78%" stop-color="#C99622" stop-opacity="0.78" />
								<stop offset="100%" stop-color="#7B5408" stop-opacity="0.92" />
							</radialGradient>
						</defs>
						<circle cx="60" cy="60" r="48" fill="url(#dew-oil-{active.id})" />
						<ellipse cx="42" cy="34" rx="18" ry="10" transform="rotate(-28 42 34)" fill="#FFFFFF" opacity="0.72" />
					</svg>
					<svg class="animate-float-slow absolute left-[9%] top-[12%] h-24 w-24 drop-shadow-xl md:h-28 md:w-28" viewBox="0 0 120 120">
						<circle cx="60" cy="60" r="46" fill="url(#dew-oil-{active.id})" />
						<ellipse cx="42" cy="35" rx="15" ry="8" transform="rotate(-28 42 35)" fill="#FFFFFF" opacity="0.82" />
					</svg>
					<svg class="animate-float-delayed absolute left-[18%] top-[5%] h-16 w-16 blur-[0.8px] opacity-90 drop-shadow-lg md:h-20 md:w-20" viewBox="0 0 120 120">
						<circle cx="60" cy="60" r="46" fill="url(#dew-oil-{active.id})" />
						<ellipse cx="44" cy="36" rx="14" ry="7" transform="rotate(-26 44 36)" fill="#FFFFFF" opacity="0.7" />
					</svg>
					<svg class="animate-float-slow absolute left-[28%] top-[29%] h-12 w-12 opacity-90 drop-shadow-md md:h-14 md:w-14" viewBox="0 0 80 80" fill="none">
						<path d="M22 62 Q42 42 60 18 M30 52 L22 36 M38 45 L32 24 M46 37 L44 16 M42 42 L62 40 M50 32 L68 28" stroke="#5E7A37" stroke-width="3.2" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-delayed absolute left-[53%] top-[4%] h-12 w-12 opacity-85 drop-shadow-sm md:h-14 md:w-14" viewBox="0 0 80 80" fill="none">
						<path d="M18 58 Q40 40 62 22 M30 48 L24 30 M42 40 L38 18 M48 36 L64 38" stroke="#5E7A37" stroke-width="3" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-slow absolute right-[30%] top-[11%] h-16 w-16 drop-shadow-xl md:h-20 md:w-20" viewBox="0 0 120 120">
						<circle cx="60" cy="60" r="46" fill="url(#dew-oil-{active.id})" />
						<ellipse cx="42" cy="34" rx="14" ry="8" transform="rotate(-28 42 34)" fill="#FFFFFF" opacity="0.85" />
					</svg>
					<svg class="animate-float-delayed absolute right-[13%] top-[38%] h-24 w-24 blur-[1.8px] opacity-85 drop-shadow-lg md:h-32 md:w-32" viewBox="0 0 120 120" fill="none">
						<path d="M24 98 Q60 66 96 26 M40 82 L28 54 M52 70 L46 38 M66 56 L68 24 M58 64 L92 60 M70 50 L102 44" stroke="#597532" stroke-width="5" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-slow absolute bottom-[21%] right-[26%] h-14 w-14 drop-shadow-lg md:h-16 md:w-16" viewBox="0 0 120 120">
						<circle cx="60" cy="60" r="46" fill="url(#dew-oil-{active.id})" />
						<ellipse cx="44" cy="35" rx="13" ry="7" transform="rotate(-26 44 35)" fill="#FFFFFF" opacity="0.8" />
					</svg>
				{:else if active.assetKind === 'cloud'}
					<svg class="animate-float-delayed absolute -left-10 top-[30%] h-32 w-32 blur-[3.5px] opacity-90 drop-shadow-xl md:h-40 md:w-40" viewBox="0 0 120 120">
						<ellipse cx="48" cy="54" rx="24" ry="13" transform="rotate(-22 48 54)" fill="#D9BC90" />
						<ellipse cx="74" cy="48" rx="22" ry="12" transform="rotate(18 74 48)" fill="#E4CBA3" />
						<ellipse cx="62" cy="72" rx="26" ry="14" transform="rotate(-8 62 72)" fill="#C5A372" />
					</svg>
					<svg class="animate-float-slow absolute left-[9%] top-[14%] h-24 w-24 drop-shadow-xl md:h-28 md:w-28" viewBox="0 0 120 120">
						<ellipse cx="46" cy="52" rx="21" ry="11" transform="rotate(-26 46 52)" fill="#E3C79B" />
						<ellipse cx="72" cy="46" rx="20" ry="11" transform="rotate(20 72 46)" fill="#CFAF80" />
						<ellipse cx="60" cy="70" rx="23" ry="12" transform="rotate(-6 60 70)" fill="#DFC194" />
					</svg>
					<svg class="animate-float-delayed absolute left-[21%] top-[4%] h-20 w-20 blur-[0.7px] drop-shadow-lg md:h-24 md:w-24" viewBox="0 0 120 120">
						<ellipse cx="56" cy="56" rx="24" ry="12" transform="rotate(14 56 56)" fill="#DEC094" />
						<ellipse cx="66" cy="70" rx="19" ry="10" transform="rotate(-18 66 70)" fill="#C7A676" />
					</svg>
					<svg class="animate-float-slow absolute left-[30%] top-[29%] h-12 w-12 drop-shadow-md" viewBox="0 0 80 80">
						<circle cx="40" cy="42" r="21" fill="#F6F3EE" />
						<path d="M24 44 C26 30, 50 28, 54 42 C50 52, 34 52, 32 42" fill="none" stroke="#DFD9CE" stroke-width="3.2" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-delayed absolute left-[56%] top-[10%] h-12 w-12 drop-shadow-md" viewBox="0 0 80 80">
						<circle cx="40" cy="42" r="20" fill="#F7F4EF" />
						<path d="M26 42 C32 28, 50 30, 52 44" fill="none" stroke="#DFD9CE" stroke-width="3" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-slow absolute right-[29%] top-[13%] h-20 w-20 drop-shadow-lg md:h-24 md:w-24" viewBox="0 0 120 120">
						<ellipse cx="54" cy="54" rx="22" ry="11" transform="rotate(-16 54 54)" fill="#E2C59A" />
						<ellipse cx="68" cy="68" rx="18" ry="10" transform="rotate(24 68 68)" fill="#C7A676" />
					</svg>
					<svg class="animate-float-delayed absolute right-[12%] top-[39%] h-28 w-28 blur-[1px] drop-shadow-xl md:h-36 md:w-36" viewBox="0 0 120 120">
						<path d="M62 24 C74 36, 98 54, 96 74 C94 94, 72 104, 52 98 C34 92, 26 72, 38 58 C48 46, 70 50, 74 66" fill="#F8F5F0" stroke="#DFD8CC" stroke-width="4" stroke-linecap="round" />
					</svg>
					<svg class="animate-float-slow absolute bottom-[21%] right-[24%] h-16 w-16 drop-shadow-md md:h-20 md:w-20" viewBox="0 0 120 120">
						<ellipse cx="58" cy="58" rx="22" ry="11" transform="rotate(12 58 58)" fill="#D8B88A" />
					</svg>
				{:else if active.assetKind === 'rose'}
					<svg class="animate-float-delayed absolute -left-10 top-[31%] h-32 w-32 blur-[3.5px] opacity-90 drop-shadow-xl md:h-40 md:w-40" viewBox="0 0 120 120">
						<path d="M60 16 C92 26 106 62 86 94 C68 112 36 104 26 76 C18 52 32 22 60 16 Z" fill="#F5D3DC" />
					</svg>
					<svg class="animate-float-slow absolute left-[14%] top-[13%] h-24 w-24 drop-shadow-xl md:h-28 md:w-28" viewBox="0 0 120 120">
						<path d="M58 16 C88 24 102 58 84 88 C66 106 38 98 28 74 C20 52 34 22 58 16 Z" fill="#F7DCE3" />
						<path d="M58 24 C74 40 76 68 60 92" stroke="#DFA8B8" stroke-width="2.2" fill="none" opacity="0.6" />
					</svg>
					<svg class="animate-float-delayed absolute left-[21%] top-[4%] h-20 w-20 blur-[1.2px] drop-shadow-lg md:h-24 md:w-24" viewBox="0 0 120 120">
						<path d="M60 18 C88 26 98 56 80 84 C64 102 36 94 28 70 C22 48 34 24 60 18 Z" fill="#F4CCD7" />
					</svg>
					<svg class="animate-float-slow absolute left-[30%] top-[29%] h-14 w-14 opacity-85" viewBox="0 0 100 100">
						<circle cx="48" cy="52" r="11" fill="#FFFFFF" opacity="0.65" />
						<circle cx="66" cy="40" r="6" fill="#FFFFFF" opacity="0.55" />
						<circle cx="38" cy="68" r="5" fill="#FFFFFF" opacity="0.45" />
					</svg>
					<svg class="animate-float-delayed absolute left-[55%] top-[9%] h-14 w-14 opacity-80" viewBox="0 0 100 100">
						<circle cx="52" cy="48" r="8" fill="#FFFFFF" opacity="0.6" />
						<circle cx="64" cy="34" r="5" fill="#FFFFFF" opacity="0.5" />
					</svg>
					<svg class="animate-float-slow absolute right-[30%] top-[13%] h-20 w-20 drop-shadow-lg md:h-24 md:w-24" viewBox="0 0 120 120">
						<path d="M58 20 C86 28 96 56 78 84 C62 100 36 94 28 70 C22 48 34 26 58 20 Z" fill="#F8E2E8" />
					</svg>
					<svg class="animate-float-delayed absolute right-[13%] top-[36%] h-28 w-28 blur-[1px] opacity-85 md:h-36 md:w-36" viewBox="0 0 120 120">
						<circle cx="54" cy="62" r="20" fill="#FFFFFF" opacity="0.58" />
						<circle cx="78" cy="44" r="12" fill="#FFFFFF" opacity="0.48" />
						<circle cx="84" cy="76" r="14" fill="#FFFFFF" opacity="0.42" />
						<circle cx="34" cy="82" r="9" fill="#FFFFFF" opacity="0.38" />
					</svg>
					<svg class="animate-float-slow absolute bottom-[21%] right-[25%] h-16 w-16 drop-shadow-md md:h-20 md:w-20" viewBox="0 0 120 120">
						<path d="M60 22 C84 30 94 56 78 80 C64 96 40 90 32 68 C26 48 38 28 60 22 Z" fill="#F5D7DF" />
					</svg>
				{:else if active.assetKind === 'night'}
					<svg class="animate-float-delayed absolute -left-8 top-[32%] h-32 w-32 blur-[3px] opacity-90 drop-shadow-2xl md:h-40 md:w-40" viewBox="0 0 120 120">
						<path d="M30 86 Q60 60 88 30" stroke="#5A7534" stroke-width="4" stroke-linecap="round" fill="none" />
						<ellipse cx="46" cy="52" rx="14" ry="18" transform="rotate(-24 46 52)" fill="#D64933" />
						<ellipse cx="72" cy="68" rx="12" ry="16" transform="rotate(18 72 68)" fill="#B83422" />
					</svg>
					<svg class="animate-float-slow absolute left-[10%] top-[13%] h-24 w-24 drop-shadow-xl md:h-28 md:w-28" viewBox="0 0 120 120">
						<path d="M26 88 Q62 56 92 26" stroke="#5F7B38" stroke-width="3.5" stroke-linecap="round" fill="none" />
						<ellipse cx="44" cy="54" rx="12" ry="16" transform="rotate(-20 44 54)" fill="#DC5138" />
						<ellipse cx="68" cy="42" rx="11" ry="15" transform="rotate(12 68 42)" fill="#C63D26" />
						<ellipse cx="68" cy="70" rx="10" ry="14" transform="rotate(28 68 70)" fill="#B4331F" />
					</svg>
					<svg class="animate-float-delayed absolute left-[23%] top-[4%] h-20 w-20 blur-[0.7px] drop-shadow-lg md:h-24 md:w-24" viewBox="0 0 120 120">
						<ellipse cx="52" cy="58" rx="13" ry="17" transform="rotate(-15 52 58)" fill="#D94D35" />
						<ellipse cx="72" cy="48" rx="11" ry="14" transform="rotate(22 72 48)" fill="#B83623" />
					</svg>
					<svg class="animate-float-slow absolute left-[30%] top-[29%] h-14 w-14 drop-shadow-md" viewBox="0 0 100 100">
						<g transform="translate(50 50)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-18" rx="7" ry="17" fill="#FAF7F2" transform="rotate({deg})" />
							{/each}
							<circle r="4.5" fill="#D5A63B" />
						</g>
					</svg>
					<svg class="animate-float-delayed absolute left-[56%] top-[10%] h-14 w-14 drop-shadow-md" viewBox="0 0 100 100">
						<g transform="translate(50 50) rotate(24)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-17" rx="7" ry="16" fill="#FAF7F2" transform="rotate({deg})" />
							{/each}
							<circle r="4.5" fill="#D5A63B" />
						</g>
					</svg>
					<svg class="animate-float-slow absolute right-[29%] top-[13%] h-20 w-20 drop-shadow-lg md:h-24 md:w-24" viewBox="0 0 120 120">
						<ellipse cx="48" cy="56" rx="12" ry="16" transform="rotate(-18 48 56)" fill="#DC5138" />
						<ellipse cx="70" cy="64" rx="10" ry="14" transform="rotate(20 70 64)" fill="#B63522" />
					</svg>
					<svg class="animate-float-delayed absolute right-[13%] top-[38%] h-28 w-28 blur-[1.2px] drop-shadow-xl md:h-36 md:w-36" viewBox="0 0 120 120">
						<ellipse cx="38" cy="66" rx="18" ry="10" transform="rotate(-35 38 66)" fill="#5E7B38" />
						<g transform="translate(68 52) rotate(10)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-22" rx="9" ry="21" fill="#FAF7F2" transform="rotate({deg})" />
							{/each}
							<circle r="5.5" fill="#D5A63B" />
						</g>
						<g transform="translate(46 78) rotate(-22)">
							{#each [0, 72, 144, 216, 288] as deg}
								<ellipse cx="0" cy="-16" rx="7" ry="15" fill="#F2ECE4" transform="rotate({deg})" />
							{/each}
							<circle r="4" fill="#D5A63B" />
						</g>
					</svg>
					<svg class="animate-float-slow absolute bottom-[21%] right-[24%] h-16 w-16 drop-shadow-md md:h-20 md:w-20" viewBox="0 0 120 120">
						<ellipse cx="56" cy="56" rx="12" ry="15" transform="rotate(14 56 56)" fill="#D64933" />
						<ellipse cx="72" cy="68" rx="9" ry="12" transform="rotate(-12 72 68)" fill="#A82D1B" />
					</svg>
				{/if}
			</div>
		{/key}
	</div>

	<!-- Center Product Stage (Parallax Layer 3 + Studio Lighting) -->
	<div
		class="pointer-events-none absolute inset-0 z-20 overflow-hidden"
		style="transform: translate3d({mouseX * 16}px, {mouseY * 12}px, 0); will-change: transform;"
	>
		{#key active.id}
			<div
				class="pointer-events-none absolute inset-0 flex items-center justify-center"
				in:fly={{ x: direction * 110, duration: 650, easing: cubicOut }}
				out:fly={{ x: direction * -110, duration: 420, easing: cubicOut }}
			>
				<div class="product-motion-stage relative flex flex-col items-center" style="will-change: transform;">
					<!-- Studio rim / key-light halo behind the product -->
					<div
						class="product-rim-light absolute -inset-x-16 -inset-y-10 z-0 rounded-full blur-3xl"
						style="background: radial-gradient(circle at 35% 24%, {isDark ? 'rgba(255,244,232,0.28)' : 'rgba(255,255,255,0.72)'} 0%, {active.bgLight}44 45%, transparent 74%);"
					></div>

					<!-- Warm bounce light rising from the batch accent -->
					<div
						class="product-bounce-light absolute -bottom-8 z-0 h-24 w-64 rounded-full blur-2xl"
						style="background: radial-gradient(ellipse at center, {active.accent}66 0%, transparent 72%);"
					></div>

					<!-- Contact shadow breathes inversely as the bottle lifts -->
					<div class="product-shadow-breath absolute -bottom-6 z-0 h-10 w-44 rounded-[100%] bg-black/25 blur-xl"></div>

					<div class="product-float-bob relative z-10 flex items-center justify-center">
						{#if active.image && !failedImages[active.id]}
							<div class="product-sheen-wrap relative overflow-visible">
								<img
									src={active.image}
									alt="{active.title} ({active.size})"
									onerror={() => markImageFailed(active.id)}
									class="h-auto  sm:mt-0 -mt-32 w-auto object-contain {isDark
										? 'mix-blend-normal brightness-105 contrast-105'
										: 'mix-blend-multiply'}"
								/>
								<div
									class="product-light-sweep pointer-events-none absolute inset-0 {isDark
										? 'mix-blend-screen opacity-35'
										: 'mix-blend-soft-light opacity-45'}"
									style="background: linear-gradient(115deg, transparent 34%, rgba(255,252,245,0.7) 50%, transparent 66%);"
								></div>
							</div>
						{:else}
							<svg class="h-[48vh] max-h-[435px] w-auto drop-shadow-2xl" viewBox="0 0 220 420" fill="none">
								<defs>
									<linearGradient id="bottleGrad-{active.id}" x1="0%" y1="0%" x2="100%" y2="0%">
										<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.65" />
										<stop offset="28%" stop-color={active.bottleColor} />
										<stop offset="74%" stop-color={active.accent} stop-opacity="0.6" />
										<stop offset="100%" stop-color="#1C1E1B" stop-opacity="0.32" />
									</linearGradient>
									<radialGradient id="studioKey-{active.id}" cx="28%" cy="18%" r="75%">
										<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.55" />
										<stop offset="60%" stop-color="#FFFFFF" stop-opacity="0" />
									</radialGradient>
								</defs>

								{#if active.bottleType === 'pump'}
									<path d="M72 58 H118 V74 H82 L68 78 L66 66 Z" fill="#EFECE6" />
									<rect x="96" y="74" width="28" height="32" rx="4" fill="#E3DFD7" />
									<rect x="86" y="106" width="48" height="24" rx="5" fill="#F2EFEA" />
									<rect x="52" y="130" width="116" height="248" rx="28" fill="url(#bottleGrad-{active.id})" />
									<rect x="52" y="130" width="116" height="248" rx="28" fill="url(#studioKey-{active.id})" />
								{:else if active.bottleType === 'spray'}
									<rect x="86" y="68" width="48" height="44" rx="6" fill="#C7A65B" />
									<rect x="78" y="112" width="64" height="18" rx="4" fill="#DFDBD2" />
									<rect x="58" y="130" width="104" height="248" rx="24" fill="url(#bottleGrad-{active.id})" />
									<rect x="58" y="130" width="104" height="248" rx="24" fill="url(#studioKey-{active.id})" />
								{:else if active.bottleType === 'jar'}
									<rect x="44" y="176" width="132" height="36" rx="8" fill="#E6E1D8" />
									<rect x="40" y="212" width="140" height="154" rx="26" fill="url(#bottleGrad-{active.id})" />
									<rect x="40" y="212" width="140" height="154" rx="26" fill="url(#studioKey-{active.id})" />
								{:else if active.bottleType === 'dropper'}
									<path d="M110 56 C98 56 92 70 92 92 H128 C128 70 122 56 110 56 Z" fill="#CFA6A0" />
									<rect x="84" y="92" width="52" height="24" rx="4" fill="#C7A65B" />
									<rect x="64" y="116" width="92" height="260" rx="26" fill="url(#bottleGrad-{active.id})" />
									<rect x="64" y="116" width="92" height="260" rx="26" fill="url(#studioKey-{active.id})" />
								{:else if active.bottleType === 'oil'}
									<rect x="78" y="66" width="64" height="58" rx="8" fill="#1C1D20" />
									<path d="M84 124 H136 L160 176 V362 C160 374 150 382 138 382 H82 C70 382 60 374 60 362 V176 Z" fill="url(#bottleGrad-{active.id})" />
									<path d="M84 124 H136 L160 176 V362 C160 374 150 382 138 382 H82 C70 382 60 374 60 362 V176 Z" fill="url(#studioKey-{active.id})" />
								{:else}
									<rect x="54" y="346" width="112" height="30" rx="4" fill="#B69956" />
									<path d="M52 120 H168 L152 346 H68 Z" fill="url(#bottleGrad-{active.id})" />
									<path d="M52 120 H168 L152 346 H68 Z" fill="url(#studioKey-{active.id})" />
									<rect x="50" y="106" width="120" height="16" rx="2" fill="#E3DFD7" />
								{/if}

								<rect
									x={active.bottleType === 'jar' ? 54 : 68}
									y={active.bottleType === 'jar' ? 248 : 204}
									width={active.bottleType === 'jar' ? 112 : 84}
									height="74"
									rx="2"
									fill="#F6F2EA"
									opacity="0.94"
								/>
								<text
									x="110"
									y={active.bottleType === 'jar' ? 281 : 237}
									text-anchor="middle"
									font-family="Georgia, serif"
									font-size="11.5"
									letter-spacing="2.2"
									fill="#1C1E1B"
								>
									BRUME
								</text>
								<text
									x="110"
									y={active.bottleType === 'jar' ? 299 : 255}
									text-anchor="middle"
									font-family="sans-serif"
									font-size="7.5"
									letter-spacing="0.8"
									fill="#1C1E1B"
									opacity="0.65"
								>
									{active.title} · {active.size}
								</text>
							</svg>
						{/if}
					</div>
				</div>
			</div>
		{/key}
	</div>

	<!-- Bottom Left Product Editorial Card -->
	<div class="absolute bottom-20 left-6 z-30 max-w-xs md:bottom-12 md:left-10">
		{#key active.id}
			<div class="space-y-2.5" in:fly={{ y: 18, duration: 550, delay: 90, easing: cubicOut }}>
				<div class="text-[9px] font-medium uppercase tracking-[0.22em] opacity-60">
					— {active.meta}
				</div>
				<h2 class="font-serif text-3xl leading-tight tracking-tight md:text-4xl">
					{active.title}
				</h2>
				<p class="text-xs leading-relaxed opacity-75">
					{active.desc}
				</p>

				<div class="flex items-center gap-1.5 text-[10px] font-medium opacity-75">
					<span>{active.rating}</span>
					<span class="tracking-widest">★★★★★</span>
					<span class="opacity-65">· {active.reviews} REVIEWS</span>
				</div>

				<div class="flex flex-wrap gap-1.5 pt-0.5">
					{#each active.tags as tag}
						<span
							class="rounded-full border px-2.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] opacity-80 {isDark
								? 'border-white/20'
								: 'border-black/15'}"
						>
							{tag}
						</span>
					{/each}
				</div>

				<div class="flex items-center gap-3 pt-2">
					<div class="flex items-baseline gap-1.5">
						<span class="text-lg font-semibold tracking-tight">₹ {active.price}</span>
						<span class="text-[10px] opacity-55">{active.size}</span>
					</div>
					<!-- Buy control snippet (place where your Buy button lives inside Carousel.svelte) -->
						{#if activeAffiliateUrl}
							<a
								href={activeAffiliateUrl}
								target="_blank"
								rel="noopener noreferrer nofollow sponsored"
								onclick={() => {
									isPlaying = false;
								}}
								class="group flex cursor-pointer items-center gap-2 rounded-full px-5 py-2 text-[11px] font-medium transition hover:scale-[1.03] active:scale-[0.98] {isDark
									? 'bg-white text-[#1C1E1B]'
									: 'bg-[#1C1E1B] text-white'}"
							>
								<span>Buy</span>
								<span
									class="inline-flex h-4 w-4 items-center justify-center rounded-full text-[12px] transition-transform group-hover:rotate-90 {isDark
										? 'bg-[#1C1E1B] text-white'
										: 'bg-white text-[#1C1E1B]'}"
								>
									&gt;
								</span>
							</a>
						{:else}
							<button
								type="button"
								onclick={handleBuy}
								class="group flex cursor-pointer items-center gap-2 rounded-full px-5 py-2 text-[11px] font-medium transition hover:scale-[1.03] active:scale-[0.98] {isDark
									? 'bg-white text-[#1C1E1B]'
									: 'bg-[#1C1E1B] text-white'}"
							>
								<span>Buy</span>
								<span
									class="inline-flex h-4 w-4 items-center justify-center rounded-full text-[12px] transition-transform group-hover:rotate-90 {isDark
										? 'bg-[#1C1E1B] text-white'
										: 'bg-white text-[#1C1E1B]'}"
								>
									&gt;
								</span>
							</button>
						{/if}
					
				</div>

				<!-- <div class="pt-0.5 text-[8.5px] font-medium uppercase tracking-[0.18em] opacity-50">
					Free shipping over $50 · 30-day returns
				</div> -->
			</div>
		{/key}
	</div>

	<!-- Bottom Right Batch Counter -->
	<div class="absolute bottom-20 right-6 z-30 hidden text-right md:bottom-12 md:right-10 md:block">
		{#key active.id}
			<div in:fly={{ y: 16, duration: 550, delay: 120, easing: cubicOut }}>
				<div class="whitespace-pre-line text-xs font-medium leading-tight opacity-85">{active.tagline}</div>
				<div class="mt-3 text-[9px] uppercase tracking-[0.2em] opacity-55">Today's Batch</div>
				<div class="font-serif text-3xl leading-none">
					{active.remaining}<span class="ml-1 font-sans text-[10px] opacity-50">left</span>
				</div>
			</div>
		{/key}
	</div>

	<!-- Bottom Center Floating Controls Pill -->
	<div class="absolute bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/25 bg-black/25 px-3 py-1.5 text-white shadow-lg backdrop-blur-md">
		<button
			onclick={prev}
			class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-xs transition hover:bg-white/15"
			aria-label="Previous slide"
		>
			←
		</button>

		<div class="flex items-center gap-1.5 px-1">
			{#each SLIDES as slide, i}
				<button
					onclick={() => goTo(i)}
					class="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-all duration-300 hover:scale-105 {i === activeIndex
						? 'border border-white/90 p-0.5'
						: 'border border-transparent opacity-80 hover:opacity-100'}"
					aria-label="Go to {slide.title}"
				>
					<span
						class="flex h-full w-full items-center justify-center overflow-hidden rounded-full shadow-inner"
						style="background-color: {slide.bg};"
					>
						{#if slide.image && !failedImages[slide.id]}
							<img
								src={slide.image}
								alt={slide.title}
								onerror={() => markImageFailed(slide.id)}
								class="h-full w-full object-contain p-1 {slide.theme === 'dark' ? '' : 'mix-blend-multiply'}"
							/>
						{:else}
							<svg class="h-[88%] w-auto translate-y-0.5" viewBox="0 0 220 420" fill="none">
								{#if slide.bottleType === 'pump'}
									<path d="M72 58 H118 V74 H82 L68 78 L66 66 Z" fill="#EFECE6" />
									<rect x="96" y="74" width="28" height="32" rx="4" fill="#E3DFD7" />
									<rect x="86" y="106" width="48" height="24" rx="5" fill="#F2EFEA" />
									<rect x="52" y="130" width="116" height="248" rx="28" fill={slide.bottleColor} />
								{:else if slide.bottleType === 'spray'}
									<rect x="86" y="68" width="48" height="44" rx="6" fill="#C7A65B" />
									<rect x="78" y="112" width="64" height="18" rx="4" fill="#DFDBD2" />
									<rect x="58" y="130" width="104" height="248" rx="24" fill={slide.bottleColor} />
								{:else if slide.bottleType === 'jar'}
									<rect x="44" y="176" width="132" height="36" rx="8" fill="#E6E1D8" />
									<rect x="40" y="212" width="140" height="154" rx="26" fill={slide.bottleColor} />
								{:else if slide.bottleType === 'dropper'}
									<path d="M110 56 C98 56 92 70 92 92 H128 C128 70 122 56 110 56 Z" fill="#CFA6A0" />
									<rect x="84" y="92" width="52" height="24" rx="4" fill="#C7A65B" />
									<rect x="64" y="116" width="92" height="260" rx="26" fill={slide.bottleColor} />
								{:else if slide.bottleType === 'oil'}
									<rect x="78" y="66" width="64" height="58" rx="8" fill="#1C1D20" />
									<path d="M84 124 H136 L160 176 V362 C160 374 150 382 138 382 H82 C70 382 60 374 60 362 V176 Z" fill={slide.bottleColor} />
								{:else}
									<rect x="54" y="346" width="112" height="30" rx="4" fill="#B69956" />
									<path d="M52 120 H168 L152 346 H68 Z" fill={slide.bottleColor} />
									<rect x="50" y="106" width="120" height="16" rx="2" fill="#E3DFD7" />
								{/if}
							</svg>
						{/if}
					</span>
				</button>
			{/each}
		</div>

		<button
			onclick={next}
			class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-xs transition hover:bg-white/15"
			aria-label="Next slide"
		>
			→
		</button>

		<span class="mx-1 h-4 w-px bg-white/20"></span>

		<span class="min-w-[42px] text-center text-[10px] font-medium tabular-nums opacity-85">
			0{activeIndex + 1} / 0{SLIDES.length}
		</span>

		<button
			onclick={togglePlay}
			class="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/15"
			aria-label={isPlaying ? 'Pause autoplay' : 'Play autoplay'}
		>
			<svg class="h-8 w-8 -rotate-90" viewBox="0 0 28 28">
				<circle cx="14" cy="14" r="11" stroke="rgba(255,255,255,0.25)" stroke-width="1.5" fill="none" />
				<circle
					cx="14"
					cy="14"
					r="11"
					stroke="#FFFFFF"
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

	{#if showToast}
		<div
			class="fixed right-6 top-20 z-50 rounded-full px-5 py-2.5 text-xs font-medium shadow-lg {isDark
				? 'bg-white text-[#1C1E1B]'
				: 'bg-[#1C1E1B] text-white'}"
			in:fly={{ y: -12, duration: 300 }}
		>
			{toastMessage}
		</div>
	{/if}
</section>

<style>
	@keyframes floatSlow {
		0%, 100% {
			transform: translateY(0px) rotate(0deg);
		}
		50% {
			transform: translateY(-14px) rotate(4deg);
		}
	}

	@keyframes floatDelayed {
		0%, 100% {
			transform: translateY(0px) rotate(0deg);
		}
		50% {
			transform: translateY(12px) rotate(-5deg);
		}
	}

	.animate-float-slow {
		animation: floatSlow 6s ease-in-out infinite;
	}

	.animate-float-delayed {
		animation: floatDelayed 7s ease-in-out infinite;
	}

	@keyframes productFloatBob {
		0%,
		100% {
			transform: translate3d(0, 0px, 0) rotate(-1.05deg);
		}
		50% {
			transform: translate3d(0, -17px, 0) rotate(1.15deg);
		}
	}

	@keyframes productShadowBreath {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.29;
		}
		50% {
			transform: scale(0.79);
			opacity: 0.12;
		}
	}

	.product-float-bob {
		animation: productFloatBob 8.2s ease-in-out infinite;
		will-change: transform;
	}

	.product-shadow-breath {
		animation: productShadowBreath 8.2s ease-in-out infinite;
		transform-origin: center;
		will-change: transform, opacity;
	}

	/* Softly feather the image wrapper so the photo border never snaps */
	.product-sheen-wrap {
	-webkit-mask-image: none;
	mask-image: none;
}

@media (min-width: 640px) {
	.product-sheen-wrap {
		-webkit-mask-image: radial-gradient(
			ellipse 92% 94% at 50% 50%,
			#000 72%,
			rgba(0, 0, 0, 0.75) 88%,
			transparent 100%
		);
		mask-image: radial-gradient(
			ellipse 92% 94% at 50% 50%,
			#000 72%,
			rgba(0, 0, 0, 0.75) 88%,
			transparent 100%
		);
	}
}

	@keyframes studioRimPulse {
		0%,
		100% {
			transform: scale(0.95) translate3d(0, 0, 0);
			opacity: 0.72;
		}
		50% {
			transform: scale(1.09) translate3d(8px, -8px, 0);
			opacity: 1;
		}
	}

	@keyframes studioSweep {
		0% {
			transform: translate3d(-145%, 0, 0) skewX(-16deg);
			opacity: 0;
		}
		16% {
			opacity: 0.7;
		}
		50% {
			transform: translate3d(155%, 0, 0) skewX(-16deg);
			opacity: 0;
		}
		100% {
			transform: translate3d(155%, 0, 0) skewX(-16deg);
			opacity: 0;
		}
	}

	.product-rim-light {
		animation: studioRimPulse 9.2s ease-in-out infinite;
		will-change: transform, opacity;
	}

	.product-bounce-light {
		animation: productShadowBreath 8.2s ease-in-out infinite;
		will-change: transform, opacity;
	}

	/* Feather the sweep itself on all sides so it reads as soft light, never a box */
	.product-light-sweep {
		top: 6%;
		bottom: 6%;
		width: 90%;
		border-radius: 9999px;
		background: linear-gradient(
			115deg,
			transparent 0%,
			rgba(255, 252, 245, 0.04) 28%,
			rgba(255, 252, 245, 0.55) 50%,
			rgba(255, 252, 245, 0.04) 72%,
			transparent 100%
		);
		filter: blur(14px);
		-webkit-mask-image:
			linear-gradient(to right, transparent 0%, #000 22%, #000 78%, transparent 100%),
			linear-gradient(to bottom, transparent 0%, #000 20%, #000 80%, transparent 100%);
		-webkit-mask-composite: source-in;
		mask-image:
			linear-gradient(to right, transparent 0%, #000 22%, #000 78%, transparent 100%),
			linear-gradient(to bottom, transparent 0%, #000 20%, #000 80%, transparent 100%);
		mask-composite: intersect;
		animation: studioSweep 10s ease-in-out infinite;
		will-change: transform, opacity;
	}

	@media (prefers-reduced-motion: reduce) {
		.product-float-bob,
		.product-shadow-breath,
		.product-rim-light,
		.product-bounce-light,
		.product-light-sweep {
			animation: none;
		}

		.product-light-sweep {
			opacity: 0;
		}
	}
</style>