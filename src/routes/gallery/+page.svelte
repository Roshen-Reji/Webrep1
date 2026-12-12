<script lang="ts">
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import { Camera, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import AsciiFrame from '$lib/components/motion/AsciiFrame.svelte';
	import FilterBar from '$lib/components/public/FilterBar.svelte';
	import type { PublicGalleryItem } from '$lib/server/public-data';

	let { data } = $props();

	let selectedYear = $state('all');
	let selectedSociety = $state('all');
	let dialogEl: HTMLDialogElement | undefined = $state();
	let activeIndex = $state<number | null>(null);

	const yearOptions = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const item of data.photos) {
			const y = String(item.year);
			counts.set(y, (counts.get(y) ?? 0) + 1);
		}
		return [
			{ value: 'all', label: 'All Years', count: data.photos.length },
			...[...counts.entries()]
				.sort((a, b) => Number(b[0]) - Number(a[0]))
				.map(([value, count]) => ({ value, label: value, count }))
		];
	});

	const societyOptions = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const item of data.photos) {
			const code = item.societyCode || 'SB';
			counts.set(code, (counts.get(code) ?? 0) + 1);
		}
		return [
			{ value: 'all', label: 'All Units', count: data.photos.length },
			...[...counts.entries()].map(([value, count]) => ({ value, label: value, count }))
		];
	});

	const filteredPhotos = $derived(
		data.photos.filter((item) => {
			if (selectedYear !== 'all' && String(item.year) !== selectedYear) return false;
			if (selectedSociety !== 'all' && (item.societyCode || 'SB') !== selectedSociety) return false;
			return true;
		})
	);

	const activePhoto: PublicGalleryItem | null = $derived(
		activeIndex !== null ? (filteredPhotos[activeIndex] ?? null) : null
	);

	function openLightbox(idx: number) {
		activeIndex = idx;
		if (dialogEl && !dialogEl.open) {
			dialogEl.showModal();
		}
	}

	function closeLightbox() {
		if (dialogEl?.open) {
			dialogEl.close();
		}
		activeIndex = null;
	}

	function stepPhoto(delta: number) {
		if (activeIndex === null || filteredPhotos.length === 0) return;
		activeIndex = (activeIndex + delta + filteredPhotos.length) % filteredPhotos.length;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!dialogEl?.open) return;
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			stepPhoto(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			stepPhoto(1);
		}
	}
</script>

<svelte:head>
	<title>Gallery — {data.siteSettings.branchName}</title>
	<meta
		name="description"
		content="Photo gallery of workshops, hackathons, student conferences, and campus milestones at IEEE Student Branch CE Kidangoor."
	/>
</svelte:head>

<svelte:window onkeydown={handleKeydown} />

