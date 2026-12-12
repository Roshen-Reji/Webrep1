<script lang="ts">
	import { ArrowRight, Calendar, CalendarPlus, Clock, ExternalLink, MapPin } from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import type { PublicEvent } from '$lib/server/public-data';

	let {
		event = null,
		contactEmail = 'sb.cek@ieee.org'
	}: {
		event?: PublicEvent | null;
		contactEmail?: string;
	} = $props();

	const formattedDate = $derived.by(() => {
		if (!event) return '';
		const d = new Date(event.startDate);
		if (Number.isNaN(d.getTime())) return '';
		return d.toLocaleDateString('en-IN', {
			weekday: 'short',
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		});
	});
</script>

{#if event}
	{@const isUpcoming = new Date(event.startDate).getTime() >= Date.now()}
	<article class="grid overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:grid-cols-12">
		<a
			href={`/events/${event.slug}`}
			class="block border-b border-[var(--border-hairline)] lg:col-span-6 lg:border-r lg:border-b-0"
		>
			<BlurImage
				src={event.coverImageUrl}
				blurhash={event.coverBlurhash}
				alt={event.title}
				aspectRatio="16 / 10"
				transitionName={`event-poster-${event.slug}`}
				fallbackLabel={`${event.societyCode} SPOTLIGHT`}
			/>
		</a>

		<div class="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
			<div>
				<div class="flex flex-wrap items-center gap-2 font-mono text-xs">
					<span
						class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 font-semibold uppercase"
						style:color={event.societyColor}
					>
						[{event.societyCode}] {event.societyName}
					</span>
					<span class="border border-[var(--border-hairline)] px-2.5 py-0.5 uppercase text-[var(--text-muted)]">
						{event.mode}
					</span>
					<span
						class={`px-2.5 py-0.5 font-semibold uppercase ${
							event.feeInr === 0
								? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
								: 'bg-[var(--ieee-blue-soft)] text-[var(--ieee-sky)]'
						}`}
					>
						{event.feeInr === 0 ? 'Free Entry' : `₹${event.feeInr}`}
					</span>
				</div>

				<h3
					style:view-transition-name={`event-title-${event.slug}`}
					class="mt-4 font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ieee-ink)] sm:text-3xl"
				>
					<a href={`/events/${event.slug}`} class="hover:text-[var(--ieee-sky)]">
						{event.title}
					</a>
				</h3>

				<p class="mt-3 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
					{event.summary}
				</p>

				<dl class="mt-6 grid gap-3 border-t border-[var(--border-hairline)] pt-5 font-mono text-xs sm:grid-cols-2">
					<div class="flex items-start gap-2">
						<Calendar class="mt-0.5 h-4 w-4 shrink-0 text-[var(--ieee-sky)]" aria-hidden="true" />
						<div>
							<dt class="text-[10px] uppercase text-[var(--text-muted)]">Date</dt>
							<dd class="font-medium text-[var(--ieee-ink)]">{formattedDate}</dd>
						</div>
					</div>
					<div class="flex items-start gap-2">
						<MapPin class="mt-0.5 h-4 w-4 shrink-0 text-[var(--ieee-sky)]" aria-hidden="true" />
						<div>
							<dt class="text-[10px] uppercase text-[var(--text-muted)]">Venue</dt>
							<dd class="font-medium text-[var(--ieee-ink)]">{event.venue}</dd>
						</div>
					</div>
					{#if event.timeLabel}
						<div class="flex items-start gap-2 sm:col-span-2">
							<Clock class="mt-0.5 h-4 w-4 shrink-0 text-[var(--ieee-sky)]" aria-hidden="true" />
							<div>
								<dt class="text-[10px] uppercase text-[var(--text-muted)]">Schedule</dt>
								<dd class="font-medium text-[var(--ieee-ink)]">{event.timeLabel}</dd>
							</div>
						</div>
					{/if}
				</dl>
			</div>

			<div class="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--border-hairline)] pt-5">
				{#if event.registrationUrl && isUpcoming}
					<a
						href={event.registrationUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="btn-join-shimmer inline-flex items-center gap-2 bg-[var(--ieee-blue)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:opacity-95"
					>
						<span>Register Now</span>
						<ExternalLink class="h-4 w-4" aria-hidden="true" />
					</a>
				{/if}

				<a
					href={`/events/${event.slug}`}
					class="inline-flex items-center gap-2 bg-[var(--ieee-blue)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:opacity-95"
				>
					<span>Event Brief</span>
					<ArrowRight class="h-4 w-4" aria-hidden="true" />
				</a>

				<a
					href={`/events/${event.slug}/calendar.ics`}
					download={`${event.slug}.ics`}
					class="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 font-mono text-xs font-semibold text-[var(--ieee-ink)] hover:border-[var(--ieee-blue)]"
				>
					<CalendarPlus class="h-4 w-4 text-[var(--ieee-sky)]" aria-hidden="true" />
					<span>Add to Calendar (.ics)</span>
				</a>
			</div>
		</div>
	</article>
{:else}
	<!-- Graceful Spotlight Fallback when DB has zero events seeded yet -->
	<article class="bg-engineering-grid grid gap-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
		<div class="space-y-3 lg:col-span-8">
			<span class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-sky)]">
				[ FLAGSHIP SPOTLIGHT // SYNERGIO &amp; EXCELSIOR ]
			</span>
			<h3 class="font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-ink)] sm:text-3xl">
				All-Kerala Flagship Technical Summits &amp; Chapter Bootcamps
			</h3>
			<p class="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
				IEEE SB CE Kidangoor hosts flagship multi-track workshops, coding marathons, and
				inter-college engineering fests every academic year. Approved schedules and `.ics` calendar
				exports publish here automatically.
			</p>
		</div>
		<div class="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
			<a
				href="/events"
				class="inline-flex items-center gap-2 bg-[var(--ieee-blue)] px-5 py-3 text-sm font-semibold text-white"
			>
				<span>Browse Events</span>
				<ArrowRight class="h-4 w-4" aria-hidden="true" />
			</a>
			<a
				href={`mailto:${contactEmail}`}
				class="inline-flex items-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 font-mono text-xs font-semibold text-[var(--ieee-ink)]"
			>
				{contactEmail}
			</a>
		</div>
	</article>
{/if}
