<script>
	import { page } from '$app/stores';
	import SideDashboard from '$lib/components/admin/SideDashboard.svelte';

	let { data, children } = $props();

	const isLoginPage = $derived($page.url.pathname.startsWith('/admin/login'));
</script>

<svelte:head>
	<title>Admin — The Order Loft</title>
</svelte:head>

{#if data?.admin && !isLoginPage}
	<SideDashboard title="Dashboard" admin={data.admin}>
		{@render children()}
	</SideDashboard>
{:else}
	{@render children()}
{/if}