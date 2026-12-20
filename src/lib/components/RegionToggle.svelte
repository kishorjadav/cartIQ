<script>
  import { region, setRegion, REGION_CONFIG } from '$lib/region.js';
</script>

<div class="region-toggle" role="group" aria-label="Select country">
  {#each Object.values(REGION_CONFIG) as cfg}
    <button
      type="button"
      class:active={$region === cfg.code}
      on:click={() => setRegion(cfg.code)}
    >
      {cfg.flag} {cfg.code}
    </button>
  {/each}
</div>
