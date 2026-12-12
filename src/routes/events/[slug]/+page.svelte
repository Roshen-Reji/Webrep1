<script lang="ts">
	import {
		ArrowLeft,
		Calendar,
		CalendarPlus,
		Clock,
		ExternalLink,
		MapPin,
		Tag
	} from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import { buildEventJsonLd, serializeJsonLd } from '$lib/utils/jsonld';
	import { buildImageKitOgUrl, renderSafeMarkdown } from '$lib/utils/markdown';

	let { data } = $props();

	const event = $derived(data.event);
	const isUpcoming = $derived(new Date(event.startDate).getTime() >= Date.now());
	const canonicalUrl = $derived(`${data.origin}/events/${event.slug}`);
	const ogImageUrl = $derived(buildImageKitOgUrl(event.coverImageUrl));

	const eventJsonLd = $derived(
		buildEventJsonLd({
			title: event.title,
			summary: event.summary,
			startDate: event.startDate,
			endDate: event.endDate,
			venue: event.venue,
			mode: event.mode,
			feeInr: event.feeInr,
			url: canonicalUrl,
			imageUrl: ogImageUrl ?? event.coverImageUrl,
			organizerName: `${data.siteSettings.branchName} (${event.societyCode})`
		})
	);

	const formattedDateRange = $derived.by(() => {
		const start = new Date(event.startDate);
		if (Number.isNaN(start.getTime())) return '';
		const fmt = (d: Date) =>
			d.toLocaleDateString('en-IN', {
				weekday: 'short',
				day: 'numeric',
				month: 'long',
				year: 'numeric'
			});
		if (!event.endDate) return fmt(start);
		const end = new Date(event.endDate);
		if (Number.isNaN(end.getTime()) || end.toDateString() === start.toDateString()) {
			return fmt(start);
		}
		return `${fmt(start)} – ${fmt(end)}`;
	});
</script>

