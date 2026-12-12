<script lang="ts">
	import { ArrowRight } from 'lucide-svelte';
	import { reveal } from '$lib/components/motion/reveal';
	import type { PublicAchievement } from '$lib/server/public-data';

	let {
		foundingYear = 2015,
		milestones = []
	}: {
		foundingYear?: number;
		milestones: PublicAchievement[];
	} = $props();

	const timelineItems = $derived.by(() => {
		const list: Array<{
			year: number;
			title: string;
			summary: string;
			badge: string;
			href?: string;
		}> = [
			{
				year: foundingYear,
				title: 'IEEE Student Branch CE Kidangoor Established',
				summary:
					'Chartered in 2015 at College of Engineering Kidangoor, uniting student engineers around IEEE standards, hands-on workshops, and community impact.',
				badge: 'ORIGIN'
			}
		];

		const sorted = [...milestones]
			.filter((m) => m.showInMemoryLane)
			.sort((a, b) => a.year - b.year);

		for (const item of sorted) {
			list.push({
				year: item.year,
				title: item.title,
				summary: item.summary,
				badge: item.societyCode ?? 'SB',
				href: `/achievements#${item.slug}`
			});
		}

		return list;
	});
</script>

<div class="relative pl-7 sm:pl-10">
	<!-- Vertical Scroll-Driven Rail -->
	<div
		aria-hidden="true"
		class="absolute top-2 bottom-2 left-2.5 w-px bg-[var(--border-hairline)] sm:left-3.5"
	></div>
	<div
		aria-hidden="true"
		class="scroll-draw-y absolute top-2 bottom-2 left-2.5 w-0.5 bg-[var(--ieee-blue)] sm:left-3.5"
	></div>

	<ol class="space-y-6">
		{#each timelineItems as node, idx}
			<li use:reveal={{ delay: idx * 60 }} class="relative">
				<!-- Dot-Matrix Node Marker -->
				<span
					aria-hidden="true"
					class="absolute top-5 -left-7 flex h-5 w-5 items-center justify-center border border-[var(--ieee-blue)] bg-[var(--bg-surface)] sm:-left-9"
				>
					<span class="h-2 w-2 bg-[var(--ieee-blue)]"></span>
				</span>

				<article class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--ieee-blue)]">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="font-mono text-xs font-bold text-[var(--ieee-blue)]">
							[{node.year}]
						</span>
						<span class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[10px] uppercase text-[var(--text-muted)]">
							{node.badge}
						</span>
					</div>

					<h3 class="mt-2 font-[var(--font-display)] text-lg font-bold text-[var(--ieee-navy)]">
						{node.title}
					</h3>
					<p class="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
						{node.summary}
					</p>

					{#if node.href}
						<a
							href={node.href}
							class="mt-3 inline-flex items-center gap-1 font-mono text-xs font-semibold uppercase text-[var(--ieee-blue)] hover:underline"
						>
							<span>Read Full Story</span>
							<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
						</a>
					{/if}
				</article>
			</li>
		{/each}
	</ol>
</div>
