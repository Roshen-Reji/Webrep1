<script lang="ts">
	import { onMount } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { decode } from 'blurhash';
	import type { PublicGalleryItem } from '$lib/server/public-types';
	import {
		buildMediaUrl,
		detectImageFormat,
		formatMediaLabel,
		isAlphaOrVectorFormat
	} from '$lib/utils/media-format';
	import { getSocietyGlyph } from '$lib/utils/society-glyphs';

	let {
		photo = null,
		sourceOrigin = null,
		onRelease
	}: {
		photo: PublicGalleryItem | null;
		sourceOrigin?: { x: number; y: number } | null;
		onRelease?: () => void;
	} = $props();

	let displayPhoto = $state<PublicGalleryItem | null>(null);
	let lastOrigin = $state<{ x: number; y: number } | null>(null);
	let imgLoaded = $state(false);
	let imgErrored = $state(false);
	let imgEl: HTMLImageElement | undefined = $state();
	let blurCanvas: HTMLCanvasElement | undefined = $state();
	let reducedMotion = $state(false);

	const revealSpring = new Spring(0, { stiffness: 0.26, damping: 0.78 });
	let closeTimer: ReturnType<typeof setTimeout> | undefined;

	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		reducedMotion = mq.matches;
		const onChange = () => {
			reducedMotion = mq.matches;
		};
		mq.addEventListener('change', onChange);
		return () => {
			mq.removeEventListener('change', onChange);
			if (closeTimer) clearTimeout(closeTimer);
		};
	});

	$effect(() => {
		if (closeTimer) {
			clearTimeout(closeTimer);
			closeTimer = undefined;
		}

		if (photo) {
			if (displayPhoto?.id !== photo.id) {
				imgLoaded = false;
				imgErrored = false;
			}
			displayPhoto = photo;
			lastOrigin = sourceOrigin ?? null;
			revealSpring.set(1, reducedMotion ? { instant: true } : undefined);
		} else if (displayPhoto) {
			if (reducedMotion) {
				revealSpring.set(0, { instant: true });
				displayPhoto = null;
			} else {
				revealSpring.set(0);
				closeTimer = setTimeout(() => {
					if (!photo) {
						displayPhoto = null;
					}
				}, 210);
			}
		}
	});

	$effect(() => {
		if (!imgEl || !inspectUrl) return;
		if (imgEl.complete && imgEl.naturalWidth > 0) {
			imgLoaded = true;
		}
	});

	$effect(() => {
		if (!blurCanvas || !displayPhoto?.blurhash || displayPhoto.blurhash.length < 6) return;
		const ctx = blurCanvas.getContext('2d');
		if (!ctx) return;

		try {
			const w = 32;
			const h = 24;
			const pixels = decode(displayPhoto.blurhash, w, h);
			const imageData = ctx.createImageData(w, h);
			imageData.data.set(pixels);
			ctx.putImageData(imageData, 0, 0);
		} catch {
			// Ignore malformed blurhash gracefully
		}
	});

	const inspectUrl = $derived(
		displayPhoto ? buildMediaUrl(displayPhoto.imageUrl, 'inspect') : ''
	);
	const mediaFormat = $derived(
		displayPhoto ? detectImageFormat(displayPhoto.imageUrl) : 'unknown'
	);
	const mediaLabel = $derived(formatMediaLabel(mediaFormat));
	const needsMattePadding = $derived(isAlphaOrVectorFormat(mediaFormat));
	const glyph = $derived(getSocietyGlyph(displayPhoto?.societyCode ?? 'SB'));

	const originDelta = $derived.by(() => {
		if (!lastOrigin || typeof window === 'undefined' || reducedMotion) {
			return { dx: 0, dy: 0 };
		}
		const cx = window.innerWidth * 0.5;
		const cy = window.innerHeight * 0.5;
		return {
			dx: Math.max(-220, Math.min(220, (lastOrigin.x - cx) * 0.42)),
			dy: Math.max(-180, Math.min(180, (lastOrigin.y - cy) * 0.42))
		};
	});

	const progress = $derived(Math.max(0, Math.min(1, revealSpring.current)));
	const stageScale = $derived(0.84 + progress * 0.16);
	const stageTx = $derived(originDelta.dx * (1 - progress));
	const stageTy = $derived(originDelta.dy * (1 - progress));
</script>

