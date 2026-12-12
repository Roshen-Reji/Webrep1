<script lang="ts">
	import { getContext } from 'svelte';
	import {
		ArrowRight,
		Award,
		BookOpen,
		Calendar,
		Compass,
		ExternalLink,
		Layers,
		Sparkles,
		Users
	} from 'lucide-svelte';
	import AsciiFrame from '$lib/components/motion/AsciiFrame.svelte';
	import { reveal } from '$lib/components/motion/reveal';
	import DotMatrixCanvas from '$lib/components/tactile/DotMatrixCanvas.svelte';
	import DotMatrixCounter from '$lib/components/tactile/DotMatrixCounter.svelte';
	import FeaturedEventSpotlight from '$lib/components/tactile/FeaturedEventSpotlight.svelte';
	import InteractiveHeadline from '$lib/components/tactile/InteractiveHeadline.svelte';
	import TeamShowcase from '$lib/components/tactile/TeamShowcase.svelte';
	import UpcomingEventsDeck from '$lib/components/tactile/UpcomingEventsDeck.svelte';
	import { buildOrganizationJsonLd, serializeJsonLd } from '$lib/utils/jsonld';

	let { data } = $props();

	const joinModal = getContext<{ open: () => void } | undefined>('join-ieee-modal');

	const orgJsonLd = $derived(
		buildOrganizationJsonLd({
			name: data.siteSettings.branchName,
			url: data.origin,
			foundingYear: data.siteSettings.foundingYear,
			email: data.siteSettings.contactEmail
		})
	);

	const ieeeBenefits = [
		{
			code: '01',
			title: 'IEEE Xplore Digital Library',
			body: 'Student access to peer-reviewed journals, IEEE standards, conference proceedings, and cutting-edge engineering publications.',
			icon: BookOpen
		},
		{
			code: '02',
			title: 'Global Chapters & Mentorship',
			body: 'Collaborate inside CS, WIE, PES, and RAS chapters at CE Kidangoor alongside Kerala Section and Region 10 mentors.',
			icon: Users
		},
		{
			code: '03',
			title: 'Competitions, Travel Grants & Scholarships',
			body: 'Compete in IEEEXtreme, earn IEEE student branch awards, and apply for IEEE scholarships and project funding.',
			icon: Award
		}
	];
</script>

<svelte:head>
	<title>{data.siteSettings.branchName} — Official IEEE Student Branch Portal (Est. {data.siteSettings.foundingYear})</title>
	<meta
		name="description"
		content="Official web platform of IEEE Student Branch, College of Engineering Kidangoor (Est. 2015). Discover upcoming events, inverted societies pyramid, Main SB team, achievements, and Join IEEE guide."
	/>
	<meta property="og:title" content={`${data.siteSettings.branchName} — Est. ${data.siteSettings.foundingYear}`} />
	<meta
		property="og:description"
		content="Advancing Engineering for Humanity at College of Engineering Kidangoor through CS, WIE, PES, and RAS student chapters."
	/>
	<meta property="og:type" content="website" />
	{@html '<script type="application/ld+json">' + serializeJsonLd(orgJsonLd) + '</script>'}
</svelte:head>

<!-- 01 // HERO WITH INTERACTIVE LETTER-TO-GLYPH MORPH -->
<section
	id="sec-hero"
	data-section-label="Hero"
	class="relative overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
>
	<div class="pointer-events-none absolute inset-0 opacity-90">
		<DotMatrixCanvas showWatermark={true} />
	</div>

	<div class="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:py-28">
		<div class="max-w-3xl">
			<div class="inline-flex flex-wrap items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-1 font-mono text-xs text-[var(--ieee-sky)]">
				<span aria-hidden="true" class="h-1.5 w-1.5 bg-[var(--ieee-cyan)]"></span>
				<span>EST. {data.siteSettings.foundingYear} • CE KIDANGOOR</span>
			</div>

			<InteractiveHeadline />

			<p class="mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
				The official IEEE Student Branch at College of Engineering Kidangoor — uniting student
				innovators since {data.siteSettings.foundingYear} through technical chapters, peer mentorship,
				and Kerala Section initiatives.
			</p>

			<div class="mt-8 flex flex-wrap items-center gap-3.5">
				<button
					type="button"
					onclick={() => joinModal?.open()}
					class="btn-join-shimmer inline-flex items-center gap-2 bg-[var(--ieee-blue)] px-6 py-3 text-sm font-semibold text-white transition-transform hover:opacity-95 active:scale-95"
				>
					<span>Join IEEE</span>
					<ArrowRight class="h-4 w-4" aria-hidden="true" />
				</button>

				<a
					href="/events"
					class="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-5 py-3 text-sm font-semibold text-[var(--ieee-ink)] transition-colors hover:border-[var(--ieee-blue)]"
				>
					<Calendar class="h-4 w-4 text-[var(--ieee-sky)]" aria-hidden="true" />
					<span>Explore Events</span>
				</a>

				<a
					href="/societies"
					class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-4 py-3 font-mono text-xs font-medium text-[var(--ieee-sky)] transition-colors hover:border-[var(--ieee-blue)]"
				>
					<Layers class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Societies Pyramid</span>
				</a>
			</div>

			<div class="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--border-hairline)] pt-5 font-mono text-xs text-[var(--text-muted)]">
				<span>OU CODE // CE KIDANGOOR</span>
				<span>REGION 10 // KERALA SECTION</span>
				<span>UNITS // {data.societies.map((s) => s.shortCode).join(' · ')}</span>
			</div>
		</div>
	</div>
