<script>
	export let categories = [];
	export let products = [];
	export let search = '';
	export let selectedMainId = 'all';
	export let selectedSubId = 'all';
	export let selectedLeafId = 'all';
	export let attributeFilter = 'all';
	export let inStockOnly = false;
	export let activeRegion = 'IN';

	$: normalized = (Array.isArray(categories) ? categories : []).map((c) => ({
		...c,
		id: Number(c.id),
		parent_id: c.parent_id == null || c.parent_id === '' ? null : Number(c.parent_id)
	}));

	$: childrenMap = (() => {
		const map = new Map();
		for (const cat of normalized) {
			const key = cat.parent_id ?? 'root';
			if (!map.has(key)) map.set(key, []);
			map.get(key).push(cat);
		}
		return map;
	})();

	$: byId = new Map(normalized.map((c) => [c.id, c]));

	$: mainCategories = childrenMap.get('root') ?? [];
	$: activeMain = selectedMainId === 'all' ? null : byId.get(Number(selectedMainId)) ?? null;
	$: subCategories = activeMain ? (childrenMap.get(activeMain.id) ?? []) : [];
	$: activeSub = selectedSubId === 'all' ? null : byId.get(Number(selectedSubId)) ?? null;
	$: leafCategories = activeSub ? (childrenMap.get(activeSub.id) ?? []) : [];
	$: activeLeaf = selectedLeafId === 'all' ? null : byId.get(Number(selectedLeafId)) ?? null;

	function collectDescendantIds(rootId) {
		const ids = new Set([Number(rootId)]);
		const queue = [Number(rootId)];
		while (queue.length) {
			const current = queue.shift();
			for (const child of childrenMap.get(current) ?? []) {
				if (!ids.has(child.id)) {
					ids.add(child.id);
					queue.push(child.id);
				}
			}
		}
		return ids;
	}

	$: activeBranchIds = (() => {
		if (activeLeaf) return collectDescendantIds(activeLeaf.id);
		if (activeSub) return collectDescendantIds(activeSub.id);
		if (activeMain) return collectDescendantIds(activeMain.id);
		return null;
	})();

	$: scopedProducts = (() => {
		const list = Array.isArray(products) ? products : [];
		if (!activeBranchIds) return list;
		return list.filter((p) => activeBranchIds.has(Number(p.category_id)));
	})();

	$: dynamicOptions = (() => {
		const set = new Set();
		for (const p of scopedProducts) {
			for (const raw of [
				...(p.skinTypes || []),
				...(p.concerns || []),
				...(p.actives || [])
			]) {
				const v = String(raw || '').trim().toLowerCase();
				if (v) set.add(v);
			}
		}
		return ['all', ...Array.from(set).sort()];
	})();

	$: hasActiveFilters =
		Boolean(search.trim()) ||
		selectedMainId !== 'all' ||
		selectedSubId !== 'all' ||
		selectedLeafId !== 'all' ||
		attributeFilter !== 'all' ||
		inStockOnly;

	function selectMain(id) {
		selectedMainId = id;
		selectedSubId = 'all';
		selectedLeafId = 'all';
		attributeFilter = 'all';
	}

	function selectSub(id) {
		selectedSubId = id;
		selectedLeafId = 'all';
		attributeFilter = 'all';
	}

	function selectLeaf(id) {
		selectedLeafId = id;
		attributeFilter = 'all';
	}

	function resetAll() {
		search = '';
		selectedMainId = 'all';
		selectedSubId = 'all';
		selectedLeafId = 'all';
		attributeFilter = 'all';
		inStockOnly = false;
	}
</script>

<section
	aria-label="Catalog filters"
	class="overflow-hidden rounded-3xl"
	style="background: #161f17; border: 1px solid rgba(216, 232, 210, 0.14);"