<svelte:window
	onkeydown={(e) => {
		if (e.key === 'Escape' && photo) {
			e.preventDefault();
			onRelease?.();
		}
	}}
/>

{#if displayPhoto}
	{@const SocietyIcon = glyph.icon}
	<div
		role="dialog"
		aria-modal="false"
		aria-label={`Inspecting ${displayPhoto.title}`}
		class="inspect-scrim pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center p-4 select-none sm:p-8"
		style:opacity={progress}
	>
		<!-- Top Telemetry HUD -->
		<div
			class="mb-3 flex w-full max-w-[min(90vw,58rem)] flex-wrap items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3.5 py-2 shadow-sm"
			style:transform={`translate3d(0, ${(1 - progress) * -10}px, 0)`}
		>
			<div class="flex flex-wrap items-center gap-2 font-mono text-[11px]">
				<span
					class={`inline-flex items-center gap-1 border px-1.5 py-0.5 font-bold uppercase ${glyph.badgeClass} ${glyph.iconClass}`}
				>
					<SocietyIcon class="h-3 w-3" aria-hidden="true" />
					<span>{displayPhoto.societyCode ?? 'SB'}</span>
				</span>
				<span class="font-semibold text-[var(--ieee-navy)]">{displayPhoto.year}</span>
				<span aria-hidden="true" class="text-[var(--border-hairline)]">/</span>
				<span class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ieee-sky)]">
					{mediaLabel}
				</span>
			</div>

			<span class="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ieee-cyan)]">
				<span class="h-1.5 w-1.5 rounded-full bg-[var(--ieee-cyan)]"></span>
				<span>Release to Return</span>
			</span>
		</div>

		<!-- Spring-Animated Uncropped Media Stage -->
		<div
			class={`relative flex max-h-[72vh] max-w-[90vw] items-center justify-center overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl ${
				needsMattePadding ? 'p-3 sm:p-5' : 'p-1.5 sm:p-2'
			}`}
			style:transform={`translate3d(${stageTx.toFixed(1)}px, ${stageTy.toFixed(1)}px, 0) scale(${stageScale.toFixed(4)})`}
		>
			{#if displayPhoto.blurhash && displayPhoto.blurhash.length >= 6 && !imgLoaded}
				<canvas
					bind:this={blurCanvas}
					width="32"
					height="24"
					aria-hidden="true"
					class="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover opacity-50"
				></canvas>
			{/if}

			{#if !imgErrored}
				<img
					bind:this={imgEl}
					src={inspectUrl}
					alt={displayPhoto.title}
					draggable="false"
					onload={() => {
						imgLoaded = true;
					}}
					onerror={() => {
						imgErrored = true;
					}}
					class={`relative max-h-[68vh] max-w-[86vw] object-contain transition-opacity duration-200 ${
						imgLoaded ? 'opacity-100' : 'opacity-0'
					}`}
				/>
			{:else}
				<div class="bg-engineering-grid flex h-56 w-80 items-center justify-center border border-[var(--border-hairline)] p-6 text-center">
					<span class="font-mono text-xs text-[var(--ieee-sky)]">
						[ {displayPhoto.societyCode ?? 'IEEE'} · PREVIEW UNAVAILABLE ]
					</span>
				</div>
			{/if}
		</div>

		<!-- Bottom Editorial Metadata -->
		<div
			class="mt-3 w-full max-w-[min(90vw,58rem)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-4 py-3 shadow-sm"
			style:transform={`translate3d(0, ${(1 - progress) * 10}px, 0)`}
		>
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2 class="font-[var(--font-display)] text-base font-bold tracking-tight text-[var(--ieee-ink)] sm:text-lg">
					{displayPhoto.title}
				</h2>
				{#if displayPhoto.eventTitle}
					<span class="font-mono text-[11px] font-medium text-[var(--ieee-sky)]">
						{displayPhoto.eventTitle}
					</span>
				{/if}
			</div>
			{#if displayPhoto.caption}
				<p class="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
					{displayPhoto.caption}
				</p>
			{/if}
		</div>
	</div>
{/if}

<style>
	.inspect-scrim {
		background-color: color-mix(in srgb, var(--bg-canvas) 86%, transparent);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
	}

	:global(:root.dark) .inspect-scrim {
		background-color: color-mix(in srgb, var(--bg-canvas) 88%, transparent);
	}
</style>
