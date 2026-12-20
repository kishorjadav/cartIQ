<script>
  import { INGREDIENT_CONFLICTS } from '$lib/data/seed.js';
  import { fade } from 'svelte/transition';

  const actives = ['retinol', 'salicylic acid', 'vitamin c', 'aha/bha', 'niacinamide', 'hyaluronic acid'];
  let first = 'retinol';
  let second = 'salicylic acid';

  $: match = INGREDIENT_CONFLICTS.find(
    (c) => (c.pair[0] === first && c.pair[1] === second) || (c.pair[0] === second && c.pair[1] === first)
  );
</script>

<div class="card" style="padding: 1.5rem;">
  <div class="grid-2" style="margin-bottom: 1.2rem;">
    <div>
      <label for="active-a" style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--ink-muted); display: block; margin-bottom: 0.4rem;">Ingredient A</label>
      <select id="active-a" class="input" bind:value={first}>
        {#each actives as a}
          <option value={a}>{a.toUpperCase()}</option>
        {/each}
      </select>
    </div>
    <div>
      <label for="active-b" style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--ink-muted); display: block; margin-bottom: 0.4rem;">Ingredient B</label>
      <select id="active-b" class="input" bind:value={second}>
        {#each actives as b}
          <option value={b}>{b.toUpperCase()}</option>
        {/each}
      </select>
    </div>
  </div>

  {#if first === second}
    <div in:fade style="padding: 1rem 1.2rem; border-radius: 14px; background: var(--surface-soft);">
      Pick two different active ingredients to check if they can be layered safely.
    </div>
  {:else if match}
    <div
      in:fade
      style="padding: 1.15rem 1.3rem; border-radius: 14px; border: 1px solid var(--line); background: {match.severity === 'high' ? 'var(--danger-soft)' : match.severity === 'medium' ? 'var(--warm-soft)' : 'var(--accent-soft)'};"
    >
      <div style="font-weight: 800; font-size: 1rem; margin-bottom: 0.25rem;">
        {match.severity === 'high' ? '⚠️' : match.severity === 'medium' ? '⏱️' : '✅'} {match.title}
      </div>
      <p style="margin: 0; font-size: 0.9rem;">{match.tip}</p>
    </div>
  {:else}
    <div in:fade style="padding: 1rem 1.2rem; border-radius: 14px; background: var(--accent-soft);">
      <strong>✅ Generally Safe Together</strong>
      <p style="margin: 0.25rem 0 0; font-size: 0.88rem;">No major conflict flagged. Always introduce one new active at a time and wear SPF 30+ daily.</p>
    </div>
  {/if}
</div>
