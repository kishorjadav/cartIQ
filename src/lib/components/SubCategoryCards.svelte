<script>
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	let {
		categories = [],
		parentId = null,
		activeCategory = 'all',
		columns = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
		onSelect = undefined
	} = $props();

	const PALETTES = [
		{
			surface: 'bg-[#EDE6DC]',
			text: 'text-[#1C1E1B]',
			muted: 'text-[#1C1E1B]/60',
			watermark: 'text-[#1C1E1B]/12',
			overlay: 'from-[#EDE6DC]/25 via-transparent to-[#EDE6DC]/85',
			dark: false
		},
		{
			surface: 'bg-[#EAE2D3]',
			text: 'text-[#1C1E1B]',
			muted: 'text-[#1C1E1B]/60',
			watermark: 'text-[#1C1E1B]/12',
			overlay: 'from-[#EAE2D3]/25 via-transparent to-[#EAE2D3]/85',
			dark: false
		},
		{
			surface: 'bg-[#261B21]',
			text: 'text-[#F7F3EE]',
			muted: 'text-[#F7F3EE]/65',
			watermark: 'text-white/12',
			overlay: 'from-[#261B21]/25 via-transparent to-[#261B21]/90',
			dark: true
		}
	];

	const parentMap = $derived(new Map(categories.map((c) => [String(c.id), c])));

	const subCategories = $derived.by(() => {
		const list = Array.isArray(categories) ? categories : [];
		if (parentId != null && parentId !== '') {
			return list.filter((c) => String(c.parent_id ?? '') === String(parentId));
		}
		return list.filter((c) => c.parent_id != null && c.parent_id !== '');
	});

	function formatINR(value) {
		if (value == null || value === '') return '';
		const num = Number(value);
		if (Number.isNaN(num)) return String(value);
		return `₹${num.toLocaleString('en-IN')}`;
	}

	function handlePick(cat) {
		if (typeof onSelect === 'function') {
			onSelect(cat);
			return;
		}
		const params = new URLSearchParams(page.url.searchParams);
		params.set('category', String(cat.id));
		goto(`/home?${params.toString()}`);
	}
</script>

{#if subCategories.length > 0}
	<div class="grid gap-5 {columns}">
		{#each subCategories as sub, i (sub.id)}
			{@const palette = PALETTES[i % PALETTES.length]}
			{@const parent = sub.parent_id != null ? parentMap.get(String(sub.parent_id)) : null}
			{@const isSelected = String(activeCategory) === String(sub.id)}
			{@const imageUrl = sub.image_url || sub.thumbnail_url || sub.banner_url || ''}
			{@const watermarkText = (sub.short_label || sub.name || '').toUpperCase()}
			{@const metaTag =
				sub.starting_price != null
					? formatINR(sub.starting_price)
					: sub.product_count != null
						? `${sub.product_count} items`
						: ''}

			<button
				type="button"
				onclick={() => handlePick(sub)}
				aria-pressed={isSelected}
				class="group relative flex aspect-[1.12/1] w-full cursor-pointer flex-col justify-end overflow-hidden rounded-3xl border p-6 text-left transition duration-300 hover:-translate-y-0.5 {palette.surface} {isSelected
					? 'border-[#1C1E1B] ring-2 ring-[#1C1E1B]/25'
					: 'border-black/10 hover:border-black/25'}"
			>
				{#if imageUrl}
					<img
						src={imageUrl}
						alt={sub.name}
						loading="lazy"
						class="absolute inset-0 h-full w-full object-cover opacity-85 transition duration-500 group-hover:scale-105"
					/>
				{/if}

				<div
					class="pointer-events-none absolute inset-0 bg-gradient-to-b {palette.overlay}"
					aria-hidden="true"
				></div>

				<span
					class="pointer-events-none relative z-10 my-auto block w-full truncate text-center font-sans text-4xl font-black tracking-[0.06em] uppercase select-none sm:text-5xl {palette.watermark}"
					aria-hidden="true"
				>
					{watermarkText}
				</span>

				<div class="relative z-10 flex items-end justify-between gap-3 pt-4">
					<div class="min-w-0">
						<p class="truncate text-sm font-semibold leading-snug {palette.text}">
							{sub.name}
						</p>
						<p class="truncate text-xs leading-snug {palette.muted}">
							{sub.subtitle || (parent ? `${parent.name} collection` : 'Sub-category')}
						</p>
					</div>

					{#if metaTag}
						<span class="shrink-0 text-xs font-medium tabular-nums {palette.text}">
							{metaTag}
						</span>
					{/if}
				</div>
			</button>
		{/each}
	</div>
{/if}