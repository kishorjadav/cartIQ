<script>
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import '../app.css';
	import GlassHeader from '$lib/components/GlassHeader.svelte';
	import Header from '$lib/components/Header.svelte';
	import { initRegion } from '$lib/region.js';

	let { data, children } = $props();

	const isAdminRoute = $derived(
		page.url.pathname.startsWith('/admin') ||
			page.url.pathname.startsWith('/dashboard')
	);

	onMount(() => {
		initRegion(data?.region, data?.regionSource);
	});
</script>

<div class="min-h-screen w-full bg-bg-primary">
	{#if !isAdminRoute}
		<Header />
	{/if}
	{@render children()}
</div>