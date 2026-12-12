<script lang="ts">
	import ExecomDirectoryView from '$lib/components/public/ExecomDirectoryView.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>Executive Committee — {data.siteSettings.branchName}</title>
	<meta
		name="description"
		content="Current and archival Executive Committee leadership, chapter chairs, and Faculty Counselors of IEEE Student Branch CE Kidangoor."
	/>
</svelte:head>

<ExecomDirectoryView
	years={data.years}
	activeYear={data.activeYear}
	faculty={data.faculty}
	members={data.members}
/>
