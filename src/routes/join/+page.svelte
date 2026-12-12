<script lang="ts">
	import { getContext } from 'svelte';
	import {
		ArrowRight,
		Award,
		BookOpen,
		CheckCircle2,
		ExternalLink,
		Globe,
		Layers,
		Mail,
		Users
	} from 'lucide-svelte';
	import AsciiFrame from '$lib/components/motion/AsciiFrame.svelte';

	let { data } = $props();

	const joinModal = getContext<{ open: () => void } | undefined>('join-ieee-modal');

	const steps = [
		{
			step: '01',
			title: 'Create Your IEEE Account',
			description:
				'Visit the official IEEE Student Membership portal and register with your full name and active student email address.'
		},
		{
			step: '02',
			title: 'Select College of Engineering Kidangoor',
			description:
				'Search for "College of Engineering Kidangoor" under the school / Student Branch field so your membership maps to IEEE SB CE KGR (Region 10, Kerala Section).'
		},
		{
			step: '03',
			title: 'Add Technical Chapters & Share Member ID',
			description:
				'Optionally add Computer Society (CS), Women in Engineering (WIE), Power & Energy Society (PES), or Robotics & Automation (RAS), then share your IEEE Member ID with the CEK branch membership desk.'
		}
	];

	const chapterAddons = [
		{
			code: 'IEEE STUDENT',
			title: 'Core IEEE Student Membership',
			note: 'Annual student membership fee (India / Region 10 discounted half-year & full-year rates shown on IEEE.org checkout).',
			highlights: [
				'IEEE.org email alias & Collabratec community',
				'IEEE Spectrum digital subscription & IEEEXtreme eligibility',
				'Student discounts on CEK, Kerala Section & Region 10 events'
			]
		},
		{
			code: 'CS / PES / RAS',
			title: 'Technical Society Add-Ons',
			note: 'Optional student chapter subscriptions selected alongside or after core membership.',
			highlights: [
				'IEEE Computer Society Digital Library & coding tracks',
				'IEEE Power & Energy Society (PES) smart-grid resources',
				'IEEE Robotics & Automation Society (RAS) hardware cohorts'
			]
		},
		{
			code: 'WIE',
			title: 'IEEE Women in Engineering (WIE)',
			note: 'Complimentary for IEEE Student Members when added during checkout.',
			highlights: [
				'Leadership fellowships & outreach tracks at CE Kidangoor',
				'Mentorship network across Kerala Section WIE Affinity Groups',
				'Open to all IEEE student members supporting inclusivity in STEM'
			]
		}
	];

	const externalResources = [
		{ name: 'IEEE.org Official', url: 'https://www.ieee.org' },
		{ name: 'IEEE Xplore Digital Library', url: 'https://ieeexplore.ieee.org' },
		{ name: 'IEEE Collabratec', url: 'https://ieee-collabratec.ieee.org' },
		{ name: 'IEEE Kerala Section', url: 'https://ieeekerala.org' },
		{ name: 'IEEE Region 10', url: 'https://www.ieeer10.org' }
	];
</script>

<svelte:head>
	<title>Join IEEE — {data.siteSettings.branchName}</title>
	<meta
		name="description"
		content="Step-by-step guide for College of Engineering Kidangoor students to join IEEE Student Branch CE KGR and access CS, WIE, PES, and RAS chapters."
	/>
</svelte:head>