</section>

<!-- 02 // WABI.AI-STYLE UPCOMING EVENTS HORIZONTAL DECK -->
<section
	id="sec-upcoming"
	data-section-label="Upcoming"
	class="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] py-14 sm:py-16"
>
	<div class="mx-auto max-w-7xl space-y-8 px-4 sm:px-6">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div class="max-w-2xl">
				<AsciiFrame
					index="01"
					tag={data.showingPastHighlight ? 'RECENT HIGHLIGHTS DECK' : 'UPCOMING DECK'}
					title={data.showingPastHighlight ? 'Recent Branch Highlights' : 'Upcoming Technical Deck'}
					subtitle={data.showingPastHighlight
						? 'Swipe or click pills above to browse recently hosted IEEE SB CE KGR workshops while new sessions are finalized.'
						: 'Swipe through upcoming workshops and talks—top controls synchronize automatically with centered cards.'}
					status={data.hasUpcomingEvents ? '● REGISTRATION OPEN' : 'ARCHIVE HIGHLIGHTS'}
				/>
			</div>

			<a
				href="/events"
				class="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 font-mono text-xs font-semibold text-[var(--ieee-ink)] transition-colors hover:border-[var(--ieee-blue)]"
			>
				<span>All Events</span>
				<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
			</a>
		</div>

		<UpcomingEventsDeck events={data.deckEvents} showingPastHighlight={data.showingPastHighlight} />
	</div>
</section>

<!-- 03 // FEATURED EVENT SPOTLIGHT -->
<section
	id="sec-featured"
	data-section-label="Featured"
	class="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-14 sm:py-16"
>
	<div class="mx-auto max-w-7xl space-y-8 px-4 sm:px-6">
		<AsciiFrame
			index="02"
			tag="FEATURED SPOTLIGHT"
			title="Flagship Session Focus"
			subtitle="Direct registration, schedule breakdown, and `.ics` calendar export for our primary highlighted session."
			status="SPOTLIGHT"
		/>

		<FeaturedEventSpotlight event={data.spotlightEvent} contactEmail={data.siteSettings.contactEmail} />
	</div>
</section>

<!-- 04 // YUTORI-STYLE MAIN SB CORE TEAM -->
<section
	id="sec-team"
	data-section-label="Team"
	class="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] py-14 sm:py-16"
>
	<div class="mx-auto max-w-7xl px-4 sm:px-6">
		<TeamShowcase
			mode="home-core"
			termLabel={data.mainTeam.termLabel}
			coreMembers={data.mainTeam.coreMembers}
		/>
	</div>
</section>

<!-- 05 // DYNAMIC DOT-MATRIX IMPACT COUNTERS -->
<section
	id="sec-impact"
	data-section-label="Impact"
	class="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-14 sm:py-16"
>
	<div class="mx-auto max-w-7xl px-4 sm:px-6">
		<AsciiFrame
			index="04"
			tag="LIVE METRICS"
			title="Impact in Numbers"
			subtitle="Verified cumulative community milestones calculated from branch records and published activities since 2015."
			status="EST. 2015"
		/>

		<div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
			<DotMatrixCounter
				index="M01"
				value={data.impact.members}
				label="Active & Alumni Members"
				note="Student & faculty members recorded across execom terms"
			/>
			<DotMatrixCounter
				index="M02"
				value={data.impact.events}
				label="Workshops & Events"
				note="Published technical talks, hackathons, and flagship sessions"
			/>
			<DotMatrixCounter
				index="M03"
				value={data.impact.awards}
				label="Awards & Recognitions"
				note="IEEE Kerala Section, Region 10, and national honours"
			/>
			<DotMatrixCounter
				index="M04"
				value={data.impact.yearsActive}
				label="Years of Engineering Impact"
				note={`Continuously chartered at CE Kidangoor since ${data.siteSettings.foundingYear}`}
			/>
		</div>
	</div>
</section>

