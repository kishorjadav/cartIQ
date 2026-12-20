<script>
  import { region, resolveProductForRegion } from '$lib/region.js';

  export let product;
  export let allProducts = [];

  $: resolved = resolveProductForRegion(product, allProducts, $region);
  $: displayProduct = resolved.product;
  $: offer = resolved.offer;
  $: swappedFrom = resolved.swappedFrom;
</script>

<article class="card" style="padding: 1.15rem; display: flex; flex-direction: column; gap: 0.7rem; height: 100%;">
  <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
    <span class="badge badge-accent">{displayProduct.category_name || 'Skincare'}</span>
    {#if displayProduct.availability === 'india_only'}
      <span class="badge badge-warm">🇮🇳 India Only</span>
    {:else if swappedFrom}
      <span class="badge badge-accent">⇄ Twin Match</span>
    {/if}
  </div>

  {#if swappedFrom}
    <div style="font-size: 0.76rem; color: var(--ink-muted); background: var(--surface-soft); padding: 0.4rem 0.65rem; border-radius: 10px;">
      <strong>{swappedFrom.title}</strong> isn't sold in {$region}. Showing closest match:
    </div>
  {/if}

  <div style="flex: 1;">
    <div style="font-size: 0.78rem; color: var(--ink-muted); font-weight: 600;">{displayProduct.brand}</div>
    <h3 style="font-size: 1.05rem; margin-top: 0.15rem;">
      <a href="/products/{displayProduct.slug}" style="text-decoration: none;">{displayProduct.title}</a>
    </h3>
    {#if displayProduct.summary}
      <p style="font-size: 0.84rem; color: var(--ink-muted); margin: 0.45rem 0 0;">{displayProduct.summary}</p>
    {/if}
  </div>

  {#if offer}
    <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.6rem; padding-top: 0.65rem; border-top: 1px solid var(--line);">
      <div>
        <div style="font-size: 0.68rem; color: var(--ink-muted); text-transform: uppercase; font-weight: 700;">Est. Price</div>
        <div style="font-size: 1.15rem; font-weight: 800;">{offer.currency}{offer.price}</div>
      </div>
      <a
        class="btn btn-primary"
        style="padding: 0.52rem 0.9rem; font-size: 0.8rem;"
        href={offer.amazon_url}
        target="_blank"
        rel="nofollow sponsored noopener noreferrer"
      >
        Amazon {offer.country_code} ↗
      </a>
    </div>
  {:else}
    <div style="padding-top: 0.65rem; border-top: 1px solid var(--line); font-size: 0.82rem; color: var(--ink-muted);">
      Currently unavailable in {$region}.
    </div>
  {/if}
</article>
