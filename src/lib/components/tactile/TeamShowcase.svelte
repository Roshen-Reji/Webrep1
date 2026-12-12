<script lang="ts">
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import { ArrowRight, Users } from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import AsciiFrame from '$lib/components/motion/AsciiFrame.svelte';
	import FilterBar from '$lib/components/public/FilterBar.svelte';
	import type { MainSbTeamMember, PublicFaculty, PublicMember } from '$lib/server/public-data';

	let {
		mode = 'home-core',
		termLabel = null,
		coreMembers = [],
		years = [],
		activeYear = null,
		faculty = [],
		members = []
	}: {
		mode?: 'home-core' | 'directory';
		termLabel?: string | null;
		coreMembers?: MainSbTeamMember[];
		years?: Array<{ id: string; label: string; isCurrent: boolean }>;
		activeYear?: { id: string; label: string; isCurrent: boolean } | null;
		faculty?: PublicFaculty[];
		members?: PublicMember[];
	} = $props();

	let selectedSociety = $state('all');

	const societyFilterOptions = $derived.by(() => {
		const counts = new Map<string, { label: string; count: number }>();
		for (const mem of members) {
			const code = mem.societyCode || 'SB';
			const entry = counts.get(code) ?? { label: code, count: 0 };
			entry.count += 1;
			counts.set(code, entry);
		}
		return [
			{ value: 'all', label: 'All Units', count: members.length },
			...[...counts.entries()].map(([value, info]) => ({
				value,
				label: info.label,
				count: info.count
			}))
		];
	});

	const filteredMembers = $derived(
		selectedSociety === 'all'
			? members
			: members.filter((m) => m.societyCode === selectedSociety)
	);

	const mainSbDirectoryMembers = $derived(
		filteredMembers.filter((m) => !m.societyId || m.societyCode.toUpperCase() === 'SB')
	);

	const chapterDirectoryMembers = $derived(
		filteredMembers.filter((m) => m.societyId && m.societyCode.toUpperCase() !== 'SB')
	);
</script>

