<script lang="ts">
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import {
		Camera,
		ChevronLeft,
		ChevronRight,
		Globe,
		LayoutGrid,
		Maximize2,
		RefreshCw,
		X
	} from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import AsciiFrame from '$lib/components/motion/AsciiFrame.svelte';
	import FilterBar from '$lib/components/public/FilterBar.svelte';
	import GalleryGlobe from '$lib/components/public/GalleryGlobe.svelte';
	import type { PublicGalleryItem } from '$lib/server/public-data';
	import {
		buildMediaUrl,
		detectImageFormat,
		formatMediaLabel,
		isAlphaOrVectorFormat
	} from '$lib/utils/media-format';

	let { data } = $props();

	let viewMode = $state<'sphere' | 'grid'>('sphere');
	let isMobileViewport = $state(false);
	let batchOffset = $state(0);
	let selectedYear = $state('all');
	let selectedSociety = $state('all');
	let dialogEl: HTMLDialogElement | undefined = $state();
	let activeIndex = $state<number | null>(null);

	onMount(() => {
		const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
		const mobileMq = window.matchMedia('(max-width: 767px)');
		if (reducedMq.matches) {
			viewMode = 'grid';
		}
		isMobileViewport = mobileMq.matches;
		const onMobileChange = () => {
			isMobileViewport = mobileMq.matches;
		};
		mobileMq.addEventListener('change', onMobileChange);
		return () => mobileMq.removeEventListener('change', onMobileChange);
	});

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

	const maxSphereNodes = $derived(isMobileViewport ? 16 : 24);
	const hasBatchControls = $derived(
		viewMode === 'sphere' && filteredPhotos.length > maxSphereNodes
	);
	const sphereLabel = $derived(selectedSociety === 'all' ? 'Gallery' : selectedSociety);

	const activePhoto: PublicGalleryItem | null = $derived(
		activeIndex !== null ? (filteredPhotos[activeIndex] ?? null) : null
	);

	const activePhotoFormat = $derived(
		activePhoto ? detectImageFormat(activePhoto.imageUrl) : 'unknown'
	);

	function shuffleBatch() {
		if (filteredPhotos.length <= maxSphereNodes) return;
		batchOffset = (batchOffset + maxSphereNodes) % filteredPhotos.length;
	}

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

<!-- Compact Header & Filter Controls -->
<section class="mx-auto max-w-7xl space-y-6 px-4 pt-10 pb-4 sm:px-6 lg:pt-14">
	<div
		data-section-label="Gallery"
		class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end"
	>
		<div class="min-w-0 flex-1">
			<AsciiFrame
				headingTag="h1"
				index="GALLERY"
				tag="VISUAL ARCHIVE"
				title="Event Photography &amp; Campus Moments"
				subtitle="Explore our 3D editorial orbit or filtered archive across workshops, technical competitions, WIE outreach, and branch assemblies."
				status={`${data.photos.length} PHOTOS`}
			/>
		</div>

		{#if data.photos.length > 0}
			<div class="flex flex-wrap items-center gap-2 self-start lg:self-auto">
				{#if hasBatchControls}
					<button
						type="button"
						onclick={shuffleBatch}
						class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ieee-sky)] transition-colors hover:border-[var(--ieee-blue)]"
					>
						<RefreshCw class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Shuffle ({maxSphereNodes}/{filteredPhotos.length})</span>
					</button>
				{/if}

				<div
					role="group"
					aria-label="Gallery View Mode"
					class="inline-flex shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
				>
					<button
						type="button"
						aria-pressed={viewMode === 'sphere'}
						onclick={() => (viewMode = 'sphere')}
						class={`inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors ${
							viewMode === 'sphere'
								? 'bg-[var(--ieee-blue)] text-white'
								: 'text-[var(--ieee-navy)] hover:text-[var(--ieee-blue)]'
						}`}
					>
						<Globe class="h-3.5 w-3.5" aria-hidden="true" />
						<span>3D Sphere</span>
					</button>
					<button
						type="button"
						aria-pressed={viewMode === 'grid'}
						onclick={() => (viewMode = 'grid')}
						class={`inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors ${
							viewMode === 'grid'
								? 'bg-[var(--ieee-blue)] text-white'
								: 'text-[var(--ieee-navy)] hover:text-[var(--ieee-blue)]'
						}`}
					>
						<LayoutGrid class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Archive Grid</span>
					</button>
				</div>
			</div>
		{/if}
	</div>

	{#if data.photos.length > 0}
		<div
			data-section-label="Filters"
			class="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
		>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
					Filter by Year
				</span>
				<FilterBar
					options={yearOptions}
					selected={selectedYear}
					onSelect={(v) => {
						selectedYear = v;
						batchOffset = 0;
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
						batchOffset = 0;
						activeIndex = null;
					}}
					ariaLabel="Filter gallery by society"
				/>
			</div>
		</div>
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

<!-- Full-Bleed 3D Editorial Stage or Centered Archive Grid -->
{#if data.photos.length > 0}
	<section data-section-label="Showcase" class="w-full">
		{#if filteredPhotos.length > 0}
			{#if viewMode === 'sphere'}
				<div class="w-full pb-8">
					<GalleryGlobe
						photos={filteredPhotos}
						activeLabel={sphereLabel}
						{batchOffset}
						onOpenLightbox={openLightbox}
					/>
				</div>
			{:else}
				<div class="mx-auto max-w-7xl px-4 pt-4 pb-16 sm:px-6">
					<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{#each filteredPhotos as photo, idx (photo.id)}
							{@const fmt = detectImageFormat(photo.imageUrl)}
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
										objectFit={fmt === 'svg' ? 'contain' : 'cover'}
										imgClassName={fmt === 'svg' ? 'p-2' : ''}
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
				</div>
			{/if}
		{:else}
			<div class="mx-auto max-w-7xl px-4 pt-4 pb-16 sm:px-6">
				<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
					<p class="text-sm text-[var(--text-muted)]">No photos match this filter combination.</p>
					<button
						type="button"
						onclick={() => {
							selectedYear = 'all';
							selectedSociety = 'all';
							batchOffset = 0;
						}}
						class="mt-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 font-mono text-xs font-semibold text-[var(--ieee-blue)] hover:border-[var(--ieee-blue)]"
					>
						Reset Filters
					</button>
				</div>
			</div>
		{/if}
	</section>
{/if}

<!-- Accessible Modal Lightbox -->
<dialog
	bind:this={dialogEl}
	onclose={() => (activeIndex = null)}
	onclick={(e) => {
		if (e.target === dialogEl) closeLightbox();
	}}
	aria-label={activePhoto?.title ?? 'Gallery Lightbox'}
	class="m-auto w-[min(94vw,64rem)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0 text-[var(--ieee-navy)] backdrop:bg-slate-950/75"
>
	{#if activePhoto}
		<div class="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3 sm:px-6">
			<div class="min-w-0">
				<p class="font-mono text-[11px] uppercase tracking-wider text-[var(--ieee-blue)]">
					[{activePhoto.societyCode ?? 'SB'}] · {activePhoto.year} · {formatMediaLabel(activePhotoFormat)}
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

		<div
			class={`flex items-center justify-center bg-[var(--bg-surface-muted)] ${
				isAlphaOrVectorFormat(activePhotoFormat) ? 'p-3 sm:p-6' : ''
			}`}
		>
			<img
				src={buildMediaUrl(activePhoto.imageUrl, 'inspect')}
				alt={activePhoto.title}
				class="mx-auto max-h-[78vh] max-w-[90vw] object-contain"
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
