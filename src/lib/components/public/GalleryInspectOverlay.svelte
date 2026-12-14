<script module lang="ts">
	import type { PublicGalleryItem } from "$lib/server/public-types";

	export interface TileScreenRect {
		left: number;
		top: number;
		width: number;
		height: number;
	}

	export interface ExpandPayload {
		photo: PublicGalleryItem;
		mode: "hold" | "lightbox";
		sourceRect: TileScreenRect;
		thumbSrc: string;
		fullSrc: string;
		naturalAspect: number;
	}
</script>

<script lang="ts">
	import { onMount, tick, untrack } from "svelte";
	import { ChevronLeft, ChevronRight, X } from "lucide-svelte";
	import {
		detectImageFormat,
		formatMediaLabel,
		isAlphaOrVectorFormat,
	} from "$lib/utils/media-format";
	import { getSocietyGlyph } from "$lib/utils/society-glyphs";

	type OverlayPhase = "idle" | "mounting" | "open" | "closing";

	let {
		payload = null,
		activeIndex = null,
		totalCount = 0,
		getReturnRect,
		onStep,
		onClosed,
	}: {
		payload: ExpandPayload | null;
		activeIndex?: number | null;
		totalCount?: number;
		getReturnRect?: (photoId: string) => TileScreenRect | null;
		onStep?: (delta: number) => void;
		onClosed?: () => void;
	} = $props();

	let phase = $state<OverlayPhase>("idle");
	let currentPayload = $state<ExpandPayload | null>(null);
	let fullLoaded = $state(false);
	let thumbErrored = $state(false);
	let fullErrored = $state(false);
	let reducedMotion = $state(false);
	let scrimVisible = $state(false);
	let hudVisible = $state(false);
	let allowResizeTransition = $state(false);
	let useFallbackFadeClose = $state(false);
	let targetRect = $state<TileScreenRect>({
		left: 0,
		top: 0,
		width: 480,
		height: 360,
	});
	let activeTransform = $state("translate3d(0px, 0px, 0) scale(1, 1)");

	let flyingCardEl: HTMLDivElement | undefined = $state();
	let fullImgEl: HTMLImageElement | undefined = $state();
	let closeBtnEl: HTMLButtonElement | undefined = $state();

	let openRaf1 = 0;
	let openRaf2 = 0;
	let closeRaf = 0;
	let hudStaggerTimer: ReturnType<typeof setTimeout> | undefined;
	let openDoneTimer: ReturnType<typeof setTimeout> | undefined;
	let closeFallbackTimer: ReturnType<typeof setTimeout> | undefined;
	let previouslyFocusedEl: HTMLElement | null = null;
	let prevBodyOverflow: string | null = null;

	function computeTargetRect(naturalAspect: number): TileScreenRect {
		if (typeof window === "undefined") {
			return { left: 100, top: 100, width: 640, height: 480 };
		}
		const safeAspect =
			Number.isFinite(naturalAspect) && naturalAspect > 0
				? naturalAspect
				: 4 / 3;
		const maxW = Math.min(window.innerWidth * 0.88, 1120);
		const maxH = Math.max(
			180,
			Math.min(window.innerHeight * 0.72, window.innerHeight - 210),
		);

		let targetW = maxW;
		let targetH = targetW / safeAspect;
		if (targetH > maxH) {
			targetH = maxH;
			targetW = targetH * safeAspect;
		}

		targetW = Math.max(140, Math.round(targetW));
		targetH = Math.max(105, Math.round(targetH));

		const targetLeft = Math.round((window.innerWidth - targetW) / 2);
		const targetTop = Math.max(
			68,
			Math.round((window.innerHeight - targetH) / 2 - 14),
		);
		return {
			left: targetLeft,
			top: targetTop,
			width: targetW,
			height: targetH,
		};
	}

	function computeInvertedTransform(
		sourceRect: TileScreenRect,
		target: TileScreenRect,
	): string {
		const dx =
			sourceRect.left +
			sourceRect.width / 2 -
			(target.left + target.width / 2);
		const dy =
			sourceRect.top +
			sourceRect.height / 2 -
			(target.top + target.height / 2);
		const sx = Math.max(0.05, sourceRect.width / Math.max(1, target.width));
		const sy = Math.max(
			0.05,
			sourceRect.height / Math.max(1, target.height),
		);
		return `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
	}

	function clearTimersAndRafs() {
		if (openRaf1) {
			cancelAnimationFrame(openRaf1);
			openRaf1 = 0;
		}
		if (openRaf2) {
			cancelAnimationFrame(openRaf2);
			openRaf2 = 0;
		}
		if (closeRaf) {
			cancelAnimationFrame(closeRaf);
			closeRaf = 0;
		}
		if (hudStaggerTimer) {
			clearTimeout(hudStaggerTimer);
			hudStaggerTimer = undefined;
		}
		if (openDoneTimer) {
			clearTimeout(openDoneTimer);
			openDoneTimer = undefined;
		}
		if (closeFallbackTimer) {
			clearTimeout(closeFallbackTimer);
			closeFallbackTimer = undefined;
		}
	}

	function lockBodyOverflow() {
		if (typeof document === "undefined" || prevBodyOverflow !== null)
			return;
		prevBodyOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
	}

	function restoreBodyOverflow() {
		if (typeof document === "undefined" || prevBodyOverflow === null)
			return;
		document.body.style.overflow = prevBodyOverflow;
		prevBodyOverflow = null;
	}

	function finishClose() {
		if (phase === "idle") return;
		clearTimersAndRafs();
		phase = "idle";
		currentPayload = null;
		fullLoaded = false;
		thumbErrored = false;
		fullErrored = false;
		scrimVisible = false;
		hudVisible = false;
		allowResizeTransition = false;
		useFallbackFadeClose = false;
		restoreBodyOverflow();

		const focusTarget = previouslyFocusedEl;
		previouslyFocusedEl = null;
		onClosed?.();

		if (focusTarget && typeof focusTarget.focus === "function") {
			requestAnimationFrame(() => {
				focusTarget.focus({ preventScroll: true });
			});
		}
	}

	export function requestClose() {
		if (!currentPayload || phase === "idle" || phase === "closing") return;

		clearTimersAndRafs();
		allowResizeTransition = false;
		scrimVisible = false;
		hudVisible = false;

		const closingPhotoId = currentPayload.photo.id;
		const returnRect = getReturnRect
			? getReturnRect(closingPhotoId)
			: currentPayload.sourceRect;

		if (reducedMotion || !returnRect) {
			useFallbackFadeClose = true;
			phase = "closing";
			activeTransform = reducedMotion
				? "translate3d(0px, 0px, 0) scale(1, 1)"
				: "translate3d(0px, 0px, 0) scale(0.92, 0.92)";
			closeFallbackTimer = setTimeout(
				finishClose,
				reducedMotion ? 170 : 250,
			);
			return;
		}

		if (phase === "mounting") {
			useFallbackFadeClose = true;
			phase = "closing";
			closeFallbackTimer = setTimeout(finishClose, 160);
			return;
		}

		const currentTarget = computeTargetRect(currentPayload.naturalAspect);
		targetRect = currentTarget;
		const returnTransform = computeInvertedTransform(
			returnRect,
			currentTarget,
		);

		useFallbackFadeClose = false;
		phase = "closing";

		closeRaf = requestAnimationFrame(() => {
			void flyingCardEl?.offsetWidth;
			activeTransform = returnTransform;
		});

		closeFallbackTimer = setTimeout(finishClose, 430);
	}

	onMount(() => {
		const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
		reducedMotion = mq.matches;

		const onReducedChange = () => {
			reducedMotion = mq.matches;
		};
		const onResize = () => {
			if (currentPayload && phase === "open") {
				targetRect = computeTargetRect(currentPayload.naturalAspect);
			}
		};

		mq.addEventListener("change", onReducedChange);
		window.addEventListener("resize", onResize);

		return () => {
			clearTimersAndRafs();
			restoreBodyOverflow();
			mq.removeEventListener("change", onReducedChange);
			window.removeEventListener("resize", onResize);
		};
	});

	$effect(() => {
		const next = payload;

		untrack(() => {
			if (!next) {
				if (currentPayload && phase !== "closing" && phase !== "idle") {
					requestClose();
				}
				return;
			}

			// Case A: Stepping to another photo while already open/mounting
			if (currentPayload && (phase === "open" || phase === "mounting")) {
				if (
					currentPayload.photo.id !== next.photo.id ||
					currentPayload.mode !== next.mode
				) {
					fullLoaded = false;
					thumbErrored = false;
					fullErrored = false;
					currentPayload = next;
					targetRect = computeTargetRect(next.naturalAspect);
					if (phase === "mounting") {
						clearTimersAndRafs();
						phase = "open";
						activeTransform =
							"translate3d(0px, 0px, 0) scale(1, 1)";
						scrimVisible = true;
						hudVisible = true;
						allowResizeTransition = true;
					}
				}
				return;
			}

			// Case B: Fresh expand from sourceRect (start FLIP flight)
			clearTimersAndRafs();
			previouslyFocusedEl =
				typeof document !== "undefined" &&
				document.activeElement instanceof HTMLElement
					? document.activeElement
					: null;

			fullLoaded = false;
			thumbErrored = false;
			fullErrored = false;
			useFallbackFadeClose = false;
			allowResizeTransition = false;
			currentPayload = next;

			const nextTarget = computeTargetRect(next.naturalAspect);
			targetRect = nextTarget;

			if (next.mode === "lightbox") {
				lockBodyOverflow();
				tick().then(() => {
					closeBtnEl?.focus({ preventScroll: true });
				});
			}

			if (reducedMotion) {
				phase = "mounting";
				activeTransform = "translate3d(0px, 0px, 0) scale(1, 1)";
				scrimVisible = false;
				hudVisible = false;
				openRaf1 = requestAnimationFrame(() => {
					void flyingCardEl?.offsetWidth;
					openRaf2 = requestAnimationFrame(() => {
						if (phase !== "mounting") return;
						phase = "open";
						scrimVisible = true;
						hudVisible = true;
					});
				});
				return;
			}

			phase = "mounting";
			activeTransform = computeInvertedTransform(
				next.sourceRect,
				nextTarget,
			);
			scrimVisible = false;
			hudVisible = false;

			openRaf1 = requestAnimationFrame(() => {
				void flyingCardEl?.offsetWidth;
				openRaf2 = requestAnimationFrame(() => {
					if (phase !== "mounting") return;
					phase = "open";
					activeTransform = "translate3d(0px, 0px, 0) scale(1, 1)";
					scrimVisible = true;

					hudStaggerTimer = setTimeout(() => {
						if (phase === "open") hudVisible = true;
					}, 100);

					openDoneTimer = setTimeout(() => {
						if (phase === "open") allowResizeTransition = true;
					}, 440);
				});
			});
		});
	});

	$effect(() => {
		if (!fullImgEl || !currentPayload?.fullSrc) return;
		if (fullImgEl.complete && fullImgEl.naturalWidth > 0) {
			fullLoaded = true;
		}
	});

	const mediaFormat = $derived(
		currentPayload
			? detectImageFormat(currentPayload.photo.imageUrl)
			: "unknown",
	);
	const mediaLabel = $derived(formatMediaLabel(mediaFormat));
	const needsMattePadding = $derived(isAlphaOrVectorFormat(mediaFormat));
	const glyph = $derived(
		getSocietyGlyph(currentPayload?.photo.societyCode ?? "SB"),
	);
	const hasSeparateFullSrc = $derived(
		Boolean(
			currentPayload &&
				currentPayload.fullSrc &&
				currentPayload.fullSrc !== currentPayload.thumbSrc,
		),
	);
	const isLightboxMode = $derived(currentPayload?.mode === "lightbox");
	const canStep = $derived(
		isLightboxMode && totalCount > 1 && Boolean(onStep),
	);
</script>

<svelte:window
	onkeydown={(e) => {
		if (!currentPayload || phase === "closing" || phase === "idle") return;
		if (e.key === "Escape") {
			e.preventDefault();
			requestClose();
		} else if (canStep && e.key === "ArrowLeft") {
			e.preventDefault();
			onStep?.(-1);
		} else if (canStep && e.key === "ArrowRight") {
			e.preventDefault();
			onStep?.(1);
		}
	}}
	onpointerup={() => {
		if (
			currentPayload?.mode === "hold" &&
			phase !== "closing" &&
			phase !== "idle"
		) {
			requestClose();
		}
	}}
	onpointercancel={() => {
		if (
			currentPayload?.mode === "hold" &&
			phase !== "closing" &&
			phase !== "idle"
		) {
			requestClose();
		}
	}}
	onblur={() => {
		if (
			currentPayload?.mode === "hold" &&
			phase !== "closing" &&
			phase !== "idle"
		) {
			requestClose();
		}
	}}
/>

{#if currentPayload && phase !== "idle"}
	{@const SocietyIcon = glyph.icon}
	<!-- Frosted Scrim + Interactive Backdrop -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		role="dialog"
		tabindex="-1"
		aria-modal={isLightboxMode ? "true" : "false"}
		aria-label={`Inspecting ${currentPayload.photo.title}`}
		onclick={(e) => {
			if (
				isLightboxMode &&
				phase === "open" &&
				e.target === e.currentTarget
			) {
				requestClose();
			}
		}}
		class={`inspect-scrim fixed inset-0 z-50 select-none transition-opacity duration-[220ms] ease-out ${
			isLightboxMode && phase === "open"
				? "pointer-events-auto"
				: "pointer-events-none"
		} ${scrimVisible ? "opacity-100" : "opacity-0"}`}
	>
		<!-- Top Telemetry HUD (100ms stagger on open, 220ms fade on close) -->
		<div
			style:bottom={`calc(100vh - ${targetRect.top - 12}px)`}
			class={`fixed left-1/2 z-20 flex w-[min(90vw,58rem)] -translate-x-1/2 flex-wrap items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3.5 py-2 shadow-sm transition-all duration-[220ms] ease-out ${
				isLightboxMode && phase === "open"
					? "pointer-events-auto"
					: "pointer-events-none"
			} ${hudVisible ? "translate-y-0 opacity-100" : "-translate-y-2.5 opacity-0"}`}
		>
			<div
				class="flex flex-wrap items-center gap-2 font-mono text-[11px]"
			>
				<span
					class={`inline-flex items-center gap-1 border px-1.5 py-0.5 font-bold uppercase ${glyph.badgeClass} ${glyph.iconClass}`}
				>
					<SocietyIcon class="h-3 w-3" aria-hidden="true" />
					<span>{currentPayload.photo.societyCode ?? "SB"}</span>
				</span>
				<span class="font-semibold text-[var(--ieee-ink)]">
					{currentPayload.photo.year}
				</span>
				<span aria-hidden="true" class="text-[var(--border-hairline)]">
					/
				</span>
				<span
					class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ieee-sky)]"
				>
					{mediaLabel}
				</span>
				{#if isLightboxMode && activeIndex !== null && totalCount > 0}
					<span
						aria-hidden="true"
						class="text-[var(--border-hairline)]"
					>
						/
					</span>
					<span class="font-semibold text-[var(--text-muted)]">
						{activeIndex + 1} / {totalCount}
					</span>
				{/if}
			</div>

			{#if isLightboxMode}
				<div class="flex items-center gap-1.5">
					{#if canStep}
						<button
							type="button"
							onclick={() => onStep?.(-1)}
							aria-label="Previous photo"
							class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1.5 text-[var(--ieee-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
						>
							<ChevronLeft class="h-4 w-4" aria-hidden="true" />
						</button>
						<button
							type="button"
							onclick={() => onStep?.(1)}
							aria-label="Next photo"
							class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1.5 text-[var(--ieee-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
						>
							<ChevronRight class="h-4 w-4" aria-hidden="true" />
						</button>
					{/if}
					<button
						bind:this={closeBtnEl}
						type="button"
						onclick={requestClose}
						aria-label="Close expanded photo"
						class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1.5 text-[var(--ieee-ink)] transition-colors hover:border-red-600 hover:text-red-600"
					>
						<X class="h-4 w-4" aria-hidden="true" />
					</button>
				</div>
			{:else}
				<span
					class="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ieee-cyan)]"
				>
					<span class="h-1.5 w-1.5 rounded-full bg-[var(--ieee-cyan)]"
					></span>
					<span>Release to Return</span>
				</span>
			{/if}
		</div>

		<!-- Bottom Editorial Metadata -->
		<div
			style:top={`${targetRect.top + targetRect.height + 12}px`}
			class={`fixed left-1/2 z-20 w-[min(90vw,58rem)] -translate-x-1/2 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-4 py-3 shadow-sm transition-all duration-[220ms] ease-out ${
				isLightboxMode && phase === "open"
					? "pointer-events-auto"
					: "pointer-events-none"
			} ${hudVisible ? "translate-y-0 opacity-100" : "translate-y-2.5 opacity-0"}`}
		>
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2
					class="font-[var(--font-display)] text-base font-bold tracking-tight text-[var(--ieee-ink)] sm:text-lg"
				>
					{currentPayload.photo.title}
				</h2>
				{#if currentPayload.photo.eventTitle}
					<span
						class="font-mono text-[11px] font-medium text-[var(--ieee-sky)]"
					>
						{currentPayload.photo.eventTitle}
					</span>
				{/if}
			</div>
			{#if currentPayload.photo.caption}
				<p
					class="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm"
				>
					{currentPayload.photo.caption}
				</p>
			{/if}
		</div>
	</div>

	<!-- Flying Shared-Element Image Frame (GPU-only transform flight) -->
	<div
		bind:this={flyingCardEl}
		ontransitionend={(e) => {
			if (e.target !== flyingCardEl || phase !== "closing") return;
			const isDone = useFallbackFadeClose
				? e.propertyName === "opacity"
				: e.propertyName === "transform";
			if (isDone) {
				finishClose();
			}
		}}
		style:left={`${targetRect.left}px`}
		style:top={`${targetRect.top}px`}
		style:width={`${targetRect.width}px`}
		style:height={`${targetRect.height}px`}
		style:transform={activeTransform}
		class={`flying-frame pointer-events-none fixed z-50 overflow-hidden rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl ${
			needsMattePadding ? "p-2 sm:p-3" : "p-1 sm:p-1.5"
		} ${
			phase === "mounting"
				? "is-mounting"
				: phase === "closing"
					? useFallbackFadeClose
						? "is-closing-fade"
						: "is-closing-flip"
					: allowResizeTransition
						? "is-open-resize"
						: "is-open"
		} ${reducedMotion ? "is-reduced" : ""}`}
	>
		<div
			class={`relative h-full w-full overflow-hidden ${
				needsMattePadding
					? "bg-[var(--bg-surface)]"
					: "bg-[var(--bg-surface-muted)]"
			}`}
		>
			{#if !thumbErrored || !fullErrored}
				<!-- Layer 1: Instant cached thumbnail from the globe/grid (zero blank flash) -->
				{#if currentPayload.thumbSrc && !thumbErrored}
					<img
						src={currentPayload.thumbSrc}
						alt={currentPayload.photo.title}
						draggable="false"
						onerror={() => {
							thumbErrored = true;
						}}
						class="pointer-events-none absolute inset-0 h-full w-full object-contain select-none"
					/>
				{/if}

				<!-- Layer 2: High-res image crossfades in silently once loaded -->
				{#if hasSeparateFullSrc && !fullErrored}
					<img
						bind:this={fullImgEl}
						src={currentPayload.fullSrc}
						alt=""
						aria-hidden="true"
						draggable="false"
						onload={() => {
							fullLoaded = true;
						}}
						onerror={() => {
							fullErrored = true;
						}}
						class={`pointer-events-none absolute inset-0 h-full w-full object-contain transition-opacity duration-300 select-none ${
							fullLoaded ? "opacity-100" : "opacity-0"
						}`}
					/>
				{/if}
			{:else}
				<div
					class="bg-engineering-grid flex h-full w-full items-center justify-center border border-[var(--border-hairline)] p-6 text-center"
				>
					<span class="font-mono text-xs text-[var(--ieee-sky)]">
						[ {currentPayload.photo.societyCode ?? "IEEE"} · PREVIEW
						UNAVAILABLE ]
					</span>
				</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	.inspect-scrim {
		background-color: color-mix(in srgb, var(--bg-canvas) 88%, transparent);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
	}

	.flying-frame {
		transform-origin: center center;
		will-change: transform, opacity;
	}

	.flying-frame.is-mounting {
		transition: none;
		opacity: 1;
	}

	.flying-frame.is-open {
		transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
		opacity: 1;
	}

	.flying-frame.is-open-resize {
		transition:
			transform 420ms cubic-bezier(0.22, 1, 0.36, 1),
			left 260ms cubic-bezier(0.22, 1, 0.36, 1),
			top 260ms cubic-bezier(0.22, 1, 0.36, 1),
			width 260ms cubic-bezier(0.22, 1, 0.36, 1),
			height 260ms cubic-bezier(0.22, 1, 0.36, 1);
		opacity: 1;
	}

	.flying-frame.is-closing-flip {
		transition: transform 340ms cubic-bezier(0.22, 1, 0.36, 1);
		opacity: 1;
	}

	.flying-frame.is-closing-fade {
		transition:
			transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
			opacity 220ms ease-out;
		opacity: 0;
	}

	.flying-frame.is-reduced.is-mounting {
		transition: none;
		opacity: 0;
	}

	.flying-frame.is-reduced.is-open {
		transition: opacity 150ms ease-out;
		opacity: 1;
	}

	.flying-frame.is-reduced.is-closing-fade {
		transition: opacity 150ms ease-out;
		opacity: 0;
	}
</style>
