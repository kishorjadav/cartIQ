<script>
	import { onMount } from 'svelte';
	import '../app.css';
	import GlassHeader from '$lib/components/GlassHeader.svelte';
	import { initRegion } from '$lib/region.js';

	let { data, children } = $props();

	onMount(() => {
		initRegion(data?.region, data?.regionSource);
	});
</script>

<div class="min-h-screen w-full text-[#eef2ec]">
	<GlassHeader />
	{@render children()}
</div>