{#if mode === 'home-core'}
	<div class="space-y-8">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<AsciiFrame
				index="03"
				tag={termLabel ? `MAIN SB CORE // ${termLabel}` : 'MAIN SB LEADERSHIP'}
				title="Branch Core Team"
				subtitle="Elected Main Student Branch core office bearers and Branch Counselor steering IEEE SB CE Kidangoor."
				status="CORE EXECOM"
			/>

			<a
				href="/execom"
				class="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 font-mono text-xs font-semibold text-[var(--ieee-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-sky)]"
			>
				<span>Meet the Full Execom &amp; Society Leads</span>
				<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
			</a>
		</div>

		{#if coreMembers.length > 0}
			<div class="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
				{#each coreMembers as person (person.id)}
					<article class="group border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-all duration-200 hover:-translate-y-1 hover:border-[var(--ieee-blue)]">
						<div class="border-b border-[var(--border-hairline)]">
							<BlurImage
								src={person.imageUrl}
								blurhash={person.blurhash}
								alt={`${person.name} — ${person.role}`}
								aspectRatio="4 / 5"
								fallbackLabel={person.unitCode}
							/>
						</div>
						<div class="p-4">
							<p class="font-[var(--font-display)] text-sm font-bold tracking-tight text-[var(--ieee-ink)] sm:text-base">
								{person.name}
							</p>
							<p class="mt-0.5 font-mono text-[11px] text-[var(--ieee-sky)]">{person.role}</p>
							{#if person.subtitle}
								<p class="mt-1 text-xs text-[var(--text-muted)]">{person.subtitle}</p>
							{/if}
						</div>
					</article>
				{/each}
			</div>
		{:else}
			<div class="flex flex-col justify-between gap-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:flex-row sm:items-center sm:p-8">
				<div class="max-w-2xl">
					<div class="flex items-center gap-2 font-mono text-xs uppercase text-[var(--ieee-sky)]">
						<Users class="h-4 w-4" aria-hidden="true" />
						<span>MAIN SB CORE // BRANCH COUNSELOR · CHAIR · SECRETARY · TREASURER · WEBMASTER</span>
					</div>
					<h3 class="mt-2 font-[var(--font-display)] text-xl font-bold text-[var(--ieee-ink)]">
						Executive Committee &amp; Faculty Counselor Roster
					</h3>
					<p class="mt-2 text-sm text-[var(--text-muted)]">
						Approved Core Execom portraits uploaded via batch approval in <code>/admin/members</code>{' '}
						render automatically in this Yutori editorial showcase grid.
					</p>
				</div>
				<a
					href="/execom"
					class="inline-flex shrink-0 items-center gap-2 bg-[var(--ieee-blue)] px-5 py-3 text-sm font-semibold text-white"
				>
					<span>Open Execom Directory</span>
					<ArrowRight class="h-4 w-4" aria-hidden="true" />
				</a>
			</div>
		{/if}
	</div>
{:else}
	<!-- Full Directory View (/execom & /execom/[year]) -->
	<section class="mx-auto max-w-7xl space-y-12 px-4 py-12 sm:px-6 lg:py-16">
		<div class="space-y-6" data-section-label="Execom Overview">
			<AsciiFrame
				headingTag="h1"
				index="EXECOM"
				tag={activeYear ? `TERM ${activeYear.label}` : 'EXECUTIVE COMMITTEE'}
				title="Leadership &amp; Faculty Advisors"
				subtitle="Yutori-style editorial roster celebrating Faculty Advisors, Main Student Branch Core, and Chapter Leads of IEEE SB CE Kidangoor."
				status={activeYear?.isCurrent ? '● ACTIVE TERM' : 'ARCHIVE'}
			/>

			{#if years.length > 0}
				<nav aria-label="Execom Term Years" class="flex flex-wrap items-center gap-2">
					<span class="mr-2 font-mono text-xs uppercase text-[var(--text-muted)]">Term Archive:</span>
					{#each years as yr (yr.id)}
						{@const isSelected = activeYear?.id === yr.id}
						<a
							href={yr.isCurrent ? '/execom' : `/execom/${encodeURIComponent(yr.label)}`}
							aria-current={isSelected ? 'page' : undefined}
							class={`border px-3.5 py-1.5 font-mono text-xs transition-colors ${
								isSelected
									? 'border-[var(--ieee-blue)] bg-[var(--ieee-blue)] font-semibold text-white'
									: 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ieee-ink)] hover:border-[var(--ieee-blue)]'
							}`}
						>
							{yr.label}
							{#if yr.isCurrent}
								<span class="ml-1 opacity-80">(Current)</span>
							{/if}
						</a>
					{/each}
				</nav>
			{/if}
		</div>

		<!-- Faculty Counselors -->
		{#if faculty.length > 0}
			<div class="space-y-5" data-section-label="Faculty Advisors">
				<div class="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
					<h2 class="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ieee-sky)]">
						[ FACULTY COUNSELORS &amp; ADVISORS ]
					</h2>
					<span class="font-mono text-xs text-[var(--text-muted)]">{faculty.length}</span>
				</div>

				<div class="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
					{#each faculty as fac (fac.id)}
						<article class="group border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-all duration-200 hover:-translate-y-1 hover:border-[var(--ieee-blue)]">
							<div class="border-b border-[var(--border-hairline)]">
								<BlurImage
									src={fac.imageUrl}
									blurhash={fac.blurhash}
									alt={`${fac.name} — ${fac.role}`}
									aspectRatio="4 / 5"
									fallbackLabel="FACULTY"
								/>
							</div>
							<div class="p-4">
								<h3 class="font-[var(--font-display)] text-sm font-bold text-[var(--ieee-ink)] sm:text-base">
									{fac.name}
								</h3>
								<p class="mt-0.5 font-mono text-[11px] text-[var(--ieee-sky)]">{fac.role}</p>
								<p class="mt-1 text-xs text-[var(--text-muted)]">{fac.department}</p>
							</div>
						</article>
					{/each}
				</div>
			</div>
		{/if}

		<!-- Student Executive Committee -->
		<div class="space-y-6" data-section-label="Student Execom">
			<div class="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
				<div>
					<h2 class="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ieee-sky)]">
						[ STUDENT EXECUTIVE COMMITTEE // {activeYear?.label ?? 'CURRENT'} ]
					</h2>
					<p class="mt-1 text-sm text-[var(--text-muted)]">
						Main SB Core and Society Chapter Leads published after Faculty review.
					</p>
				</div>

				{#if members.length > 0}
					<FilterBar
						options={societyFilterOptions}
						selected={selectedSociety}
						onSelect={(val) => (selectedSociety = val)}
						ariaLabel="Filter members by unit"
					/>
				{/if}
			</div>

			{#if filteredMembers.length > 0}
				{#if mainSbDirectoryMembers.length > 0}
					<div class="space-y-4">
						<h3 class="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
							Main Student Branch Core
						</h3>
						<div class="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
							{#each mainSbDirectoryMembers as mem (mem.id)}
								<article
									animate:flip={{ duration: 280, easing: cubicOut }}
									class="group border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-all duration-200 hover:-translate-y-1 hover:border-[var(--ieee-blue)]"
								>
									<div class="border-b border-[var(--border-hairline)]">
										<BlurImage
											src={mem.imageUrl}
											blurhash={mem.blurhash}
											alt={`${mem.name} — ${mem.role}`}
											aspectRatio="4 / 5"
											fallbackLabel={mem.societyCode}
										/>
									</div>
									<div class="p-4">
										<h4 class="font-[var(--font-display)] text-sm font-bold text-[var(--ieee-ink)] sm:text-base">
											{mem.name}
										</h4>
										<p class="mt-0.5 font-mono text-[11px] text-[var(--ieee-sky)]">{mem.role}</p>
										<p class="mt-1 font-mono text-[10px] text-[var(--text-muted)]">[{mem.societyCode}]</p>
									</div>
								</article>
							{/each}
						</div>
					</div>
				{/if}

				{#if chapterDirectoryMembers.length > 0}
					<div class="space-y-4">
						<h3 class="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
							Society &amp; Affinity Chapter Leadership
						</h3>
						<div class="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
							{#each chapterDirectoryMembers as mem (mem.id)}
								<article
									animate:flip={{ duration: 280, easing: cubicOut }}
									class="group border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-all duration-200 hover:-translate-y-1 hover:border-[var(--ieee-blue)]"
								>
									<div class="border-b border-[var(--border-hairline)]">
										<BlurImage
											src={mem.imageUrl}
											blurhash={mem.blurhash}
											alt={`${mem.name} — ${mem.role}`}
											aspectRatio="4 / 5"
											fallbackLabel={mem.societyCode}
										/>
									</div>
									<div class="p-4">
										<h4 class="font-[var(--font-display)] text-sm font-bold text-[var(--ieee-ink)] sm:text-base">
											{mem.name}
										</h4>
										<p class="mt-0.5 font-mono text-[11px] text-[var(--ieee-sky)]">{mem.role}</p>
										<p class="mt-1 font-mono text-[10px] text-[var(--text-muted)]">[{mem.societyCode}]</p>
									</div>
								</article>
							{/each}
						</div>
					</div>
				{/if}
			{:else}
				<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
					<p class="font-[var(--font-display)] text-lg font-bold text-[var(--ieee-ink)]">
						Execom Roster Pending Publication
					</p>
					<p class="mx-auto mt-2 max-w-xl text-sm text-[var(--text-muted)]">
						No approved student Execom members are published for term
						<span class="font-mono text-[var(--ieee-ink)]">{activeYear?.label ?? 'this term'}</span> yet.
						Administrators can batch-upload the committee roster from the admin workspace.
					</p>
				</div>
			{/if}
		</div>
	</section>
{/if}
