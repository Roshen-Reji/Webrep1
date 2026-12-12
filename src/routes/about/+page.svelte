<script lang="ts">
	import { ArrowRight, Compass, Mail, MapPin, ShieldCheck } from 'lucide-svelte';
	import AsciiFrame from '$lib/components/motion/AsciiFrame.svelte';
	import { reveal } from '$lib/components/motion/reveal';
	import MemberCard from '$lib/components/public/MemberCard.svelte';
	import MemoryLane from '$lib/components/public/MemoryLane.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>About &amp; Memory Lane — {data.siteSettings.branchName}</title>
	<meta
		name="description"
		content="Mission, history since 2015, Faculty Counselors, and Memory Lane timeline of IEEE Student Branch, College of Engineering Kidangoor."
	/>
</svelte:head>

<section class="mx-auto max-w-7xl space-y-16 px-4 py-12 sm:px-6 lg:py-16">
	<!-- Mission & Overview -->
	<div class="space-y-6" data-section-label="About">
		<AsciiFrame
			headingTag="h1"
			index="ABOUT"
			tag={`EST. ${data.foundingYear}`}
			title="Advancing Technology for Humanity at CE Kidangoor"
			subtitle="Chartered in 2015, IEEE Student Branch College of Engineering Kidangoor builds practical engineering leadership through peer workshops, standards-driven projects, and global IEEE collaboration."
			status="REGION 10 // KERALA SECTION"
		/>

		<div class="grid gap-4 md:grid-cols-3">
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
				<span class="font-mono text-xs text-[var(--ieee-blue)]">[ MISSION ]</span>
				<h2 class="mt-3 font-[var(--font-display)] text-lg font-bold text-[var(--ieee-navy)]">
					Hands-On Engineering Culture
				</h2>
				<p class="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
					Bridge academic coursework with real-world software, power systems, robotics, and hardware
					prototyping led by student peers and industry mentors.
				</p>
			</div>

			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
				<span class="font-mono text-xs text-[var(--ieee-blue)]">[ VISION ]</span>
				<h2 class="mt-3 font-[var(--font-display)] text-lg font-bold text-[var(--ieee-navy)]">
					Inclusive Technical Leadership
				</h2>
				<p class="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
					Empower every undergraduate across departments at CE Kidangoor through specialized IEEE
					societies including CS, WIE, PES, and RAS.
				</p>
			</div>

			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
				<span class="font-mono text-xs text-[var(--ieee-blue)]">[ GOVERNANCE ]</span>
				<h2 class="mt-3 font-[var(--font-display)] text-lg font-bold text-[var(--ieee-navy)]">
					Transparent Records &amp; Continuity
				</h2>
				<p class="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
					Every Execom roster, technical event, achievement, and archival photo gallery is preserved
					and faculty-audited for lasting institutional memory.
				</p>
			</div>
		</div>
	</div>

	<!-- Memory Lane Timeline -->
	<div id="memory-lane" class="space-y-8" data-section-label="Memory Lane">
		<AsciiFrame
			index="TIMELINE"
			tag="MEMORY LANE"
			title={`From ${data.foundingYear} to Present`}
			subtitle="A scroll-linked institutional timeline celebrating our founding charter, technical chapters, and key student branch milestones."
			status="EST. 2015"
		/>

		<MemoryLane foundingYear={data.foundingYear} milestones={data.milestones} />
	</div>

	<!-- Faculty Counselors -->
	<div class="space-y-6" data-section-label="Faculty">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<AsciiFrame
				index="FACULTY"
				tag="ADVISORS"
				title="Branch Counselors &amp; Faculty Advisors"
				subtitle="Faculty mentors guiding IEEE Student Branch governance, chapter charters, and student initiatives."
			/>
			<a
				href="/execom"
				class="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 font-mono text-xs font-semibold text-[var(--ieee-navy)] hover:border-[var(--ieee-blue)]"
			>
				<span>Full Execom Directory</span>
				<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
			</a>
		</div>

		{#if data.faculty.length > 0}
			<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
				{#each data.faculty as fac, i (fac.id)}
					<div use:reveal={{ delay: i * 40 }} class="h-full">
						<MemberCard
							name={fac.name}
							role={fac.role}
							societyCode="FACULTY"
							subtitle={fac.department}
							message={fac.message ?? ''}
							imageUrl={fac.imageUrl}
							blurhash={fac.blurhash}
						/>
					</div>
				{/each}
			</div>
		{:else}
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-muted)]">
				<div class="flex items-center gap-2 font-mono text-xs uppercase text-[var(--ieee-blue)]">
					<ShieldCheck class="h-4 w-4" aria-hidden="true" />
					<span>Faculty Oversight</span>
				</div>
				<p class="mt-2">
					IEEE SB CE Kidangoor operates under the Branch Counselor and Chapter Advisors from College
					of Engineering Kidangoor. Approved faculty profiles appear automatically once published.
				</p>
			</div>
		{/if}
	</div>

	<!-- Campus Location & Contact -->
	<div
		data-section-label="Campus"
		class="grid gap-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 lg:grid-cols-2 lg:items-center"
	>
		<div>
			<span class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
				[ CAMPUS FIND US ]
			</span>
			<h2 class="mt-2 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
				College of Engineering Kidangoor
			</h2>
			<p class="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
				Kidangoor South P.O., Kottayam District, Kerala — 686583, India. Affiliated with APJ Abdul
				Kalam Technological University (KTU) under Co-operative Academy of Professional Education
				(CAPE).
			</p>
		</div>

		<div class="grid gap-3 font-mono text-xs sm:grid-cols-2">
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
				<div class="flex items-center gap-2 text-[var(--ieee-blue)]">
					<MapPin class="h-4 w-4" aria-hidden="true" />
					<span>LOCATION</span>
				</div>
				<p class="mt-2 text-[var(--ieee-navy)]">CE Kidangoor, Kottayam, Kerala 686583</p>
			</div>
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
				<div class="flex items-center gap-2 text-[var(--ieee-blue)]">
					<Mail class="h-4 w-4" aria-hidden="true" />
					<span>BRANCH DESK</span>
				</div>
				<a
					href={`mailto:${data.siteSettings.contactEmail}`}
					class="mt-2 block text-[var(--ieee-navy)] hover:text-[var(--ieee-blue)] hover:underline"
				>
					{data.siteSettings.contactEmail}
				</a>
			</div>
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:col-span-2">
				<div class="flex items-center justify-between gap-2">
					<span class="inline-flex items-center gap-2 text-[var(--ieee-cyan)]">
						<Compass class="h-4 w-4" aria-hidden="true" />
						<span>OFFICIAL IEEE ECOSYSTEM</span>
					</span>
					<a href="/join" class="font-semibold text-[var(--ieee-blue)] hover:underline">
						Join IEEE &rarr;
					</a>
				</div>
			</div>
		</div>
	</div>
</section>
