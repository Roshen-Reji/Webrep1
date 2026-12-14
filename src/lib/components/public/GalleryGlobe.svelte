<script lang="ts">
	import { onMount } from 'svelte';
	import { LayoutGrid, RefreshCw } from 'lucide-svelte';
	import type { PublicGalleryItem } from '$lib/server/public-types';
	import {
		buildMediaUrl,
		computeTileFrameSize,
		detectImageFormat,
		isAlphaOrVectorFormat
	} from '$lib/utils/media-format';
	import { getSocietyGlyph } from '$lib/utils/society-glyphs';
	import GalleryInspectOverlay from './GalleryInspectOverlay.svelte';

	type PointerMode = 'IDLE' | 'HOVERING' | 'PRESSING' | 'DRAGGING' | 'INSPECTING_HOLD';

	interface SpherePoint {
		x: number;
		y: number;
		z: number;
	}

	interface GlobeEntry {
		photo: PublicGalleryItem;
		originalIndex: number;
		point: SpherePoint;
	}

	let {
		photos = [],
		onOpenLightbox,
		onSwitchToGrid
	}: {
		photos: PublicGalleryItem[];
		onOpenLightbox: (index: number) => void;
		onSwitchToGrid?: () => void;
	} = $props();

	let stageEl: HTMLDivElement | undefined = $state();
	let canvasEl: HTMLCanvasElement | undefined = $state();

	let isMobile = $state(false);
	let reducedMotion = $state(false);
	let batchOffset = $state(0);
	let hoveredId = $state<string | null>(null);
	let pressingId = $state<string | null>(null);
	let heldPhoto = $state<PublicGalleryItem | null>(null);
	let heldOrigin = $state<{ x: number; y: number } | null>(null);
	let isDragging = $state(false);
	let chargeCoords = $state<{ x: number; y: number } | null>(null);
	let tileDims = $state<Record<string, { w: number; h: number }>>({});
	let loadedTiles = $state<Record<string, boolean>>({});

	// Imperative non-reactive animation variables (60fps zero Svelte churn)
	let stageWidth = 900;
	let stageHeight = 580;
	let rotY = 0.35;
	let rotX = -0.18;
	let velY = 0.0022;
	let velX = 0;
	let speedMultiplier = 1;
	let targetSpeedMultiplier = 1;
	let parallaxTargetX = 0;
	let parallaxTargetY = 0;
	let isVisible = true;
	let rafId = 0;

	let mode: PointerMode = 'IDLE';
	let activePointerId: number | null = null;
	let startX = 0;
	let startY = 0;
	let lastX = 0;
	let lastY = 0;
	let pressingEntry: GlobeEntry | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | undefined;

	const tileEls: Record<string, HTMLButtonElement | undefined> = {};
	const prefetchedUrls = new Set<string>();

	const maxNodes = $derived(isMobile ? 16 : 24);
	const defaultTileSize = $derived(isMobile ? { w: 112, h: 84 } : { w: 152, h: 114 });

	const visibleEntries = $derived.by((): GlobeEntry[] => {
		const total = photos.length;
		if (total === 0) return [];

		const count = Math.min(total, maxNodes);
		const start = total > count ? batchOffset % total : 0;
		const goldenAngle = Math.PI * (3 - Math.sqrt(5));
		const result: GlobeEntry[] = [];

		for (let i = 0; i < count; i++) {
			const originalIndex = (start + i) % total;
			const photo = photos[originalIndex];
			let x = 0;
			let y = 0;
			let z = 1;

			if (count === 1) {
				x = 0;
				y = 0;
				z = 1;
			} else if (count <= 5) {
				// Equatorial Orbital Ring for sparse filtered sets
				const theta = (2 * Math.PI * i) / count;
				x = Math.cos(theta);
				y = 0;
				z = Math.sin(theta);
			} else {
				// Uniform Fibonacci Golden Spiral distribution
				y = 1 - (2 * i + 1) / count;
				const r = Math.sqrt(Math.max(0, 1 - y * y));
				const theta = goldenAngle * i;
				x = r * Math.cos(theta);
				z = r * Math.sin(theta);
			}

			result.push({ photo, originalIndex, point: { x, y, z } });
		}

		return result;
	});

	const hoveredEntry = $derived(
		hoveredId ? (visibleEntries.find((entry) => entry.photo.id === hoveredId) ?? null) : null
	);

	const hasMoreThanCap = $derived(photos.length > maxNodes);

	function clamp(val: number, min: number, max: number): number {
		return Math.min(max, Math.max(min, val));
	}

	function prefetchInspectImage(url: string) {
		if (typeof Image === 'undefined' || !url || prefetchedUrls.has(url)) return;
		const inspectUrl = buildMediaUrl(url, 'inspect');
		if (!inspectUrl || prefetchedUrls.has(inspectUrl)) return;
		prefetchedUrls.add(inspectUrl);
		const img = new Image();
		img.decoding = 'async';
		img.src = inspectUrl;
	}

	function clearHoldState() {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = undefined;
		}
		pressingId = null;
		pressingEntry = null;
		chargeCoords = null;
	}

	function releaseInspectHold() {
		clearHoldState();
		heldPhoto = null;
		heldOrigin = null;
		isDragging = false;
		mode = hoveredId ? 'HOVERING' : 'IDLE';
		targetSpeedMultiplier = hoveredId ? 0.15 : 1;
	}

	// Reset batch & interaction state when filter results change
	$effect(() => {
		photos;
		batchOffset = 0;
		hoveredId = null;
		clearHoldState();
		heldPhoto = null;
		heldOrigin = null;
		isDragging = false;
		mode = 'IDLE';
		targetSpeedMultiplier = 1;
		if (photos.length >= 2 && photos.length <= 5) {
			rotX = -0.24;
		} else if (photos.length === 1) {
			rotX = 0;
			rotY = 0;
		}
	});

	function shuffleBatch() {
		if (photos.length <= maxNodes) return;
		batchOffset = (batchOffset + maxNodes) % photos.length;
		hoveredId = null;
		clearHoldState();
	}

	function handleTileImageLoad(photo: PublicGalleryItem, img: HTMLImageElement) {
		loadedTiles[photo.id] = true;
		if (img.naturalWidth > 0 && img.naturalHeight > 0) {
			const footprint = isMobile ? 128 : 184;
			const sized = computeTileFrameSize(img.naturalWidth, img.naturalHeight, footprint);
			const prev = tileDims[photo.id];
			if (!prev || prev.w !== sized.width || prev.h !== sized.height) {
				tileDims[photo.id] = { w: sized.width, h: sized.height };
			}
		}
	}

	function syncNaturalDimensions(img: HTMLImageElement, photo: PublicGalleryItem) {
		if (img.complete && img.naturalWidth > 0) {
			handleTileImageLoad(photo, img);
		}
		return {
			update(nextPhoto: PublicGalleryItem) {
				if (img.complete && img.naturalWidth > 0) {
					handleTileImageLoad(nextPhoto, img);
				}
			}
		};
	}

	function handleStagePointerDown(e: PointerEvent) {
		if (!stageEl) return;
		if (e.pointerType === 'mouse' && e.button !== 0) return;

		const target = e.target as HTMLElement | null;
		// Allow toolbar control buttons outside the canvas/tiles to handle clicks normally
		if (target?.closest('[data-globe-control]')) return;

		const tileBtn = target?.closest<HTMLElement>('[data-globe-tile]');
		const tileId = tileBtn?.dataset.globeTile ?? null;
		const entry = tileId ? (visibleEntries.find((item) => item.photo.id === tileId) ?? null) : null;

		activePointerId = e.pointerId;
		startX = e.clientX;
		startY = e.clientY;
		lastX = e.clientX;
		lastY = e.clientY;

		try {
			stageEl.setPointerCapture(e.pointerId);
		} catch {
			// Ignore capture errors in synthetic test environments
		}

		if (entry) {
			mode = 'PRESSING';
			pressingId = entry.photo.id;
			pressingEntry = entry;
			targetSpeedMultiplier = 0;
			prefetchInspectImage(entry.photo.imageUrl);

			const rect = stageEl.getBoundingClientRect();
			chargeCoords = {
				x: e.clientX - rect.left,
				y: e.clientY - rect.top
			};

			if (holdTimer) clearTimeout(holdTimer);
			const origin = { x: e.clientX, y: e.clientY };
			const heldCandidate = entry.photo;

			holdTimer = setTimeout(() => {
				if (mode !== 'PRESSING' || pressingEntry?.photo.id !== heldCandidate.id) return;
				mode = 'INSPECTING_HOLD';
				chargeCoords = null;
				heldPhoto = heldCandidate;
				heldOrigin = origin;
				if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
					navigator.vibrate(10);
				}
			}, 220);
		} else {
			mode = 'DRAGGING';
			isDragging = true;
			hoveredId = null;
			targetSpeedMultiplier = 0;
		}
	}

	function handleStagePointerMove(e: PointerEvent) {
		if (!stageEl) return;

		// Subtle parallax tilt when cursor drifts across stage while unhovered
		if (e.pointerType === 'mouse' && activePointerId === null && !hoveredId && !reducedMotion) {
			const rect = stageEl.getBoundingClientRect();
			if (rect.width > 0 && rect.height > 0) {
				const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
				const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
				parallaxTargetX = clamp(nx, -1, 1);
				parallaxTargetY = clamp(ny, -1, 1);
			}
		}

		if (activePointerId === null || e.pointerId !== activePointerId) return;

		if (mode === 'PRESSING') {
			const moved = Math.hypot(e.clientX - startX, e.clientY - startY);
			if (moved > 6) {
				clearHoldState();
				mode = 'DRAGGING';
				isDragging = true;
				hoveredId = null;
				targetSpeedMultiplier = 0;
			} else {
				return;
			}
		}

		if (mode === 'DRAGGING') {
			const dx = e.clientX - lastX;
			const dy = e.clientY - lastY;
			lastX = e.clientX;
			lastY = e.clientY;

			rotY += dx * 0.0052;
			rotX = clamp(rotX - dy * 0.0052, -1.15, 1.15);
			velY = clamp(dx * 0.0046, -0.085, 0.085);
			velX = clamp(-dy * 0.0046, -0.085, 0.085);
		}
	}

	function handleStagePointerEnd(e: PointerEvent) {
		if (activePointerId === null || e.pointerId !== activePointerId) return;
		activePointerId = null;

		if (stageEl) {
			try {
				if (stageEl.hasPointerCapture(e.pointerId)) {
					stageEl.releasePointerCapture(e.pointerId);
				}
			} catch {
				// Ignore
			}
		}

		if (mode === 'PRESSING' && pressingEntry) {
			const targetIndex = pressingEntry.originalIndex;
			clearHoldState();
			mode = hoveredId ? 'HOVERING' : 'IDLE';
			targetSpeedMultiplier = hoveredId ? 0.15 : 1;
			onOpenLightbox(targetIndex);
			return;
		}

		if (mode === 'INSPECTING_HOLD') {
			releaseInspectHold();
			return;
		}

		isDragging = false;
		clearHoldState();
		mode = hoveredId ? 'HOVERING' : 'IDLE';
		targetSpeedMultiplier = hoveredId ? 0.15 : 1;
	}

	function handleStageKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowLeft') {
			e.preventDefault();
			velY = -0.028;
			rotY -= 0.14;
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			velY = 0.028;
			rotY += 0.14;
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			rotX = clamp(rotX + 0.12, -1.15, 1.15);
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			rotX = clamp(rotX - 0.12, -1.15, 1.15);
		}
	}

	onMount(() => {
		const stage = stageEl;
		const canvas = canvasEl;
		if (!stage || !canvas) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
		const mobileMq = window.matchMedia('(max-width: 767px)');

		reducedMotion = reducedMq.matches;
		isMobile = mobileMq.matches;
		if (reducedMotion) {
			velY = 0;
			velX = 0;
		}

		let ringStroke = 'rgba(0, 98, 155, 0.14)';
		let axisStroke = 'rgba(0, 98, 155, 0.24)';
		let haloColor = 'rgba(0, 98, 155, 0.08)';
		let dpr = 1;

		function readThemeColors() {
			const isDark = document.documentElement.classList.contains('dark');
			if (isDark) {
				ringStroke = 'rgba(56, 163, 224, 0.18)';
				axisStroke = 'rgba(56, 189, 248, 0.28)';
				haloColor = 'rgba(56, 163, 224, 0.12)';
			} else {
				ringStroke = 'rgba(0, 98, 155, 0.14)';
				axisStroke = 'rgba(0, 98, 155, 0.24)';
				haloColor = 'rgba(0, 98, 155, 0.07)';
			}
		}

		function measureStage() {
			if (!stage || !canvas || !ctx) return;
			const rect = stage.getBoundingClientRect();
			stageWidth = Math.max(280, Math.floor(rect.width));
			stageHeight = Math.max(380, Math.floor(rect.height));
			dpr = Math.min(window.devicePixelRatio || 1, 2);

			canvas.width = Math.floor(stageWidth * dpr);
			canvas.height = Math.floor(stageHeight * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		}

		function projectPoint(
			x: number,
			y: number,
			z: number,
			cosY: number,
			sinY: number,
			cosX: number,
			sinX: number,
			radius: number,
			focal: number
		) {
			const x1 = x * cosY + z * sinY;
			const z1 = -x * sinY + z * cosY;
			const y2 = y * cosX - z1 * sinX;
			const z2 = y * sinX + z1 * cosX;
			const s = focal / Math.max(1, focal - z2 * radius);
			return {
				u: x1 * radius * s,
				v: y2 * radius * s,
				z2
			};
		}

		function drawWireframe(
			cosY: number,
			sinY: number,
			cosX: number,
			sinX: number,
			radius: number,
			focal: number
		) {
			if (!ctx) return;
			ctx.clearRect(0, 0, stageWidth, stageHeight);

			const cx = stageWidth * 0.5;
			const cy = stageHeight * 0.5;

			// Soft radial depth halo
			const halo = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.48);
			halo.addColorStop(0, haloColor);
			halo.addColorStop(1, 'transparent');
			ctx.fillStyle = halo;
			ctx.fillRect(0, 0, stageWidth, stageHeight);

			const segments = 48;
			const latitudes = [-0.66, 0, 0.66];
			ctx.strokeStyle = ringStroke;
			ctx.lineWidth = 1;

			// Latitude rings
			for (const latY of latitudes) {
				const r = Math.sqrt(Math.max(0, 1 - latY * latY));
				ctx.beginPath();
				for (let i = 0; i <= segments; i++) {
					const angle = (i / segments) * Math.PI * 2;
					const p = projectPoint(
						r * Math.cos(angle),
						latY,
						r * Math.sin(angle),
						cosY,
						sinY,
						cosX,
						sinX,
						radius,
						focal
					);
					if (i === 0) ctx.moveTo(cx + p.u, cy + p.v);
					else ctx.lineTo(cx + p.u, cy + p.v);
				}
				ctx.stroke();
			}

			// Longitude meridians
			const meridians = [0, Math.PI / 3, (2 * Math.PI) / 3];
			for (const phi of meridians) {
				const cosPhi = Math.cos(phi);
				const sinPhi = Math.sin(phi);
				ctx.beginPath();
				for (let i = 0; i <= segments; i++) {
					const angle = (i / segments) * Math.PI * 2;
					const r = Math.cos(angle);
					const y = Math.sin(angle);
					const p = projectPoint(
						r * cosPhi,
						y,
						r * sinPhi,
						cosY,
						sinY,
						cosX,
						sinX,
						radius,
						focal
					);
					if (i === 0) ctx.moveTo(cx + p.u, cy + p.v);
					else ctx.lineTo(cx + p.u, cy + p.v);
				}
				ctx.stroke();
			}

			// Polar axis markers
			ctx.strokeStyle = axisStroke;
			ctx.lineWidth = 1.25;
			for (const poleY of [-1.06, 1.06]) {
				const p = projectPoint(0, poleY, 0, cosY, sinY, cosX, sinX, radius, focal);
				const px = cx + p.u;
				const py = cy + p.v;
				ctx.beginPath();
				ctx.moveTo(px - 5, py);
				ctx.lineTo(px + 5, py);
				ctx.moveTo(px, py - 5);
				ctx.lineTo(px, py + 5);
				ctx.stroke();
			}
		}

		function renderFrame() {
			const entries = visibleEntries;
			const count = entries.length;

			if (mode !== 'DRAGGING' && mode !== 'PRESSING' && mode !== 'INSPECTING_HOLD') {
				speedMultiplier += (targetSpeedMultiplier - speedMultiplier) * 0.1;

				if (count === 1) {
					// Keep single photo gracefully centered with gentle parallax tilt
					rotY += (parallaxTargetX * 0.14 - rotY) * 0.08;
					rotX += (parallaxTargetY * -0.1 - rotX) * 0.08;
				} else {
					const baseVelY = reducedMotion ? 0 : 0.0022 * speedMultiplier;
					const targetParallaxVelX =
						!reducedMotion && !hoveredId ? parallaxTargetY * -0.0005 * speedMultiplier : 0;

					velY = velY * 0.94 + baseVelY * 0.06;
					velX = velX * 0.94 + targetParallaxVelX * 0.06;

					rotY += velY;
					rotX = clamp(rotX + velX, -1.15, 1.15);
				}
			}

			const radius = isMobile
				? Math.max(115, Math.min(stageWidth * 0.36, stageHeight * 0.32, 174))
				: Math.max(150, Math.min(stageWidth * 0.32, stageHeight * 0.36, 252));
			const focal = 2.8 * radius;

			const cosY = Math.cos(rotY);
			const sinY = Math.sin(rotY);
			const cosX = Math.cos(rotX);
			const sinX = Math.sin(rotX);

			drawWireframe(cosY, sinY, cosX, sinX, radius, focal);

			for (let i = 0; i < count; i++) {
				const entry = entries[i];
				const el = tileEls[entry.photo.id];
				if (!el) continue;

				const { u, v, z2 } = projectPoint(
					entry.point.x,
					entry.point.y,
					entry.point.z,
					cosY,
					sinY,
					cosX,
					sinX,
					radius,
					focal
				);

				const depthNorm = (z2 + 1) * 0.5;
				const isFocused = hoveredId === entry.photo.id || pressingId === entry.photo.id;
				const baseOpacity = 0.16 + depthNorm * 0.84;
				const opacity = hoveredId && !isFocused ? baseOpacity * 0.78 : baseOpacity;
				const depthScale = 0.6 + depthNorm * 0.48;
				const finalScale = isFocused ? depthScale * 1.08 : depthScale;
				const zIndex = Math.round((z2 + 1) * 100) + (isFocused ? 120 : 0);

				el.style.transform = `translate3d(${u.toFixed(1)}px, ${v.toFixed(1)}px, 0) scale(${finalScale.toFixed(3)}) translate(-50%, -50%)`;
				el.style.opacity = opacity.toFixed(3);
				el.style.zIndex = String(zIndex);
				el.style.pointerEvents = z2 > -0.1 ? 'auto' : 'none';
			}
		}

		function loop() {
			renderFrame();
			if (isVisible) {
				rafId = requestAnimationFrame(loop);
			} else {
				rafId = 0;
			}
		}

		function startLoop() {
			if (isVisible && !rafId) {
				rafId = requestAnimationFrame(loop);
			}
		}

		function stopLoop() {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
		}

		readThemeColors();
		measureStage();
		renderFrame();

		const resizeObserver = new ResizeObserver(() => {
			measureStage();
			renderFrame();
		});
		resizeObserver.observe(stage);

		const intersectionObserver = new IntersectionObserver(
			(entries) => {
				isVisible = entries.some((entry) => entry.isIntersecting);
				if (isVisible) startLoop();
				else stopLoop();
			},
			{ threshold: 0.02 }
		);
		intersectionObserver.observe(stage);

		const themeObserver = new MutationObserver(() => {
			readThemeColors();
			renderFrame();
		});
		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['class']
		});

		const onReducedChange = () => {
			reducedMotion = reducedMq.matches;
			if (reducedMotion) {
				velY = 0;
				velX = 0;
			}
		};
		const onMobileChange = () => {
			isMobile = mobileMq.matches;
			measureStage();
		};
		const onWindowBlur = () => {
			if (heldPhoto || pressingId || isDragging) {
				activePointerId = null;
				releaseInspectHold();
			}
		};

		reducedMq.addEventListener('change', onReducedChange);
		mobileMq.addEventListener('change', onMobileChange);
		window.addEventListener('blur', onWindowBlur);
		window.addEventListener('pointerup', handleStagePointerEnd);
		window.addEventListener('pointercancel', handleStagePointerEnd);

		startLoop();

		return () => {
			stopLoop();
			clearHoldState();
			resizeObserver.disconnect();
			intersectionObserver.disconnect();
			themeObserver.disconnect();
			reducedMq.removeEventListener('change', onReducedChange);
			mobileMq.removeEventListener('change', onMobileChange);
			window.removeEventListener('blur', onWindowBlur);
			window.removeEventListener('pointerup', handleStagePointerEnd);
			window.removeEventListener('pointercancel', handleStagePointerEnd);
		};
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	bind:this={stageEl}
	role="region"
	aria-label="Interactive 3D Gallery Globe"
	onpointerdown={handleStagePointerDown}
	onpointermove={handleStagePointerMove}
	onpointerup={handleStagePointerEnd}
	onpointercancel={handleStagePointerEnd}
	onpointerleave={() => {
		parallaxTargetX = 0;
		parallaxTargetY = 0;
	}}
	onkeydown={handleStageKeydown}
	class="globe-stage relative h-[32rem] w-full overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-canvas)] select-none sm:h-[38rem] lg:h-[42rem]"