<section class="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6 lg:py-16">
	<!-- Header Hero Card -->
	<div
		data-section-label="Join IEEE"
		class="bg-engineering-grid border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-10"
	>
		<AsciiFrame
			headingTag="h1"
			index="JOIN"
			tag="STUDENT ONBOARDING"
			title="Become an IEEE Member at CE Kidangoor"
			subtitle="Join the world's largest technical professional organization through our Student Branch (Est. 2015) and accelerate your engineering journey."
			status="OPEN FOR ALL DEPARTMENTS"
		/>

		<div class="mt-8 flex flex-wrap items-center gap-3.5">
			<a
				href={data.siteSettings.joinIeeeUrl}
				target="_blank"
				rel="noopener noreferrer"
				class="btn-join-shimmer inline-flex items-center gap-2 bg-[var(--ieee-blue)] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--ieee-navy)]"
			>
				<span>Proceed to Official IEEE Checkout</span>
				<ExternalLink class="h-4 w-4" aria-hidden="true" />
			</a>

			<button
				type="button"
				onclick={() => joinModal?.open()}
				class="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-3 text-sm font-semibold text-[var(--ieee-navy)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
			>
				<span>Quick Checklist Modal</span>
				<ArrowRight class="h-4 w-4" aria-hidden="true" />
			</button>
		</div>
	</div>

	<!-- 3-Step Guide -->
	<div class="space-y-6" data-section-label="Steps">
		<AsciiFrame
			index="01"
			tag="3-STEP GUIDE"
			title="How Registration Works"
			subtitle="Follow these three steps so your membership links directly to College of Engineering Kidangoor."
		/>

		<div class="grid gap-4 md:grid-cols-3">
			{#each steps as item (item.step)}
				<article class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
					<span class="font-mono text-xs font-bold text-[var(--ieee-blue)]">[ STEP {item.step} ]</span>
					<h2 class="mt-3 font-[var(--font-display)] text-lg font-bold text-[var(--ieee-navy)]">
						{item.title}
					</h2>
					<p class="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
						{item.description}
					</p>
				</article>
			{/each}
		</div>
	</div>

	<!-- Tiers & Chapter Guidance -->
	<div class="space-y-6" data-section-label="Tiers">
		<AsciiFrame
			index="02"
			tag="TIERS &amp; CHAPTERS"
			title="Membership &amp; Society Add-Ons"
			subtitle="Student membership fees and regional promos (half-year / full-year student rates) are billed directly by IEEE.org."
		/>

		<div class="grid gap-4 lg:grid-cols-3">
			{#each chapterAddons as tier (tier.code)}
				<article class="flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
					<div>
						<span class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--ieee-blue)]">
							{tier.code}
						</span>
						<h3 class="mt-4 font-[var(--font-display)] text-lg font-bold text-[var(--ieee-navy)]">
							{tier.title}
						</h3>
						<p class="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">{tier.note}</p>

						<ul class="mt-4 space-y-2 border-t border-[var(--border-hairline)] pt-4">
							{#each tier.highlights as point}
								<li class="flex items-start gap-2 text-sm text-[var(--ieee-navy)]">
									<CheckCircle2 class="mt-0.5 h-4 w-4 shrink-0 text-[var(--ieee-cyan)]" aria-hidden="true" />
									<span>{point}</span>
								</li>
							{/each}
						</ul>
					</div>
				</article>
			{/each}
		</div>
	</div>

	<!-- Active Units + Benefits -->
	<div class="grid gap-6 lg:grid-cols-2" data-section-label="Chapters">
		<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
			<div class="flex items-center gap-2 font-mono text-xs text-[var(--ieee-blue)]">
				<Layers class="h-4 w-4" aria-hidden="true" />
				<span>ACTIVE CHAPTERS AT CE KIDANGOOR</span>
			</div>
			<div class="mt-4 space-y-3">
				{#each data.societies as soc (soc.id)}
					<div class="flex items-start justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
						<div>
							<p class="font-mono text-xs font-bold" style:color={soc.accentColor}>[{soc.shortCode}]</p>
							<p class="mt-0.5 text-sm font-semibold text-[var(--ieee-navy)]">{soc.name}</p>
							{#if soc.description}
								<p class="mt-1 text-xs text-[var(--text-muted)]">{soc.description}</p>
							{/if}
						</div>
						<a
							href={`/events?society=${encodeURIComponent(soc.slug)}`}
							class="shrink-0 font-mono text-xs text-[var(--ieee-blue)] hover:underline"
						>
							Events &rarr;
						</a>
					</div>
				{/each}
			</div>
		</div>

		<div class="space-y-4">
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
				<div class="flex items-center gap-2 font-mono text-xs text-[var(--ieee-blue)]">
					<Globe class="h-4 w-4" aria-hidden="true" />
					<span>IEEE RESOURCES &amp; PORTALS</span>
				</div>
				<ul class="mt-4 divide-y divide-[var(--border-hairline)]">
					{#each externalResources as res (res.url)}
						<li class="py-2.5">
							<a
								href={res.url}
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-center justify-between text-sm font-medium text-[var(--ieee-navy)] hover:text-[var(--ieee-blue)]"
							>
								<span class="inline-flex items-center gap-2">
									<BookOpen class="h-3.5 w-3.5 text-[var(--ieee-cyan)]" aria-hidden="true" />
									<span>{res.name}</span>
								</span>
								<ExternalLink class="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</div>

			<div class="border border-[var(--ieee-blue)] bg-[var(--bg-surface)] p-6">
				<div class="flex items-center gap-2 font-mono text-xs text-[var(--ieee-blue)]">
					<Users class="h-4 w-4" aria-hidden="true" />
					<span>MEMBERSHIP HELP DESK</span>
				</div>
				<h3 class="mt-2 font-[var(--font-display)] text-lg font-bold text-[var(--ieee-navy)]">
					Need assistance or fee voucher guidance?
				</h3>
				<p class="mt-1.5 text-sm text-[var(--text-muted)]">
					Reach our Membership Development Lead and Student Branch leadership directly for campus
					drives, renewals, or society transfers.
				</p>
				<div class="mt-4 flex flex-wrap items-center gap-3">
					<a
						href={`mailto:${data.siteSettings.contactEmail}?subject=IEEE%20Membership%20Inquiry%20-%20CE%20Kidangoor`}
						class="inline-flex items-center gap-2 bg-[var(--ieee-blue)] px-4 py-2 text-xs font-semibold text-white"
					>
						<Mail class="h-3.5 w-3.5" aria-hidden="true" />
						<span>{data.siteSettings.contactEmail}</span>
					</a>
					<a
						href="/execom"
						class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] px-3.5 py-2 font-mono text-xs text-[var(--ieee-navy)] hover:border-[var(--ieee-blue)]"
					>
						<Award class="h-3.5 w-3.5 text-[var(--ieee-cyan)]" aria-hidden="true" />
						<span>Meet the Execom</span>
					</a>
				</div>
			</div>
		</div>
	</div>
</section>
