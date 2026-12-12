<script lang="ts">
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import { browser } from '$app/environment';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { Calendar, Search, X } from 'lucide-svelte';
	import AsciiFrame from '$lib/components/motion/AsciiFrame.svelte';
	import EventCard from '$lib/components/public/EventCard.svelte';
	import FilterBar from '$lib/components/public/FilterBar.svelte';
	import WabiEventsShowcase from '$lib/components/public/WabiEventsShowcase.svelte';

	let { data } = $props();

	let selectedStatus = $state(page.url.searchParams.get('status') ?? 'all');
	let selectedSociety = $state(page.url.searchParams.get('society') ?? 'all');
	let selectedYear = $state(page.url.searchParams.get('year') ?? 'all');
	let selectedMode = $state(page.url.searchParams.get('mode') ?? 'all');
	let selectedTag = $state(page.url.searchParams.get('tag') ?? 'all');
	let searchQuery = $state(page.url.searchParams.get('q') ?? '');

	$effect(() => {
		selectedStatus = page.url.searchParams.get('status') ?? 'all';
		selectedSociety = page.url.searchParams.get('society') ?? 'all';
		selectedYear = page.url.searchParams.get('year') ?? 'all';
		selectedMode = page.url.searchParams.get('mode') ?? 'all';
		selectedTag = page.url.searchParams.get('tag') ?? 'all';
		searchQuery = page.url.searchParams.get('q') ?? '';
	});

	function updateQueryParam(
		key: 'status' | 'society' | 'year' | 'mode' | 'tag' | 'q',
		value: string
	) {
		if (key === 'status') selectedStatus = value;
		if (key === 'society') selectedSociety = value;
		if (key === 'year') selectedYear = value;
		if (key === 'mode') selectedMode = value;
		if (key === 'tag') selectedTag = value;
		if (key === 'q') searchQuery = value;

		if (!browser) return;
		const nextUrl = new URL(window.location.href);
		if (!value || value === 'all') {
			nextUrl.searchParams.delete(key);
		} else {
			nextUrl.searchParams.set(key, value);
		}
		replaceState(nextUrl.pathname + nextUrl.search, {});
	}

	function clearAllFilters() {
		selectedStatus = 'all';
		selectedSociety = 'all';
		selectedYear = 'all';
		selectedMode = 'all';
		selectedTag = 'all';
		searchQuery = '';
		if (browser) {
			replaceState(window.location.pathname, {});
		}
	}

	const nowMs = Date.now();

	const statusOptions = $derived([
		{ value: 'all', label: 'All Schedules', count: data.events.length },
		{ value: 'upcoming', label: 'Upcoming', count: data.upcomingEvents.length },
		{ value: 'past', label: 'Past', count: data.pastEvents.length }
	]);

	const societyOptions = $derived.by(() => {
		const counts = new Map<string, { label: string; count: number }>();
		for (const soc of data.societies) {
			counts.set(soc.slug, { label: soc.shortCode, count: 0 });
		}
		for (const ev of data.events) {
			const existing = counts.get(ev.societySlug) ?? { label: ev.societyCode, count: 0 };
			existing.count += 1;
			counts.set(ev.societySlug, existing);
		}
		return [
			{ value: 'all', label: 'All Units', count: data.events.length },
			...[...counts.entries()].map(([value, info]) => ({
				value,
				label: info.label,
				count: info.count
			}))
		];
	});

	const yearOptions = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const ev of data.events) {
			const y = String(new Date(ev.startDate).getFullYear());
			if (y !== 'NaN') {
				counts.set(y, (counts.get(y) ?? 0) + 1);
			}
		}
		if (counts.size === 0) return [];
		return [
			{ value: 'all', label: 'All Years', count: data.events.length },
			...[...counts.entries()]
				.sort((a, b) => Number(b[0]) - Number(a[0]))
				.map(([value, count]) => ({ value, label: value, count }))
		];
	});

	const modeOptions = $derived.by(() => {
		const counts = { online: 0, offline: 0, hybrid: 0 };
		for (const ev of data.events) {
			counts[ev.mode] += 1;
		}
		return [
			{ value: 'all', label: 'All Modes', count: data.events.length },
			{ value: 'online', label: 'Online', count: counts.online },
			{ value: 'offline', label: 'Offline', count: counts.offline },
			{ value: 'hybrid', label: 'Hybrid', count: counts.hybrid }
		];
	});

	const tagOptions = $derived.by(() => {
		const counts = new Map<string, { label: string; count: number }>();
		for (const ev of data.events) {
			for (const tag of ev.tags) {
				const existing = counts.get(tag.slug) ?? { label: `#${tag.name}`, count: 0 };
				existing.count += 1;
				counts.set(tag.slug, existing);
			}
		}
		if (counts.size === 0) return [];
		return [
			{ value: 'all', label: 'All Tags', count: data.events.length },
			...[...counts.entries()].map(([value, info]) => ({
				value,
				label: info.label,
				count: info.count
			}))
		];
	});

	const filteredEvents = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		return data.events.filter((ev) => {
			const isUpcoming = new Date(ev.startDate).getTime() >= nowMs;
			if (selectedStatus === 'upcoming' && !isUpcoming) return false;
			if (selectedStatus === 'past' && isUpcoming) return false;
			if (selectedSociety !== 'all' && ev.societySlug !== selectedSociety) return false;
			if (selectedMode !== 'all' && ev.mode !== selectedMode) return false;
			if (selectedYear !== 'all') {
				const y = String(new Date(ev.startDate).getFullYear());
				if (y !== selectedYear) return false;
			}
			if (selectedTag !== 'all' && !ev.tags.some((t) => t.slug === selectedTag)) return false;
			if (q) {
				const hay = `${ev.title} ${ev.summary} ${ev.venue} ${ev.societyCode} ${ev.societyName}`.toLowerCase();
				if (!hay.includes(q)) return false;
			}
			return true;
		});
	});