>
	<!-- Background Wireframe Canvas + Projected Tiles (recede softly while Inspect Overlay is active) -->
	<div
		class={`relative h-full w-full transition-all duration-200 ease-out ${
			heldPhoto ? 'globe-receded' : ''
		}`}
	>
		<canvas
			bind:this={canvasEl}
			aria-hidden="true"
			class="pointer-events-none absolute inset-0 h-full w-full"
		></canvas>

		<!-- Projected 3D DOM Photo Nodes -->
		<div class="relative h-full w-full">
			{#each visibleEntries as entry (entry.photo.id)}
				{@const dims = tileDims[entry.photo.id] ?? defaultTileSize}
				{@const fmt = detectImageFormat(entry.photo.imageUrl)}
				{@const isAlphaOrVec = isAlphaOrVectorFormat(fmt)}
				{@const isFocused = hoveredId === entry.photo.id || pressingId === entry.photo.id}
				{@const thumbUrl = buildMediaUrl(entry.photo.imageUrl, 'thumb')}
				<button
					bind:this={tileEls[entry.photo.id]}
					data-globe-tile={entry.photo.id}
					type="button"
					aria-label={`${entry.photo.title} — ${entry.photo.societyCode ?? 'SB'} ${entry.photo.year}. Hold to inspect or press Enter for lightbox.`}
					style:width={`${dims.w}px`}
					style:height={`${dims.h}px`}
					onpointerenter={(e) => {
						if (e.pointerType !== 'mouse' || isDragging || heldPhoto || pressingId) return;
						hoveredId = entry.photo.id;
						mode = 'HOVERING';
						targetSpeedMultiplier = 0.15;
						prefetchInspectImage(entry.photo.imageUrl);
					}}
					onpointerleave={() => {
						if (hoveredId === entry.photo.id) {
							hoveredId = null;
							if (!isDragging && !pressingId && !heldPhoto) {
								mode = 'IDLE';
								targetSpeedMultiplier = 1;
							}
						}
					}}
					onfocus={() => {
						hoveredId = entry.photo.id;
						targetSpeedMultiplier = 0.15;
						prefetchInspectImage(entry.photo.imageUrl);
					}}
					onblur={() => {
						if (hoveredId === entry.photo.id) {
							hoveredId = null;
							targetSpeedMultiplier = 1;
						}
					}}
					onclick={(e) => {
						// Mouse & touch taps are disambiguated in pointerup (< 220ms & <= 6px);
						// keyboard Enter/Space activations have detail === 0.
						if (e.detail === 0) {
							onOpenLightbox(entry.originalIndex);
						}
					}}
					oncontextmenu={(e) => e.preventDefault()}
					class={`globe-tile group absolute top-1/2 left-1/2 overflow-hidden border bg-[var(--bg-surface)] text-left shadow-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ieee-blue)] ${
						isFocused
							? 'border-[var(--ieee-blue)] shadow-lg'
							: 'border-[var(--border-hairline)]'
					} ${isAlphaOrVec ? 'p-1.5' : 'p-0'}`}
				>
					<img
						use:syncNaturalDimensions={entry.photo}
						src={thumbUrl}
						alt={entry.photo.title}
						draggable="false"
						loading="eager"
						decoding="async"
						onload={(e) => {
							if (e.currentTarget instanceof HTMLImageElement) {
								handleTileImageLoad(entry.photo, e.currentTarget);
							}
						}}
						class={`pointer-events-none h-full w-full transition-opacity duration-200 ${
							fmt === 'svg' ? 'object-contain' : isAlphaOrVec ? 'object-contain' : 'object-cover'
						} ${loadedTiles[entry.photo.id] ? 'opacity-100' : 'opacity-90'}`}
					/>

					<span
						aria-hidden="true"
						class={`pointer-events-none absolute top-1.5 left-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[var(--ieee-sky)] transition-opacity ${
							isFocused ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
						}`}
					>
						[{entry.photo.societyCode ?? 'SB'}]
					</span>
				</button>
			{/each}
		</div>

		<!-- 0ms Circular Hold Charge Ring -->
		{#if pressingId && chargeCoords && !heldPhoto}
			<div
				aria-hidden="true"
				class="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-1/2"
				style:left={`${chargeCoords.x}px`}
				style:top={`${chargeCoords.y}px`}
			>
				<svg class="h-14 w-14 -rotate-90" viewBox="0 0 48 48">
					<circle
						cx="24"
						cy="24"
						r="19"
						fill="none"
						stroke="var(--border-hairline)"
						stroke-width="2.5"
						opacity="0.7"
					/>
					<circle
						cx="24"
						cy="24"
						r="19"
						fill="none"
						stroke="var(--ieee-cyan)"
						stroke-width="3"
						stroke-linecap="round"
						stroke-dasharray="119.38"
						class="charge-ring-progress"
					/>
				</svg>
			</div>
		{/if}
	</div>

	<!-- Top Left Density & Batch Guardrail Pill -->
	<div
		data-globe-control
		class="absolute top-3 left-3 z-30 flex flex-wrap items-center gap-2 sm:top-4 sm:left-4"
	>
		<span class="border border-[var(--border-hairline)] bg-[var(--bg-surface)]/92 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] backdrop-blur-xs">
			{#if visibleEntries.length <= 5 && visibleEntries.length >= 2}
				ORBITAL RING // {visibleEntries.length} PHOTOS
			{:else if hasMoreThanCap}
				SHOWING {visibleEntries.length} OF {photos.length}
			{:else}
				3D SPHERE // {visibleEntries.length} {visibleEntries.length === 1 ? 'PHOTO' : 'PHOTOS'}
			{/if}
		</span>

		{#if hasMoreThanCap}
			<button
				type="button"
				onclick={shuffleBatch}
				class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ieee-sky)] transition-colors hover:border-[var(--ieee-blue)]"
			>
				<RefreshCw class="h-3 w-3" aria-hidden="true" />
				<span>Shuffle Batch</span>
			</button>
			{#if onSwitchToGrid}
				<button
					type="button"
					onclick={onSwitchToGrid}
					class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ieee-ink)] transition-colors hover:border-[var(--ieee-blue)]"
				>
					<LayoutGrid class="h-3 w-3" aria-hidden="true" />
					<span>View All in Grid</span>
				</button>
			{/if}
		{/if}
	</div>

	<!-- Bottom Floating HUD Telemetry Pill -->
	<div class="pointer-events-none absolute right-3 bottom-3 left-3 z-30 flex justify-center sm:bottom-4">
		{#if hoveredEntry && !heldPhoto && !isDragging}
			{@const glyph = getSocietyGlyph(hoveredEntry.photo.societyCode)}
			{@const Icon = glyph.icon}
			<div class="flex max-w-full flex-wrap items-center justify-center gap-2 border border-[var(--ieee-blue)]/45 bg-[var(--bg-surface)]/95 px-3.5 py-1.5 shadow-md backdrop-blur-xs">
				<span
					class={`inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${glyph.badgeClass} ${glyph.iconClass}`}
				>
					<Icon class="h-3 w-3" aria-hidden="true" />
					<span>{hoveredEntry.photo.societyCode ?? 'SB'}</span>
				</span>
				<span class="font-mono text-[11px] font-semibold text-[var(--ieee-sky)]">
					{hoveredEntry.photo.year}
				</span>
				<span aria-hidden="true" class="text-[var(--border-hairline)]">—</span>
				<span class="max-w-[16rem] truncate font-[var(--font-display)] text-xs font-bold text-[var(--ieee-ink)] sm:max-w-md sm:text-sm">
					{hoveredEntry.photo.title}
				</span>
				<span class="border-l border-[var(--border-hairline)] pl-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ieee-cyan)]">
					HOLD TO INSPECT
				</span>
			</div>
		{:else if !heldPhoto}
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] backdrop-blur-xs">
				{isDragging
					? 'SPINNING TRACKBALL...'
					: 'DRAG TO ORBIT · HOLD TILE TO INSPECT · TAP FOR LIGHTBOX'}
			</div>
		{/if}
	</div>
</div>

<GalleryInspectOverlay photo={heldPhoto} sourceOrigin={heldOrigin} onRelease={releaseInspectHold} />

<style>
	.globe-stage {
		touch-action: none;
		-webkit-touch-callout: none;
		-webkit-user-select: none;
		user-select: none;
		cursor: grab;
	}

	.globe-stage:active {
		cursor: grabbing;
	}

	.globe-tile {
		-webkit-touch-callout: none;
		-webkit-user-select: none;
		user-select: none;
		will-change: transform, opacity;
	}

	.globe-receded {
		transform: scale(0.94);
		filter: blur(6px);
	}

	@keyframes charge-ring-fill {
		from {
			stroke-dashoffset: 119.38;
		}
		to {
			stroke-dashoffset: 0;
		}
	}

	.charge-ring-progress {
		stroke-dashoffset: 119.38;
		animation: charge-ring-fill 220ms linear forwards;
	}

	@media (prefers-reduced-motion: reduce) {
		.globe-receded {
			transform: none;
			filter: none;
		}

		.charge-ring-progress {
			animation: none;
			stroke-dashoffset: 0;
		}
	}
</style>
