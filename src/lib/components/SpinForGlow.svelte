<script>
  import ProductCard from './ProductCard.svelte';
  import { scale } from 'svelte/transition';

  export let products = [];

  let spinning = false;
  let picked = null;

  function spin() {
    if (!products.length || spinning) return;
    spinning = true;
    setTimeout(() => {
      const idx = Math.floor(Math.random() * products.length);
      picked = products[idx];
      spinning = false;
    }, 650);
  }
</script>

<div class="card" style="padding: 1.6rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1.4rem; align-items: center;">
  <div>
    <span class="badge badge-warm">Interactive Discovery</span>
    <h3 style="font-size: 1.6rem; margin-top: 0.6rem;">Not sure what to try next?</h3>
    <p style="color: var(--ink-muted); font-size: 0.92rem; margin: 0.5rem 0 1.2rem;">
      Spin to surface a top-rated pick automatically matched to your selected country's Amazon store.
    </p>
    <button type="button" class="btn btn-primary" on:click={spin} disabled={spinning}>
      <span style="display: inline-block; transition: transform 0.6s ease; transform: rotate({spinning ? 360 : 0}deg);">✦</span>
      {spinning ? 'Finding your pick...' : 'Spin for a Pick'}
    </button>
  </div>

  <div>
    {#if picked}
      <div in:scale={{ duration: 260, start: 0.94 }}>
        <ProductCard product={picked} allProducts={products} />
      </div>
    {:else}
      <div style="border: 1.5px dashed var(--line); border-radius: var(--radius-lg); padding: 2rem; text-align: center; color: var(--ink-muted);">
        Click <strong>Spin for a Pick</strong> to reveal a curated recommendation.
      </div>
    {/if}
  </div>
</div>
