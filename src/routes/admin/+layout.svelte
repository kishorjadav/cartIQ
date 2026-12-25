<script>
	import SideDashboard from '$lib/components/admin/SideDashboard.svelte';

	let { data, children } = $props();
</script>

<svelte:head>
	<title>Admin — The Order Loft</title>
</svelte:head>

{#if data?.admin}
	<SideDashboard title="Dashboard" admin={data.admin}>
		{@render children()}
	</SideDashboard>
{:else}
	{@render children()}
{/if}