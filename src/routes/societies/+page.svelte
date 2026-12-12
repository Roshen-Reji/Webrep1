<script lang="ts">
	import SocietyPyramid from '$lib/components/tactile/SocietyPyramid.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>Societies &amp; Chapters — {data.siteSettings.branchName}</title>
	<meta
		name="description"
		content="Explore the inverted ecosystem pyramid and active IEEE Student Branch Chapters & Affinity Groups (SB, CS, WIE, PES, RAS) at College of Engineering Kidangoor."
	/>
</svelte:head>

<SocietyPyramid societies={data.societies} termLabel={data.termLabel} />