</script>

<svelte:head>
	<title>Events &amp; Workshops — {data.siteSettings.branchName}</title>
	<meta
		name="description"
		content="Explore upcoming and archival workshops, hackathons, and technical talks from IEEE SB CE Kidangoor with interactive calendar exports."
	/>
</svelte:head>

<!-- 1. Wabi-Style Events Hero Showcase -->
<WabiEventsShowcase
	events={data.showcaseEvents}
	showcaseMode={data.showcaseMode}
	joinIeeeUrl={data.siteSettings.joinIeeeUrl}
/>

<!-- 2. Editorial Divider + Full Events Archive Grid -->
<section
	data-section-label="All Events Archive"
	class="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-12 sm:py-16"
>
	<div class="mx-auto max-w-7xl space-y-8 px-4 sm:px-6">
		<AsciiFrame
			index="ARCHIVE"
			tag="ALL EVENTS ARCHIVE"
			title="Complete Branch Event Catalog"
			subtitle="Search and filter every published IEEE SB CE Kidangoor event by schedule status, society, year, and delivery format."
			status={`${filteredEvents.length} SHOWN`}
		/>

		<!-- Multi-Faceted URL-Synced Filter & Search Bar -->
		<div class="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
			<!-- Search Input -->
			<div class="flex flex-wrap items-center gap-3">
				<label class="relative flex-1 min-w-[220px]">
					<span class="sr-only">Search events archive</span>
					<Search
						class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
						aria-hidden="true"
					/>
					<input
						type="search"
						value={searchQuery}
						oninput={(e) => updateQueryParam('q', (e.currentTarget as HTMLInputElement).value)}
						placeholder="Search titles, topics, venues, or chapters..."
						class="w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2 pr-9 pl-9 text-sm text-[var(--ieee-ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--ieee-blue)] focus:outline-none"
					/>
					{#if searchQuery}
						<button
							type="button"
							aria-label="Clear search query"
							onclick={() => updateQueryParam('q', '')}
							class="absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--ieee-ink)]"
						>
							<X class="h-4 w-4" aria-hidden="true" />
						</button>
					{/if}
				</label>

				{#if selectedStatus !== 'all' || selectedSociety !== 'all' || selectedYear !== 'all' || selectedMode !== 'all' || selectedTag !== 'all' || searchQuery}
					<button
						type="button"
						onclick={clearAllFilters}
						class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-xs font-semibold text-[var(--ieee-sky)] hover:border-[var(--ieee-blue)]"
					>
						Reset Filters
					</button>
				{/if}
			</div>

			<div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
				<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
					Schedule
				</span>
				<FilterBar
					options={statusOptions}
					selected={selectedStatus}
					onSelect={(v) => updateQueryParam('status', v)}
					ariaLabel="Filter events by schedule status"
				/>
			</div>

			<div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
				<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
					Chapter / Society
				</span>
				<FilterBar
					options={societyOptions}
					selected={selectedSociety}
					onSelect={(v) => updateQueryParam('society', v)}
					ariaLabel="Filter events by society"
				/>
			</div>

			<div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
				<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
					Delivery Mode
				</span>
				<FilterBar
					options={modeOptions}
					selected={selectedMode}
					onSelect={(v) => updateQueryParam('mode', v)}
					ariaLabel="Filter events by delivery mode"
				/>
			</div>

			{#if yearOptions.length > 0}
				<div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
					<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
						Year
					</span>
					<FilterBar
						options={yearOptions}
						selected={selectedYear}
						onSelect={(v) => updateQueryParam('year', v)}
						ariaLabel="Filter events by year"
					/>
				</div>
			{/if}

			{#if tagOptions.length > 0}
				<div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
					<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
						Topic Tags
					</span>
					<FilterBar
						options={tagOptions}
						selected={selectedTag}
						onSelect={(v) => updateQueryParam('tag', v)}
						ariaLabel="Filter events by tag"
					/>
				</div>
			{/if}
		</div>

		{#if data.events.length === 0}
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
				<div class="flex items-center gap-2 font-mono text-xs text-[var(--ieee-sky)]">
					<Calendar class="h-4 w-4" aria-hidden="true" />
					<span>PROGRAMMING ARCHIVE</span>
				</div>
				<h3 class="mt-3 font-[var(--font-display)] text-xl font-bold text-[var(--ieee-ink)]">
					No Events Published Yet
				</h3>
				<p class="mt-2 max-w-2xl text-sm text-[var(--text-muted)]">
					Approved events imported via <code>npm run db:migrate-legacy</code> or created by chapter
					leads in <code>/admin/events</code> appear automatically in both the stage above and this
					archive catalog.
				</p>
			</div>
		{:else if filteredEvents.length === 0}
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
				<p class="text-sm text-[var(--text-muted)]">
					No events match the active search or filter criteria.
				</p>
				<button
					type="button"
					onclick={clearAllFilters}
					class="mt-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 font-mono text-xs font-semibold text-[var(--ieee-sky)] hover:border-[var(--ieee-blue)]"
				>
					Clear All Filters
				</button>
			</div>
		{:else}
			<div class="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
				{#each filteredEvents as event, i (event.id)}
					<div animate:flip={{ duration: 260, easing: cubicOut }} class="h-full">
						<EventCard
							{event}
							indexLabel={`EV-${String(i + 1).padStart(2, '0')}`}
							transitionPrefix="archive"
						/>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</section>
