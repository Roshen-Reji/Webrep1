<script lang="ts">
	import { onMount } from "svelte";
	import { flip } from "svelte/animate";
	import { cubicOut } from "svelte/easing";
	import { Camera, Globe, LayoutGrid, Maximize2 } from "lucide-svelte";
	import BlurImage from "$lib/components/layout/BlurImage.svelte";
	import AsciiFrame from "$lib/components/motion/AsciiFrame.svelte";
	import FilterBar from "$lib/components/public/FilterBar.svelte";
	import GalleryGlobe from "$lib/components/public/GalleryGlobe.svelte";
	import GalleryInspectOverlay, {
		type ExpandPayload,
		type TileScreenRect,
	} from "$lib/components/public/GalleryInspectOverlay.svelte";
	import type { PublicGalleryItem } from "$lib/server/public-data";
	import { buildMediaUrl, detectImageFormat } from "$lib/utils/media-format";

	const MAX_SPHERE_ITEMS_DESKTOP = 18;
	const MAX_SPHERE_ITEMS_MOBILE = 12;

	let { data } = $props();

	let viewMode = $state<"sphere" | "grid">("sphere");
	let isMobileViewport = $state(false);
	let selectedYear = $state("all");
	let selectedSociety = $state("all");
	let controlsEl: HTMLElement | undefined = $state();
	let globeRef: GalleryGlobe | undefined = $state();
	let overlayRef: GalleryInspectOverlay | undefined = $state();
	let activeExpandPayload = $state<ExpandPayload | null>(null);
	let activeIndex = $state<number | null>(null);

	const gridCardEls: Record<string, HTMLButtonElement | undefined> = {};

	onMount(() => {
		const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
		const mobileMq = window.matchMedia("(max-width: 767px)");
		if (reducedMq.matches) {
			viewMode = "grid";
		}
		isMobileViewport = mobileMq.matches;
		const onMobileChange = () => {
			isMobileViewport = mobileMq.matches;
		};
		mobileMq.addEventListener("change", onMobileChange);
		return () => mobileMq.removeEventListener("change", onMobileChange);
	});

	const yearOptions = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const item of data.photos) {
			const y = String(item.year);
			counts.set(y, (counts.get(y) ?? 0) + 1);
		}
		return [
			{ value: "all", label: "All Years", count: data.photos.length },
			...[...counts.entries()]
				.sort((a, b) => Number(b[0]) - Number(a[0]))
				.map(([value, count]) => ({ value, label: value, count })),
		];
	});

	const societyOptions = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const item of data.photos) {
			const code = item.societyCode || "SB";
			counts.set(code, (counts.get(code) ?? 0) + 1);
		}
		return [
			{ value: "all", label: "All Units", count: data.photos.length },
			...[...counts.entries()].map(([value, count]) => ({
				value,
				label: value,
				count,
			})),
		];
	});

	const filteredPhotos = $derived(
		data.photos.filter((item) => {
			if (selectedYear !== "all" && String(item.year) !== selectedYear)
				return false;
			if (
				selectedSociety !== "all" &&
				(item.societyCode || "SB") !== selectedSociety
			)
				return false;
			return true;
		}),
	);

	const sortedFilteredPhotos = $derived.by(() => {
		return [...filteredPhotos].sort((a, b) => {
			const yearDiff = (b.year ?? 0) - (a.year ?? 0);
			if (yearDiff !== 0) return yearDiff;

			const aTime = a.createdAt ? Date.parse(a.createdAt) : Number.NaN;
			const bTime = b.createdAt ? Date.parse(b.createdAt) : Number.NaN;
			if (
				Number.isFinite(aTime) &&
				Number.isFinite(bTime) &&
				bTime !== aTime
			) {
				return bTime - aTime;
			}

			return b.id.localeCompare(a.id);
		});
	});

	const maxSphereItems = $derived(
		isMobileViewport ? MAX_SPHERE_ITEMS_MOBILE : MAX_SPHERE_ITEMS_DESKTOP,
	);
	const spherePhotos = $derived(
		sortedFilteredPhotos.slice(0, maxSphereItems),
	);
	const isSphereCapped = $derived(
		sortedFilteredPhotos.length > spherePhotos.length,
	);

	const sphereLabel = $derived(
		selectedSociety === "all" ? "Gallery" : selectedSociety,
	);

	const activePhotoId = $derived(activeExpandPayload?.photo.id ?? null);

	function showAllInGrid(scrollToFilters = false) {
		viewMode = "grid";
		if (scrollToFilters && controlsEl) {
			const reduced = window.matchMedia(
				"(prefers-reduced-motion: reduce)",
			).matches;
			controlsEl.scrollIntoView({
				behavior: reduced ? "auto" : "smooth",
				block: "start",
			});
		}
	}

	function handleGlobeExpand(payload: ExpandPayload) {
		activeExpandPayload = payload;
		const idx = sortedFilteredPhotos.findIndex(
			(item) => item.id === payload.photo.id,
		);
		activeIndex = idx >= 0 ? idx : null;
	}

	function handleGridExpand(
		photo: PublicGalleryItem,
		idx: number,
		buttonEl: HTMLButtonElement,
	) {
		const img = buttonEl.querySelector("img");
		const rect = (img ?? buttonEl).getBoundingClientRect();
		const naturalAspect =
			img && img.naturalWidth > 0 && img.naturalHeight > 0
				? img.naturalWidth / img.naturalHeight
				: 4 / 3;
		const thumbSrc =
			img && img.currentSrc
				? img.currentSrc
				: buildMediaUrl(photo.imageUrl, "custom", 800);

		activeIndex = idx;
		activeExpandPayload = {
			photo,
			mode: "lightbox",
			sourceRect: {
				left: rect.left,
				top: rect.top,
				width: rect.width,
				height: rect.height,
			},
			thumbSrc,
			fullSrc: buildMediaUrl(photo.imageUrl, "inspect"),
			naturalAspect,
		};
	}

	function getReturnRect(photoId: string): TileScreenRect | null {
		if (viewMode === "sphere") {
			return globeRef?.getTileRect(photoId) ?? null;
		}
		const btn = gridCardEls[photoId];
		if (!btn) return null;
		const img = btn.querySelector("img");
		const rect = (img ?? btn).getBoundingClientRect();
		if (rect.width <= 0 || rect.height <= 0) return null;
		if (rect.bottom < 0 || rect.top > window.innerHeight) return null;
		return {
			left: rect.left,
			top: rect.top,
			width: rect.width,
			height: rect.height,
		};
	}

	function stepPhoto(delta: number) {
		if (
			activeIndex === null ||
			sortedFilteredPhotos.length === 0 ||
			!activeExpandPayload
		) {
			return;
		}
		const nextIdx =
			(activeIndex + delta + sortedFilteredPhotos.length) %
			sortedFilteredPhotos.length;
		const nextPhoto = sortedFilteredPhotos[nextIdx];
		if (!nextPhoto) return;

		activeIndex = nextIdx;

		let nextAspect = 4 / 3;
		let nextThumb = buildMediaUrl(nextPhoto.imageUrl, "thumb");

		if (viewMode === "sphere") {
			nextAspect = globeRef?.getTileAspect(nextPhoto.id) ?? 4 / 3;
		} else {
			const btn = gridCardEls[nextPhoto.id];
			const img = btn?.querySelector("img");
			if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
				nextAspect = img.naturalWidth / img.naturalHeight;
			}
			nextThumb =
				img && img.currentSrc
					? img.currentSrc
					: buildMediaUrl(nextPhoto.imageUrl, "custom", 800);
		}

		activeExpandPayload = {
			...activeExpandPayload,
			photo: nextPhoto,
			thumbSrc: nextThumb,
			fullSrc: buildMediaUrl(nextPhoto.imageUrl, "inspect"),
			naturalAspect: nextAspect,
		};
	}

	function handleOverlayClosed() {
		activeExpandPayload = null;
		activeIndex = null;
	}
