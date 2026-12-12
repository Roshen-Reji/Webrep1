<script lang="ts">
	import ExecomDirectoryView from '$lib/components/public/ExecomDirectoryView.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>Execom {data.activeYear?.label ?? ''} — {data.siteSettings.branchName}</title>
	<meta
		name="description"
		content={`Executive Committee archive (${data.activeYear?.label ?? ''}) for IEEE Student Branch, College of Engineering Kidangoor.`}
	/>
</svelte:head>

<ExecomDirectoryView
	years={data.years}
	activeYear={data.activeYear}
	faculty={data.faculty}
	members={data.members}
/>
