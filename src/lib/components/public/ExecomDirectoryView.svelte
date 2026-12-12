<script lang="ts">
	import TeamShowcase from '$lib/components/tactile/TeamShowcase.svelte';
	import type { PublicFaculty, PublicMember } from '$lib/server/public-data';

	let {
		years,
		activeYear,
		faculty,
		members
	}: {
		years: Array<{ id: string; label: string; isCurrent: boolean }>;
		activeYear: { id: string; label: string; isCurrent: boolean } | null;
		faculty: PublicFaculty[];
		members: PublicMember[];
	} = $props();
</script>

<TeamShowcase mode="directory" {years} {activeYear} {faculty} {members} />