</script>

<svelte:head>
	<title>Gallery — {data.siteSettings.branchName}</title>
	<meta
		name="description"
		content="Photo gallery of workshops, hackathons, student conferences, and campus milestones at IEEE Student Branch CE Kidangoor."
	/>
</svelte:head>

<!-- Compact Header & Filter Controls -->
<section
	bind:this={controlsEl}
	class="mx-auto max-w-7xl space-y-6 px-4 pt-10 pb-4 sm:px-6 lg:pt-14"
>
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
			<div
				class="flex flex-wrap items-center gap-2 self-start lg:self-auto"
			>
				<div
					role="group"
					aria-label="Gallery View Mode"
					class="inline-flex shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
				>
					<button
						type="button"
						aria-pressed={viewMode === "sphere"}
						onclick={() => (viewMode = "sphere")}
						class={`inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors ${
							viewMode === "sphere"
								? "bg-[var(--ieee-blue)] text-white"
								: "text-[var(--ieee-navy)] hover:text-[var(--ieee-blue)]"
						}`}
					>
						<Globe class="h-3.5 w-3.5" aria-hidden="true" />
						<span>3D Sphere</span>
					</button>
					<button
						type="button"
						aria-pressed={viewMode === "grid"}
						onclick={() => (viewMode = "grid")}
						class={`inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors ${
							viewMode === "grid"
								? "bg-[var(--ieee-blue)] text-white"
								: "text-[var(--ieee-navy)] hover:text-[var(--ieee-blue)]"
						}`}
					>
						<LayoutGrid class="h-3.5 w-3.5" aria-hidden="true" />
						<span
							>Show All Images ({sortedFilteredPhotos.length})</span
						>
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
				<span
					class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]"
				>
					Filter by Year
				</span>
				<FilterBar
					options={yearOptions}
					selected={selectedYear}
					onSelect={(v) => {
						selectedYear = v;
						activeExpandPayload = null;
						activeIndex = null;
					}}
					ariaLabel="Filter gallery by year"
				/>
			</div>
			<div
				class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3"
			>
				<span
					class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]"
				>
					Filter by Chapter
				</span>
				<FilterBar
					options={societyOptions}
					selected={selectedSociety}
					onSelect={(v) => {
						selectedSociety = v;
						activeExpandPayload = null;
						activeIndex = null;
					}}
					ariaLabel="Filter gallery by society"
				/>
			</div>
			{#if viewMode === "grid"}
				<div
					class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3"
				>
					<span
						class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]"
					>
						Archive View · {sortedFilteredPhotos.length}
						{sortedFilteredPhotos.length === 1 ? "image" : "images"}
					</span>
					<button
						type="button"
						onclick={() => (viewMode = "sphere")}
						class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-1.5 font-mono text-xs font-semibold text-[var(--ieee-blue)] transition-colors hover:border-[var(--ieee-blue)]"
					>
						<span>← Back to 3D Sphere</span>
					</button>
				</div>
			{/if}
		</div>
	{:else}
		<div
			class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8"
		>
			<div
				class="flex items-center gap-2 font-mono text-xs text-[var(--ieee-blue)]"
			>
				<Camera class="h-4 w-4" aria-hidden="true" />
				<span>VISUAL ARCHIVE</span>
			</div>
			<h2
				class="mt-3 font-[var(--font-display)] text-xl font-bold text-[var(--ieee-navy)]"
			>
				Gallery Curation Ready
			</h2>
			<p class="mt-2 text-sm text-[var(--text-muted)]">
				Faculty-approved photography from IEEE SB CE Kidangoor
				workshops, AGMs, and competitions will appear here as items are
				published via the ImageKit asset pipeline.
			</p>
		</div>
	{/if}