<svelte:head>
	<title>{event.title} — {data.siteSettings.branchName}</title>
	<meta name="description" content={event.summary} />
	<meta property="og:title" content={event.title} />
	<meta property="og:description" content={event.summary} />
	<meta property="og:type" content="article" />
	<meta property="og:url" content={canonicalUrl} />
	{#if ogImageUrl}
		<meta property="og:image" content={ogImageUrl} />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:image" content={ogImageUrl} />
	{/if}
	{@html '<script type="application/ld+json">' + serializeJsonLd(eventJsonLd) + '</script>'}
</svelte:head>

<article class="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 lg:py-14">
	<div>
		<a
			href="/events"
			class="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text-muted)] hover:text-[var(--ieee-blue)]"
		>
			<ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Back to Events</span>
		</a>
	</div>

	<header class="space-y-5">
		<div class="flex flex-wrap items-center gap-2 font-mono text-xs">
			<span
				class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-0.5 font-semibold uppercase"
				style:color={event.societyColor}
			>
				[{event.societyCode}] {event.societyName}
			</span>
			<span class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-0.5 uppercase text-[var(--text-muted)]">
				{event.mode}
			</span>
			<span
				class={`px-2.5 py-0.5 font-semibold uppercase ${
					event.feeInr === 0
						? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
						: 'bg-[var(--ieee-blue-soft)] text-[var(--ieee-blue)]'
				}`}
			>
				{event.feeInr === 0 ? 'Free Entry' : `₹${event.feeInr}`}
			</span>
			<span class="text-[var(--text-muted)]">
				{isUpcoming ? '● UPCOMING' : '○ COMPLETED'}
			</span>
		</div>

		<h1
			style:view-transition-name={`event-title-${event.slug}`}
			class="font-[var(--font-display)] text-3xl font-bold tracking-tight text-[var(--ieee-navy)] sm:text-4xl lg:text-5xl"
		>
			{event.title}
		</h1>

		<p class="max-w-3xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
			{event.summary}
		</p>
	</header>

	<div class="overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
		<BlurImage
			src={event.coverImageUrl}
			blurhash={event.coverBlurhash}
			alt={event.title}
			aspectRatio="16 / 9"
			priority={true}
			transitionName={`event-poster-${event.slug}`}
			fallbackLabel={event.societyCode}
		/>
	</div>

	<div class="grid gap-8 lg:grid-cols-12">
		<!-- Main Content -->
		<div class="space-y-6 lg:col-span-8">
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
				<h2 class="border-b border-[var(--border-hairline)] pb-3 font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
					[ EVENT BRIEF &amp; SYLLABUS ]
				</h2>
				<div class="prose-editorial mt-5 space-y-3 text-sm leading-relaxed text-[var(--text-primary)] sm:text-base">
					{@html renderSafeMarkdown(event.contentMarkdown)}
				</div>

				{#if event.tags.length > 0}
					<div class="mt-6 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-4">
						<Tag class="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
						{#each event.tags as t (t.slug)}
							<a
								href={`/events?tag=${encodeURIComponent(t.slug)}`}
								class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
							>
								#{t.name}
							</a>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		<!-- Logistics Sidebar -->
		<aside class="space-y-4 lg:col-span-4">
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
				<h2 class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
					[ LOGISTICS &amp; REGISTRATION ]
				</h2>

				<dl class="mt-4 space-y-3.5 text-sm">
					<div class="flex items-start gap-2.5">
						<Calendar class="mt-0.5 h-4 w-4 shrink-0 text-[var(--ieee-blue)]" aria-hidden="true" />
						<div>
							<dt class="font-mono text-[10px] uppercase text-[var(--text-muted)]">Date</dt>
							<dd class="font-medium text-[var(--ieee-navy)]">{formattedDateRange}</dd>
						</div>
					</div>

					{#if event.timeLabel}
						<div class="flex items-start gap-2.5">
							<Clock class="mt-0.5 h-4 w-4 shrink-0 text-[var(--ieee-blue)]" aria-hidden="true" />
							<div>
								<dt class="font-mono text-[10px] uppercase text-[var(--text-muted)]">Schedule</dt>
								<dd class="font-medium text-[var(--ieee-navy)]">{event.timeLabel}</dd>
							</div>
						</div>
					{/if}

					<div class="flex items-start gap-2.5">
						<MapPin class="mt-0.5 h-4 w-4 shrink-0 text-[var(--ieee-blue)]" aria-hidden="true" />
						<div>
							<dt class="font-mono text-[10px] uppercase text-[var(--text-muted)]">Venue</dt>
							<dd class="font-medium text-[var(--ieee-navy)]">{event.venue}</dd>
						</div>
					</div>
				</dl>

				<div class="mt-5 space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
					{#if event.registrationUrl && isUpcoming}
						<a
							href={event.registrationUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="btn-join-shimmer flex w-full items-center justify-center gap-2 bg-[var(--ieee-blue)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ieee-navy)]"
						>
							<span>Register Now</span>
							<ExternalLink class="h-4 w-4" aria-hidden="true" />
						</a>
					{/if}

					<a
						href={`/events/${event.slug}/calendar.ics`}
						download={`${event.slug}.ics`}
						class="flex w-full items-center justify-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 font-mono text-xs font-semibold text-[var(--ieee-navy)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
					>
						<CalendarPlus class="h-4 w-4 text-[var(--ieee-blue)]" aria-hidden="true" />
						<span>Add to Calendar (.ics)</span>
					</a>
				</div>
			</div>
		</aside>
	</div>

	{#if data.photos.length > 0}
		<section class="space-y-4">
			<h2 class="font-[var(--font-display)] text-xl font-bold text-[var(--ieee-navy)]">
				Event Photos
			</h2>
			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each data.photos as photo (photo.id)}
					<figure class="border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
						<BlurImage
							src={photo.imageUrl}
							blurhash={photo.blurhash}
							alt={photo.title}
							aspectRatio="4 / 3"
						/>
						{#if photo.caption || photo.title}
							<figcaption class="border-t border-[var(--border-hairline)] p-3 text-xs text-[var(--text-muted)]">
								{photo.caption ?? photo.title}
							</figcaption>
						{/if}
					</figure>
				{/each}
			</div>
		</section>
	{/if}
</article>
