<script>
	import { region } from '$lib/region.js';

	let { product, saved = false, onToggleSave = () => {} } = $props();

	let broken = $state(false);
	let lastKey = $state('');

	let activeRegion = $derived($region === 'US' ? 'US' : 'IN');
	let currency = $derived(activeRegion === 'IN' ? '₹' : '$');
	let offer = $derived(product?.offers?.[activeRegion] ?? null);
	let offerUrl = $derived(offer?.amazon_url || offer?.url || '');
	let priceText = $derived(
		offer?.price != null ? `${currency}${Number(offer.price).toLocaleString()}` : 'Check price'
	);

	function pickUrl(entry) {
		if (!entry) return '';
		if (typeof entry === 'string') return entry;
		return entry.url || entry.src || entry.image_url || entry.public_url || '';
	}

	let resolvedImage = $derived.by(() => {
		const arrays = [
			product?.gallery_urls,
			product?.images,
			product?.gallery,
			product?.media,
			offer?.images
		];
		let fromArray = '';
		for (const arr of arrays) {
			if (Array.isArray(arr) && arr.length > 0) {
				fromArray = pickUrl(arr[0]);
				if (fromArray) break;
			}
		}

		const raw =
			pickUrl(product?.image_url) ||
			pickUrl(product?.image) ||
			pickUrl(product?.primary_image) ||
			pickUrl(product?.thumbnail_url) ||
			pickUrl(offer?.image_url) ||
			fromArray ||
			'';

		if (!raw || typeof raw !== 'string') return '';
		const trimmed = raw.trim();
		if (
			trimmed.startsWith('http://') ||
			trimmed.startsWith('https://') ||
			trimmed.startsWith('/') ||
			trimmed.startsWith('data:')
		) {
			return trimmed;
		}
		return `/${trimmed}`;
	});

	let isStudioCutout = $derived(
		/media-amazon\.com|ssl-images-amazon\.com|flipkart\.com/i.test(resolvedImage)
	);

	$effect(() => {
		const key = `${product?.id ?? ''}|${resolvedImage}`;
		if (key !== lastKey) {
			lastKey = key;
			broken = false;
		}
	});
</script>

<article class="glass-card group relative mt-10 flex h-full flex-col justify-between px-6 pb-6 pt-0">
	<div>
		<a href={`/products/${product.slug || product.id}`} class="block no-underline">
			<div
				class={`relative -mt-10 mb-4 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl drop-shadow-[0_18px_22px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-[1.02] ${
					resolvedImage && !broken
						? isStudioCutout
							? 'bg-white/95 p-3'
							: 'bg-white/5'
						: 'bg-white/[0.04]'
				}`}
			>
				{#if resolvedImage && !broken}
					<img
						src={resolvedImage}
						alt={product.title}
						decoding="async"
						onerror={() => (broken = true)}
						class={`h-full w-full ${
							isStudioCutout ? 'object-contain mix-blend-multiply' : 'object-cover'
						}`}
					/>
				{:else}
					<div
						class="flex h-24 w-24 items-center justify-center rounded-full text-2xl font-semibold tracking-tight text-[#dce4d9]"
						style="background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(226, 235, 222, 0.2);"
						title={resolvedImage ? `Failed: ${resolvedImage}` : 'Missing image field'}
					>
						{(product.brand || product.title || 'BN').slice(0, 2).toUpperCase()}
					</div>
				{/if}
			</div>

			{#if product.category_name || product.brand}
				<p class="mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-[#b8c4b4]/75">
					{[product.brand, product.category_name].filter(Boolean).join(' · ')}
				</p>
			{/if}

			<h3 class="line-clamp-1 text-base font-semibold tracking-tight text-[#eef3ec]">
				{product.title}
			</h3>

			{#if product.summary}
				<p class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#cfd8cc]/75">
					{product.summary}
				</p>
			{/if}
		</a>
	</div>

	<div class="mt-5 flex items-center justify-between gap-3 pt-1">
		<span class="text-base font-semibold tracking-tight text-[#f4f7f3]">
			{priceText}
		</span>

		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={() => onToggleSave(product)}
				aria-label={saved ? `Remove ${product.title} from saved` : `Save ${product.title}`}
				aria-pressed={saved}
				class="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-sm text-[#e7eee4] transition hover:border-white/30 hover:bg-white/[0.12]"
			>
				{saved ? '♥' : '♡'}
			</button>

			{#if offerUrl}
				<a
					href={offerUrl}
					target="_blank"
					rel="noopener noreferrer sponsored"
					class="inline-flex h-9 items-center gap-1 rounded-full border border-white/15 bg-white/[0.08] px-3.5 text-xs font-medium text-[#f2f6f0] no-underline transition hover:border-white/30 hover:bg-white/[0.15]"
				>
					<span>Buy</span>
					<span aria-hidden="true">↗</span>
				</a>
			{:else}
				<a
					href={`/products/${product.slug || product.id}`}
					class="inline-flex h-9 items-center rounded-full border border-white/15 bg-white/[0.08] px-3.5 text-xs font-medium text-[#f2f6f0] no-underline transition hover:border-white/30 hover:bg-white/[0.15]"
				>
					View
				</a>
			{/if}
		</div>
	</div>
</article>