<section class="mx-auto max-w-7xl space-y-10 px-4 py-12 sm:px-6 lg:py-16">
	<AsciiFrame
		headingTag="h1"
		index="GALLERY"
		tag="VISUAL ARCHIVE"
		title="Event Photography &amp; Campus Moments"
		subtitle="BlurHash-progressive gallery across workshops, technical competitions, WIE outreach, and annual branch assemblies."
		status={`${data.photos.length} PHOTOS`}
	/>

	{#if data.photos.length > 0}
		<div class="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
					Filter by Year
				</span>
				<FilterBar
					options={yearOptions}
					selected={selectedYear}
					onSelect={(v) => {
						selectedYear = v;
						activeIndex = null;
					}}
					ariaLabel="Filter gallery by year"
				/>
			</div>
			<div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
				<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
					Filter by Chapter
				</span>
				<FilterBar
					options={societyOptions}
					selected={selectedSociety}
					onSelect={(v) => {
						selectedSociety = v;
						activeIndex = null;
					}}
					ariaLabel="Filter gallery by society"
				/>
			</div>
		</div>

		{#if filteredPhotos.length > 0}
			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each filteredPhotos as photo, idx (photo.id)}
					<div
						animate:flip={{ duration: 260, easing: cubicOut }}
						class="group border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--ieee-blue)]"
					>
						<button
							type="button"
							onclick={() => openLightbox(idx)}
							class="relative block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ieee-blue)]"
						>
							<BlurImage
								src={photo.imageUrl}
								blurhash={photo.blurhash}
								alt={photo.title}
								aspectRatio="4 / 3"
								fallbackLabel={photo.societyCode ?? 'IEEE'}
							/>
							<span
								class="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 border border-white/25 bg-black/65 px-2 py-1 font-mono text-[10px] text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
							>
								<Maximize2 class="h-3 w-3" aria-hidden="true" />
								<span>INSPECT</span>
							</span>
						</button>

						<div class="border-t border-[var(--border-hairline)] p-4">
							<div class="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-muted)]">
								<span class="text-[var(--ieee-blue)]">
									[{photo.societyCode ?? 'SB'}] · {photo.year}
								</span>
								{#if photo.eventTitle}
									<span class="truncate">{photo.eventTitle}</span>
								{/if}
							</div>
							<h2 class="mt-1.5 font-[var(--font-display)] text-base font-bold text-[var(--ieee-navy)]">
								{photo.title}
							</h2>
							{#if photo.caption}
								<p class="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">{photo.caption}</p>
							{/if}
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
				<p class="text-sm text-[var(--text-muted)]">No photos match this filter combination.</p>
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
				<Camera class="h-4 w-4" aria-hidden="true" />
				<span>VISUAL ARCHIVE</span>
			</div>
			<h2 class="mt-3 font-[var(--font-display)] text-xl font-bold text-[var(--ieee-navy)]">
				Gallery Curation Ready
			</h2>
			<p class="mt-2 text-sm text-[var(--text-muted)]">
				Faculty-approved photography from IEEE SB CE Kidangoor workshops, AGMs, and competitions
				will appear here as items are published via the ImageKit asset pipeline.
			</p>
		</div>
	{/if}
</section>

<!-- Accessible Modal Lightbox -->
<dialog
	bind:this={dialogEl}
	onclose={() => (activeIndex = null)}
	aria-label={activePhoto?.title ?? 'Gallery Lightbox'}
	class="m-auto w-[min(94vw,64rem)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] backdrop:bg-slate-950/75"
>
	{#if activePhoto}
		<div class="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3 sm:px-6">
			<div class="min-w-0">
				<p class="font-mono text-[11px] uppercase tracking-wider text-[var(--ieee-blue)]">
					[{activePhoto.societyCode ?? 'SB'}] · {activePhoto.year}
					{#if activeIndex !== null}
						· {activeIndex + 1} / {filteredPhotos.length}
					{/if}
				</p>
				<h2 class="truncate font-[var(--font-display)] text-base font-bold text-[var(--ieee-navy)] sm:text-lg">
					{activePhoto.title}
				</h2>
			</div>

			<div class="flex items-center gap-2">
				<button
					type="button"
					onclick={() => stepPhoto(-1)}
					aria-label="Previous photo"
					class="border border-[var(--border-hairline)] p-2 text-[var(--ieee-navy)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
				>
					<ChevronLeft class="h-4 w-4" aria-hidden="true" />
				</button>
				<button
					type="button"
					onclick={() => stepPhoto(1)}
					aria-label="Next photo"
					class="border border-[var(--border-hairline)] p-2 text-[var(--ieee-navy)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
				>
					<ChevronRight class="h-4 w-4" aria-hidden="true" />
				</button>
				<button
					type="button"
					onclick={closeLightbox}
					aria-label="Close lightbox"
					class="border border-[var(--border-hairline)] p-2 text-[var(--ieee-navy)] hover:border-red-600 hover:text-red-600"
				>
					<X class="h-4 w-4" aria-hidden="true" />
				</button>
			</div>
		</div>

		<div class="bg-slate-950">
			<img
				src={activePhoto.imageUrl}
				alt={activePhoto.title}
				class="mx-auto max-h-[70vh] w-full object-contain"
			/>
		</div>

		{#if activePhoto.caption || activePhoto.eventTitle}
			<div class="border-t border-[var(--border-hairline)] px-4 py-3 text-sm text-[var(--text-muted)] sm:px-6">
				{#if activePhoto.eventTitle}
					<p class="font-mono text-xs text-[var(--ieee-blue)]">Event: {activePhoto.eventTitle}</p>
				{/if}
				{#if activePhoto.caption}
					<p class="mt-1">{activePhoto.caption}</p>
				{/if}
			</div>
		{/if}
	{/if}
</dialog>
