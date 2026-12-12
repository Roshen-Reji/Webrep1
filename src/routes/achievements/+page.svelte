<script lang="ts">
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import { Award, Sparkles } from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import AsciiFrame from '$lib/components/motion/AsciiFrame.svelte';
	import FilterBar from '$lib/components/public/FilterBar.svelte';
	import { renderSafeMarkdown } from '$lib/utils/markdown';

	let { data } = $props();

	let selectedYear = $state('all');
	let selectedSociety = $state('all');

	const yearOptions = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const item of data.achievements) {
			const y = String(item.year);
			counts.set(y, (counts.get(y) ?? 0) + 1);
		}
		return [
			{ value: 'all', label: 'All Years', count: data.achievements.length },
			...[...counts.entries()]
				.sort((a, b) => Number(b[0]) - Number(a[0]))
				.map(([value, count]) => ({ value, label: value, count }))
		];
	});

	const societyOptions = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const item of data.achievements) {
			const code = item.societyCode || 'SB';
			counts.set(code, (counts.get(code) ?? 0) + 1);
		}
		return [
			{ value: 'all', label: 'All Units', count: data.achievements.length },
			...[...counts.entries()].map(([value, count]) => ({ value, label: value, count }))
		];
	});

	const filteredAchievements = $derived(
		data.achievements.filter((item) => {
			if (selectedYear !== 'all' && String(item.year) !== selectedYear) return false;
			if (selectedSociety !== 'all' && (item.societyCode || 'SB') !== selectedSociety) return false;
			return true;
		})
	);
</script>

<svelte:head>
	<title>Achievements — {data.siteSettings.branchName}</title>
	<meta
		name="description"
		content="Awards, grants, section honors, and student engineering milestones at IEEE Student Branch College of Engineering Kidangoor."
	/>
</svelte:head>

<section class="mx-auto max-w-7xl space-y-10 px-4 py-12 sm:px-6 lg:py-16">
	<AsciiFrame
		headingTag="h1"
		index="HONOURS"
		tag="ACHIEVEMENTS &amp; AWARDS"
		title="Recognitions &amp; Student Milestones"
		subtitle="Verified honours awarded to IEEE SB CE Kidangoor chapters, volunteers, and student innovators across Section, Region 10, and global forums."
		status={`${data.achievements.length} RECORDS`}
	/>

	{#if data.achievements.length > 0}
		<div class="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
					Filter by Year
				</span>
				<FilterBar
					options={yearOptions}
					selected={selectedYear}
					onSelect={(v) => (selectedYear = v)}
					ariaLabel="Filter achievements by year"
				/>
			</div>
			<div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
				<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
					Filter by Chapter
				</span>
				<FilterBar
					options={societyOptions}
					selected={selectedSociety}
					onSelect={(v) => (selectedSociety = v)}
					ariaLabel="Filter achievements by society"
				/>
			</div>
		</div>

		{#if filteredAchievements.length > 0}
			<div class="grid gap-6">
				{#each filteredAchievements as item (item.id)}
					<article
						id={item.slug}
						animate:flip={{ duration: 280, easing: cubicOut }}
						class="scroll-mt-24 grid overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:grid-cols-12"
					>
						{#if item.coverImageUrl}
							<div class="border-b border-[var(--border-hairline)] lg:col-span-4 lg:border-r lg:border-b-0">
								<BlurImage
									src={item.coverImageUrl}
									blurhash={item.coverBlurhash}
									alt={item.title}
									aspectRatio="4 / 3"
									fallbackLabel={item.societyCode ?? 'IEEE'}
								/>
							</div>
						{/if}

						<div class={item.coverImageUrl ? 'p-6 sm:p-8 lg:col-span-8' : 'p-6 sm:p-8 lg:col-span-12'}>
							<div class="flex flex-wrap items-center gap-2 font-mono text-xs">
								<span class="bg-[var(--ieee-blue-soft)] px-2.5 py-0.5 font-semibold text-[var(--ieee-blue)]">
									{item.year}
								</span>
								{#if item.societyCode}
									<span class="border border-[var(--border-hairline)] px-2 py-0.5 text-[var(--ieee-navy)]">
										[{item.societyCode}] {item.societyName ?? ''}
									</span>
								{/if}
								{#if item.isFeatured}
									<span class="inline-flex items-center gap-1 border border-[var(--border-hairline)] px-2 py-0.5 text-[var(--ieee-cyan)]">
										<Sparkles class="h-3 w-3" aria-hidden="true" />
										<span>FEATURED</span>
									</span>
								{/if}
								{#if item.showInMemoryLane}
									<a
										href="/about#memory-lane"
										class="border border-[var(--border-hairline)] px-2 py-0.5 text-[var(--text-muted)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
									>
										MEMORY LANE
									</a>
								{/if}
							</div>

							<h2 class="mt-4 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
								{item.title}
							</h2>
							<p class="mt-2 text-sm font-medium text-[var(--ieee-blue)]">{item.summary}</p>

							<div class="prose-editorial mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--text-muted)]">
								{@html renderSafeMarkdown(item.storyMarkdown)}
							</div>
						</div>
					</article>
				{/each}
			</div>
		{:else}
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
				<p class="text-sm text-[var(--text-muted)]">No achievements match this filter combination.</p>
				<button
					type="button"
					onclick={() => {
						selectedYear = 'all';
						selectedSociety = 'all';
					}}
					class="mt-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 font-mono text-xs font-semibold text-[var(--ieee-blue)] hover:border-[var(--ieee-blue)]"
				>
					Reset Filters
				</button>
			</div>
		{/if}
	{:else}
		<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
			<div class="flex items-center gap-2 font-mono text-xs text-[var(--ieee-blue)]">
				<Award class="h-4 w-4" aria-hidden="true" />
				<span>ARCHIVE SYNCHRONIZATION</span>
			</div>
			<h2 class="mt-3 font-[var(--font-display)] text-xl font-bold text-[var(--ieee-navy)]">
				Student Branch Achievements Archive
			</h2>
			<p class="mt-2 text-sm text-[var(--text-muted)]">
				Approved honours and recognitions since {data.siteSettings.foundingYear} appear here
				automatically after Faculty approval. Explore our active chapters or upcoming events below.
			</p>
			<div class="mt-5 flex flex-wrap gap-3">
				<a href="/about#memory-lane" class="bg-[var(--ieee-blue)] px-4 py-2 text-xs font-semibold text-white">
					View Memory Lane (Est. {data.siteSettings.foundingYear})
				</a>
				<a href="/events" class="border border-[var(--border-hairline)] px-4 py-2 text-xs font-semibold text-[var(--ieee-navy)]">
					Browse Events
				</a>
			</div>
		</div>
	{/if}
</section>
