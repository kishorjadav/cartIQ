<script>
  import { region, REGION_CONFIG, resolveProductForRegion } from '$lib/region.js';
  import ProductCard from './ProductCard.svelte';
  import { fly } from 'svelte/transition';

  export let products = [];

  let skinType = 'oily';
  let concern = 'acne';
  let activeRegion = 'IN';
  let budget = REGION_CONFIG.IN.budget.default;
  let copied = false;

  region.subscribe((next) => {
    if (next !== activeRegion) {
      activeRegion = next;
      budget = REGION_CONFIG[next].budget.default;
    }
  });

  const skinTypes = [
    { id: 'oily', label: 'Oily' },
    { id: 'dry', label: 'Dry' },
    { id: 'combination', label: 'Combo' },
    { id: 'sensitive', label: 'Sensitive' }
  ];

  const concerns = [
    { id: 'acne', label: 'Acne & Pores' },
    { id: 'tanning', label: 'Tanning & SPF' },
    { id: 'pigmentation', label: 'Dark Spots' },
    { id: 'dullness', label: 'Dullness' }
  ];

  $: cfg = REGION_CONFIG[activeRegion];

  function pickForStep(slug) {
    const exact = products.find(
      (p) =>
        p.category_slug === slug &&
        p.skin_types?.includes(skinType) &&
        p.concerns?.includes(concern)
    );
    if (exact) return exact;
    const bySkin = products.find(
      (p) => p.category_slug === slug && p.skin_types?.includes(skinType)
    );
    if (bySkin) return bySkin;
    return products.find((p) => p.category_slug === slug);
  }

  $: rawRoutine = [
    pickForStep('cleanser'),
    pickForStep('serum'),
    pickForStep('moisturizer'),
    pickForStep('sunscreen')
  ].filter(Boolean);

  $: resolvedRoutine = rawRoutine.map((p) => resolveProductForRegion(p, products, activeRegion));
  $: total = resolvedRoutine.reduce((sum, item) => sum + Number(item.offer?.price ?? 0), 0);
  $: pct = Math.min(100, Math.round((total / budget) * 100));
  $: overBudget = total > budget;

  async function copyRoutine() {
    const lines = [
      `My Cartiq Routine (${activeRegion} · ${skinType.toUpperCase()} / ${concern.toUpperCase()}):`,
      ...resolvedRoutine.map((item, i) => {
        const p = item.product;
        const price = item.offer ? `${cfg.currency}${item.offer.price}` : 'N/A';
        return `${i + 1}. ${(p.category_name || '').toUpperCase()}: ${p.title} (${price})`;
      }),
      `Estimated Total: ${cfg.currency}${total.toFixed(0)}`
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      copied = false;
    }
  }
</script>

<div class="card" style="padding: 1.5rem;">
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.2rem; margin-bottom: 1.4rem;">
    <div>
      <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--ink-muted); margin-bottom: 0.5rem;">1. Skin Type</div>
      <div style="display: flex; flex-wrap: wrap; gap: 0.45rem;">
        {#each skinTypes as st}
          <button type="button" class="tab-btn" class:active={skinType === st.id} on:click={() => (skinType = st.id)}>
            {st.label}
          </button>
        {/each}
      </div>
    </div>

    <div>
      <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--ink-muted); margin-bottom: 0.5rem;">2. Primary Goal</div>
      <div style="display: flex; flex-wrap: wrap; gap: 0.45rem;">
        {#each concerns as c}
          <button type="button" class="tab-btn" class:active={concern === c.id} on:click={() => (concern = c.id)}>
            {c.label}
          </button>
        {/each}
      </div>
    </div>

    <div>
      <div style="display: flex; justify-content: space-between; font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--ink-muted); margin-bottom: 0.5rem;">
        <span>3. Budget Limit</span>
        <span style="color: var(--ink);">{cfg.currency}{budget}</span>
      </div>
      <input
        type="range"
        min={cfg.budget.min}
        max={cfg.budget.max}
        step={cfg.budget.step}
        bind:value={budget}
        style="width: 100%; accent-color: var(--accent);"
      />
      <div style="height: 8px; border-radius: 99px; background: var(--surface-soft); overflow: hidden; margin-top: 0.55rem;">
        <div
          style="height: 100%; width: {pct}%; transition: width 0.35s ease, background 0.25s ease; background: {overBudget ? 'var(--danger)' : 'var(--accent)'};"
        ></div>
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-top: 0.35rem; color: {overBudget ? 'var(--danger)' : 'var(--ink-muted)'}; font-weight: 600;">
        <span>Total: {cfg.currency}{total.toFixed(0)}</span>
        <span>{overBudget ? 'Over budget' : 'Within budget ✓'}</span>
      </div>
    </div>
  </div>

  <div class="grid-4">
    {#each rawRoutine as item (item.id + '-' + activeRegion)}
      <div in:fly={{ y: 12, duration: 260 }}>
        <ProductCard product={item} allProducts={products} />
      </div>
    {/each}
  </div>

  <div style="display: flex; justify-content: flex-end; margin-top: 1.2rem;">
    <button type="button" class="btn btn-accent" on:click={copyRoutine}>
      {copied ? 'Copied Routine ✓' : 'Copy Routine Summary'}
    </button>
  </div>
</div>
