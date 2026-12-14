<script lang="ts">
	import { decode } from 'blurhash';
	import {
		buildMediaUrl,
		detectImageFormat,
		isDirectPassthroughFormat
	} from '$lib/utils/media-format';

	let {
		src = null,
		blurhash = null,
		alt,
		aspectRatio = '16 / 9',
		sizes = '(max-width: 768px) 100vw, 50vw',
		widths = [400, 800, 1200],
		priority = false,
		objectFit = 'cover',
		transitionName = '',
		className = '',
		imgClassName = '',
		fallbackLabel = 'IEEE SB CE KGR'
	}: {
		src?: string | null;
		blurhash?: string | null;
		alt: string;
		aspectRatio?: string;
		sizes?: string;
		widths?: number[];
		priority?: boolean;
		objectFit?: 'cover' | 'contain';
		transitionName?: string;
		className?: string;
		imgClassName?: string;
		fallbackLabel?: string;
	} = $props();

	let canvasEl: HTMLCanvasElement | undefined = $state();
	let imgEl: HTMLImageElement | undefined = $state();
	let loaded = $state(false);
	let errored = $state(false);

	function buildTransformUrl(url: string, width: number): string {
		return buildMediaUrl(url, 'custom', width);
	}

	const resolvedSrc = $derived.by(() => {
		if (!src) return null;
		const fallbackWidth = widths[widths.length - 1] ?? 800;
		return buildTransformUrl(src, fallbackWidth);
	});

	const resolvedSrcSet = $derived.by(() => {
		if (!src || !src.includes('ik.imagekit.io')) return undefined;
		if (isDirectPassthroughFormat(detectImageFormat(src))) return undefined;
		return widths.map((w) => `${buildTransformUrl(src, w)} ${w}w`).join(', ');
	});

	$effect(() => {
		src;
		errored = false;
		loaded = false;
	});

	$effect(() => {
		if (!imgEl || !resolvedSrc) return;
		if (imgEl.complete && imgEl.naturalWidth > 0) {
			loaded = true;
		}
	});

	$effect(() => {
		if (!canvasEl || !blurhash || blurhash.length < 6) return;
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;

		try {
			const w = 32;
			const h = 24;
			const pixels = decode(blurhash, w, h);
			const imageData = ctx.createImageData(w, h);
			imageData.data.set(pixels);
			ctx.putImageData(imageData, 0, 0);
		} catch {
			// Ignore invalid blurhash strings gracefully
		}
	});
</script>

<div
	class={`relative overflow-hidden bg-[var(--bg-surface-muted)] ${className}`}
	style:aspect-ratio={aspectRatio}
	style:view-transition-name={transitionName || undefined}
>
	{#if blurhash && blurhash.length >= 6}
		<canvas
			bind:this={canvasEl}
			width="32"
			height="24"
			aria-hidden="true"
			class={`pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover transition-opacity duration-300 ${
				loaded ? 'opacity-0' : 'opacity-100'
			}`}
		></canvas>
	{/if}

	{#if resolvedSrc && !errored}
		<img
			bind:this={imgEl}
			src={resolvedSrc}
			srcset={resolvedSrcSet}
			sizes={resolvedSrcSet ? sizes : undefined}
			{alt}
			loading={priority ? 'eager' : 'lazy'}
			decoding={priority ? 'sync' : 'async'}
			fetchpriority={priority ? 'high' : undefined}
			onload={() => {
				loaded = true;
			}}
			onerror={() => {
				errored = true;
			}}
			class={`relative h-full w-full transition-opacity duration-300 ${
				objectFit === 'contain' ? 'object-contain' : 'object-cover'
			} ${loaded ? 'opacity-100' : 'opacity-0'} ${imgClassName}`}
		/>
	{:else}
		<div
			class="bg-engineering-grid absolute inset-0 flex flex-col items-center justify-center p-4 text-center"
		>
			<span class="font-mono text-[11px] uppercase tracking-widest text-[var(--ieee-blue)]">
				[ {fallbackLabel} ]
			</span>
		</div>
	{/if}
</div>