>
	<div class="p-4 sm:p-5 space-y-3.5">
		<div class="flex flex-col gap-3 md:flex-row md:items-center">
			<input
				type="search"
				bind:value={search}
				placeholder="Search formula, brand, or active..."
				class="min-w-0 flex-1 rounded-2xl px-4 py-2.5 text-sm text-[#eef4ec] outline-none"
				style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.16);"
			/>

			<div class="flex flex-wrap items-center gap-2 shrink-0">
				{#if dynamicOptions.length > 1}
					<select
						aria-label="Filter attribute"
						bind:value={attributeFilter}
						class="rounded-2xl px-3.5 py-2.5 text-xs font-bold text-[#eef4ec] outline-none"
						style="background: #0f1510; border: 1px solid rgba(216, 232, 210, 0.16); cursor: pointer;"
					>
						{#each dynamicOptions as opt}
							<option value={opt}>
								{opt === 'all' ? 'All Attributes' : opt}
							</option>
						{/each}
					</select>
				{/if}

				<button
					type="button"
					aria-pressed={inStockOnly}
					on:click={() => (inStockOnly = !inStockOnly)}
					class="inline-flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-bold transition"
					style={inStockOnly
						? 'background: rgba(139, 194, 122, 0.18); color: #8bc27a; border: 1px solid rgba(139, 194, 122, 0.45); cursor: pointer;'
						: 'background: #0f1510; color: #eef4ec; border: 1px solid rgba(216, 232, 210, 0.16); cursor: pointer;'}
				>
					<span
						class="inline-block h-2 w-2 rounded-full"
						style={inStockOnly ? 'background: #8bc27a;' : 'background: #5b6d59;'}
					></span>
					In-stock {activeRegion}
				</button>

				{#if hasActiveFilters}
					<button
						type="button"
						on:click={resetAll}
						class="rounded-2xl px-3.5 py-2.5 text-xs font-bold transition"
						style="background: rgba(235, 94, 118, 0.18); color: #ff9eb0; cursor: pointer;"
					>
						Reset
					</button>
				{/if}
			</div>
		</div>

		<!-- Tier 1: Main Categories -->
		<div class="flex flex-wrap items-center gap-1.5">
			<span class="mr-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#9eb09b]">
				Categories
			</span>
			<button
				type="button"
				on:click={() => selectMain('all')}
				class="rounded-full px-4 py-1.5 text-xs font-bold transition"
				style={selectedMainId === 'all'
					? 'background: #8bc27a; color: #0f1510; cursor: pointer;'
					: 'background: #0f1510; color: #eef4ec; border: 1px solid rgba(216, 232, 210, 0.14); cursor: pointer;'}
			>
				All
			</button>
			{#each mainCategories as main (main.id)}
				<button
					type="button"
					on:click={() => selectMain(main.id)}
					class="rounded-full px-4 py-1.5 text-xs font-bold transition"
					style={activeMain?.id === main.id
						? 'background: #8bc27a; color: #0f1510; cursor: pointer;'
						: 'background: #0f1510; color: #eef4ec; border: 1px solid rgba(216, 232, 210, 0.14); cursor: pointer;'}
				>
					{main.name}
				</button>
			{/each}
		</div>
	</div>

	<!-- Tier 2: Sub-Categories -->
	{#if activeMain}
		<div
			class="flex flex-wrap items-center gap-1.5 px-4 py-3 sm:px-5"
			style="background: #121a13; border-top: 1px solid rgba(216, 232, 210, 0.12);"
		>
			<span class="mr-1 text-[11px] font-extrabold uppercase tracking-widest text-[#8bc27a]">
				{activeMain.name} ›
			</span>
			<button
				type="button"
				on:click={() => selectSub('all')}
				class="rounded-full px-3.5 py-1 text-xs font-bold"
				style={selectedSubId === 'all'
					? 'background: #eef4ec; color: #0f1510; cursor: pointer;'
					: 'background: #161f17; color: #9eb09b; border: 1px solid rgba(216, 232, 210, 0.16); cursor: pointer;'}
			>
				All {activeMain.name}
			</button>
			{#each subCategories as sub (sub.id)}
				<button
					type="button"
					on:click={() => selectSub(sub.id)}
					class="rounded-full px-3.5 py-1 text-xs font-semibold"
					style={activeSub?.id === sub.id
						? 'background: #eef4ec; color: #0f1510; cursor: pointer;'
						: 'background: #161f17; color: #eef4ec; border: 1px solid rgba(216, 232, 210, 0.14); cursor: pointer;'}
				>
					{sub.name}
				</button>
			{/each}
		</div>
	{/if}

	<!-- Tier 3: Leaf Sub-Categories -->
	{#if activeSub && leafCategories.length > 0}
		<div
			class="flex flex-wrap items-center gap-1.5 px-4 py-2.5 sm:px-5"
			style="background: #0d130e; border-top: 1px solid rgba(216, 232, 210, 0.1);"
		>
			<span class="mr-1 text-[11px] font-bold uppercase tracking-wider text-[#9eb09b]">
				{activeSub.name} ›
			</span>
			<button
				type="button"
				on:click={() => selectLeaf('all')}
				class="rounded-full px-3 py-1 text-xs font-bold"
				style={selectedLeafId === 'all'
					? 'background: #8bc27a; color: #0f1510; cursor: pointer;'
					: 'background: #161f17; color: #9eb09b; border: 1px solid rgba(216, 232, 210, 0.14); cursor: pointer;'}
			>
				All {activeSub.name}
			</button>
			{#each leafCategories as leaf (leaf.id)}
				<button
					type="button"
					on:click={() => selectLeaf(leaf.id)}
					class="rounded-full px-3 py-1 text-xs font-semibold"
					style={activeLeaf?.id === leaf.id
						? 'background: #8bc27a; color: #0f1510; cursor: pointer;'
						: 'background: #161f17; color: #eef4ec; border: 1px solid rgba(216, 232, 210, 0.14); cursor: pointer;'}
				>
					{leaf.name}
				</button>
			{/each}
		</div>
	{/if}
</section>