<!-- 06 // NOTABLE ACHIEVEMENTS + WHY IEEE & JOIN CTA -->
<section
	id="sec-honours"
	data-section-label="Honours"
	class="mx-auto max-w-7xl space-y-14 px-4 py-14 sm:px-6 lg:py-20"
>
	{#if data.featuredAchievements.length > 0}
		<div>
			<div class="flex flex-wrap items-end justify-between gap-4">
				<AsciiFrame
					index="05"
					tag="HALL OF MERIT"
					title="Notable Branch Achievements"
					subtitle="Recognitions, grants, and student milestones across IEEE Kerala Section and Region 10."
				/>
				<a
					href="/achievements"
					class="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 font-mono text-xs font-semibold text-[var(--ieee-ink)] hover:border-[var(--ieee-blue)]"
				>
					<span>All Achievements</span>
					<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
				</a>
			</div>

			<div class="mt-8 grid gap-4 md:grid-cols-3">
				{#each data.featuredAchievements as ach, i (ach.id)}
					<a
						href={`/achievements#${ach.slug}`}
						use:reveal={{ delay: i * 50 }}
						class="group flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-[var(--ieee-blue)]"
					>
						<div>
							<div class="flex items-center justify-between gap-2 font-mono text-xs">
								<span class="bg-[var(--ieee-blue-soft)] px-2 py-0.5 font-semibold text-[var(--ieee-sky)]">
									{ach.year}
								</span>
								{#if ach.societyCode}
									<span class="text-[var(--text-muted)]">[{ach.societyCode}]</span>
								{/if}
							</div>

							<h3 class="mt-4 font-[var(--font-display)] text-lg font-bold text-[var(--ieee-ink)] group-hover:text-[var(--ieee-sky)]">
								{ach.title}
							</h3>
							<p class="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--text-muted)]">
								{ach.summary}
							</p>
						</div>

						<div class="mt-5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[var(--ieee-sky)]">
							<span>Read Full Story</span>
							<ArrowRight class="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
						</div>
					</a>
				{/each}
			</div>
		</div>
	{/if}

	<div>
		<AsciiFrame
			index="06"
			tag="IEEE MEMBERSHIP"
			title="Why Join IEEE at CE Kidangoor?"
			subtitle="Unlock global engineering standards, local mentorship, and career-defining leadership opportunities from your first semester."
		/>

		<div class="mt-8 grid gap-4 md:grid-cols-3">
			{#each ieeeBenefits as item (item.code)}
				{@const Icon = item.icon}
				<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
					<div class="flex items-center justify-between">
						<span class="font-mono text-xs text-[var(--ieee-sky)]">[{item.code}]</span>
						<Icon class="h-4 w-4 text-[var(--ieee-cyan)]" aria-hidden="true" />
					</div>
					<h3 class="mt-4 font-[var(--font-display)] text-lg font-bold text-[var(--ieee-ink)]">
						{item.title}
					</h3>
					<p class="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
						{item.body}
					</p>
				</div>
			{/each}
		</div>

		<div class="bg-engineering-grid mt-8 border border-[var(--ieee-blue)] bg-[var(--bg-surface)] p-6 sm:p-10">
			<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
				<div class="max-w-2xl">
					<div class="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--ieee-sky)]">
						<Sparkles class="h-3.5 w-3.5" aria-hidden="true" />
						<span>OPEN TO ALL CE KIDANGOOR STUDENTS</span>
					</div>
					<h3 class="mt-2 font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ieee-ink)] sm:text-3xl">
						Ready to start your IEEE journey at CEK?
					</h3>
					<p class="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
						Select College of Engineering Kidangoor during IEEE registration, explore our
						societies pyramid, and reach us at
						<a href={`mailto:${data.siteSettings.contactEmail}`} class="font-mono font-medium text-[var(--ieee-sky)] hover:underline">
							{data.siteSettings.contactEmail}
						</a>
						for onboarding support.
					</p>
				</div>

				<div class="flex flex-wrap items-center gap-3">
					<a
						href="/join"
						class="inline-flex items-center gap-2 bg-[var(--ieee-blue)] px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95"
					>
						<span>Membership Guide</span>
						<ArrowRight class="h-4 w-4" aria-hidden="true" />
					</a>
					<a
						href={data.siteSettings.joinIeeeUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-3 text-sm font-semibold text-[var(--ieee-ink)] hover:border-[var(--ieee-blue)]"
					>
						<span>IEEE.org Portal</span>
						<ExternalLink class="h-4 w-4" aria-hidden="true" />
					</a>
					<a
						href="/societies"
						class="inline-flex items-center gap-1.5 px-3 py-3 font-mono text-xs text-[var(--text-muted)] hover:text-[var(--ieee-sky)]"
					>
						<Compass class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Societies Pyramid</span>
					</a>
				</div>
			</div>
		</div>
	</div>
</section>