</section>

<!-- Full-Bleed 3D Editorial Stage or Centered Archive Grid -->
{#if data.photos.length > 0}
	<section data-section-label="Showcase" class="w-full">
		{#if sortedFilteredPhotos.length > 0}
			{#if viewMode === "sphere"}
				<div class="w-full pb-10">
					<GalleryGlobe
						bind:this={globeRef}
						photos={spherePhotos}
						activeLabel={sphereLabel}
						{activePhotoId}
						onExpand={handleGlobeExpand}
						onReleaseHold={() => overlayRef?.requestClose()}
					/>
					{#if isSphereCapped}
						<div class="mt-3 flex justify-center px-4">
							<button
								type="button"
								onclick={() => showAllInGrid(true)}
								class="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 font-mono text-xs font-medium text-[var(--ieee-navy)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
							>
								<span>
									Showing latest {spherePhotos.length} of {sortedFilteredPhotos.length}
									· Show all images →
								</span>
							</button>
						</div>
					{/if}
				</div>
			{:else}
				<div class="mx-auto max-w-7xl px-4 pt-4 pb-16 sm:px-6">
					<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{#each sortedFilteredPhotos as photo, idx (photo.id)}
							{@const fmt = detectImageFormat(photo.imageUrl)}
							<div
								animate:flip={{
									duration: 260,
									easing: cubicOut,
								}}
								class="group border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--ieee-blue)]"
							>
								<button
									bind:this={gridCardEls[photo.id]}
									type="button"
									onclick={(e) =>
										handleGridExpand(
											photo,
											idx,
											e.currentTarget,
										)}
									class={`relative block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ieee-blue)] ${
										activePhotoId === photo.id
											? "opacity-0"
											: ""
									}`}
								>
									<BlurImage
										src={photo.imageUrl}
										blurhash={photo.blurhash}
										alt={photo.title}
										aspectRatio="4 / 3"
										objectFit={fmt === "svg"
											? "contain"
											: "cover"}
										imgClassName={fmt === "svg"
											? "p-2"
											: ""}
										fallbackLabel={photo.societyCode ??
											"IEEE"}
									/>
									<span
										class="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 border border-white/25 bg-black/65 px-2 py-1 font-mono text-[10px] text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
									>
										<Maximize2
											class="h-3 w-3"
											aria-hidden="true"
										/>
										<span>INSPECT</span>
									</span>
								</button>

								<div
									class="border-t border-[var(--border-hairline)] p-4"
								>
									<div
										class="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-muted)]"
									>
										<span class="text-[var(--ieee-blue)]">
											[{photo.societyCode ?? "SB"}] · {photo.year}
										</span>
										{#if photo.eventTitle}
											<span class="truncate">
												{photo.eventTitle}
											</span>
										{/if}
									</div>
									<h2
										class="mt-1.5 font-[var(--font-display)] text-base font-bold text-[var(--ieee-navy)]"
									>
										{photo.title}
									</h2>
									{#if photo.caption}
										<p
											class="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]"
										>
											{photo.caption}
										</p>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		{:else}
			<div class="mx-auto max-w-7xl px-4 pt-4 pb-16 sm:px-6">
				<div
					class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center"
				>
					<p class="text-sm text-[var(--text-muted)]">
						No photos match this filter combination.
					</p>
					<button
						type="button"
						onclick={() => {
							selectedYear = "all";
							selectedSociety = "all";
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

<!-- Unified 60fps FLIP Expand & Return Overlay -->
<GalleryInspectOverlay
	bind:this={overlayRef}
	payload={activeExpandPayload}
	{activeIndex}
	totalCount={sortedFilteredPhotos.length}
	{getReturnRect}
	onStep={stepPhoto}
	onClosed={handleOverlayClosed}
/>
