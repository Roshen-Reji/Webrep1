<script lang="ts">
	import { ArrowRight, Calendar, MapPin } from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import type { PublicEvent } from '$lib/server/public-data';

	let {
		event,
		indexLabel = '01',
		transitionPrefix = 'event'
	}: {
		event: PublicEvent;
		indexLabel?: string;
		transitionPrefix?: string;
	} = $props();

	const isUpcoming = $derived(new Date(event.startDate).getTime() >= Date.now());

	const formattedDate = $derived.by(() => {
		const d = new Date(event.startDate);
		if (Number.isNaN(d.getTime())) return '';
		return d.toLocaleDateString('en-IN', {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		});
	});
</script>

<article
	class="group flex h-full flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--ieee-blue)]"
>
	<div>
		<a href={`/events/${event.slug}`} class="block border-b border-[var(--border-hairline)]">
			<BlurImage
				src={event.coverImageUrl}
				blurhash={event.coverBlurhash}
				alt={event.title}
				aspectRatio="16 / 9"
				transitionName={`${transitionPrefix}-poster-${event.slug}`}
				fallbackLabel={event.societyCode}
			/>
		</a>

		<div class="p-5">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex flex-wrap items-center gap-1.5">
					<span
						class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase"
						style:color={event.societyColor}
					>
						[{event.societyCode}]
					</span>
					<span class="border border-[var(--border-hairline)] px-2 py-0.5 font-mono text-[10px] uppercase text-[var(--text-muted)]">
						{event.mode}
					</span>
					<span
						class={`px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
							event.feeInr === 0
								? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
								: 'bg-[var(--ieee-blue-soft)] text-[var(--ieee-blue)]'
						}`}
					>
						{event.feeInr === 0 ? 'Free' : `₹${event.feeInr}`}
					</span>
				</div>

				<span aria-hidden="true" class="font-mono text-[11px] text-[var(--text-muted)]">
					{indexLabel}
				</span>
			</div>

			<div class="mt-3 flex items-center gap-2 font-mono text-[11px]">
				<span
					aria-hidden="true"
					class={`h-1.5 w-1.5 rounded-full ${isUpcoming ? 'bg-[var(--ieee-cyan)]' : 'bg-[var(--text-muted)]'}`}
				></span>
				<span class={isUpcoming ? 'text-[var(--ieee-cyan)]' : 'text-[var(--text-muted)]'}>
					{isUpcoming ? 'UPCOMING' : 'COMPLETED'}
				</span>
			</div>

			<h3
				style:view-transition-name={`${transitionPrefix}-title-${event.slug}`}
				class="mt-2 font-[var(--font-display)] text-lg font-bold tracking-tight text-[var(--ieee-navy)] group-hover:text-[var(--ieee-blue)]"
			>
				<a href={`/events/${event.slug}`}>{event.title}</a>
			</h3>

			<p class="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--text-muted)]">
				{event.summary}
			</p>
		</div>
	</div>

	<div class="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-3.5 text-xs">
		<div class="flex flex-wrap items-center justify-between gap-2 text-[var(--text-muted)]">
			<span class="inline-flex items-center gap-1.5 font-mono">
				<Calendar class="h-3.5 w-3.5 text-[var(--ieee-blue)]" aria-hidden="true" />
				{formattedDate}
			</span>
			<span class="inline-flex max-w-[12rem] items-center gap-1 truncate">
				<MapPin class="h-3.5 w-3.5 shrink-0 text-[var(--ieee-blue)]" aria-hidden="true" />
				<span class="truncate">{event.venue}</span>
			</span>
		</div>

		<div class="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5">
			<a
				href={`/events/${event.slug}`}
				class="inline-flex items-center gap-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ieee-blue)] hover:underline"
			>
				<span>View Event</span>
				<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
			</a>
			{#if isUpcoming && event.registrationUrl}
				<a
					href={event.registrationUrl}
					target="_blank"
					rel="noopener noreferrer"
					class="font-mono text-[11px] font-semibold uppercase text-[var(--ieee-cyan)] hover:underline"
				>
					Register ↗
				</a>
			{/if}
		</div>
	</div>
</article>
