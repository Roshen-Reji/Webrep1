<script lang="ts">
	import { onMount } from 'svelte';
	import type { PublicGalleryItem } from '$lib/server/public-types';
	import {
		buildMediaUrl,
		detectImageFormat,
		isAlphaOrVectorFormat
	} from '$lib/utils/media-format';
	import GalleryInspectOverlay from './GalleryInspectOverlay.svelte';

	type PointerMode = 'IDLE' | 'HOVERING' | 'PRESSING' | 'DRAGGING' | 'INSPECTING_HOLD';

	interface SphereNode {
		photo: PublicGalleryItem;
		originalIndex: number;
		normal: { x: number; y: number; z: number };
		latDeg: number;
		lonDeg: number;
	}

	let {
		photos = [],
		activeLabel = 'Gallery',
		batchOffset = 0,
		onOpenLightbox
	}: {
		photos: PublicGalleryItem[];
		activeLabel?: string;
		batchOffset?: number;
		onOpenLightbox: (index: number) => void;
	} = $props();

	let stageEl: HTMLDivElement | undefined = $state();
	let sphereRigEl: HTMLDivElement | undefined = $state();

	let isMobile = $state(false);
	let reducedMotion = $state(false);
	let hoveredId = $state<string | null>(null);
	let pressingId = $state<string | null>(null);
	let heldPhoto = $state<PublicGalleryItem | null>(null);
	let heldOrigin = $state<{ x: number; y: number } | null>(null);
	let isDragging = $state(false);
	let chargeCoords = $state<{ x: number; y: number } | null>(null);
	let tileDims = $state<Record<string, { w: number; h: number }>>({});
	let loadedTiles = $state<Record<string, boolean>>({});

	// Imperative non-reactive animation variables (60fps zero Svelte state churn)
	let stageWidth = 1200;
	let stageHeight = 640;
	let sphereRadius = 240;
	let rotY = 0.38; // radians
	let rotX = -0.18; // radians
	let velY = 0.0022;
	let velX = 0;
	let speedMultiplier = 1;
	let targetSpeedMultiplier = 1;
	let parallaxTargetX = 0;
	let parallaxTargetY = 0;
	let isVisible = true;
	let rafId = 0;
	let needsLayoutSync = true;

	let mode: PointerMode = 'IDLE';
	let activePointerId: number | null = null;
	let startX = 0;
	let startY = 0;
	let lastX = 0;
	let lastY = 0;
	let pressingNode: SphereNode | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | undefined;

	const tileEls: Record<string, HTMLButtonElement | undefined> = {};
	const hoverBoosts: Record<string, number> = {};
	const prefetchedUrls = new Set<string>();

	const maxNodes = $derived(isMobile ? 16 : 24);
	const isCompactDensity = $derived(photos.length >= 6 && photos.length <= 10);
	const baseFootprint = $derived.by(() => {
		const base = isMobile ? 120 : 175;
		return isCompactDensity ? Math.round(base * 1.12) : base;
	});
	const defaultTileSize = $derived({
		w: baseFootprint,
		h: Math.round(baseFootprint * 0.75)
	});

	const yearSpanLabel = $derived.by(() => {
		if (photos.length === 0) return '';
		let minYear = Infinity;
		let maxYear = -Infinity;
		for (const item of photos) {
			if (Number.isFinite(item.year)) {
				if (item.year < minYear) minYear = item.year;
				if (item.year > maxYear) maxYear = item.year;
			}
		}
		if (!Number.isFinite(minYear) || !Number.isFinite(maxYear)) return '';
		if (minYear === maxYear) return String(maxYear);
		const startShort = String(minYear).slice(-2);
		const endShort = String(maxYear).slice(-2);
		return `${startShort}–${endShort}`;
	});

	const visibleNodes = $derived.by((): SphereNode[] => {
		const total = photos.length;
		if (total === 0) return [];

		const count = Math.min(total, maxNodes);
		const start = total > count ? ((batchOffset % total) + total) % total : 0;
		const goldenAngle = Math.PI * (3 - Math.sqrt(5));
		const result: SphereNode[] = [];

		for (let i = 0; i < count; i++) {
			const originalIndex = (start + i) % total;
			const photo = photos[originalIndex];

			let latRad = 0;
			let lonRad = 0;

			if (count === 1) {
				latRad = 0;
				lonRad = 0;
			} else if (count <= 5) {
				// Equatorial orbital ring for sparse filtered subsets
				latRad = 0;
				lonRad = (2 * Math.PI * i) / count;
			} else {
				// Uniform Fibonacci Golden Spiral coordinates
				const y = 1 - (2 * i + 1) / count;
				latRad = Math.asin(Math.max(-1, Math.min(1, y)));
				lonRad = (goldenAngle * i) % (Math.PI * 2);
			}

			const cosLat = Math.cos(latRad);
			const normal = {
				x: cosLat * Math.sin(lonRad),
				y: Math.sin(latRad),
				z: cosLat * Math.cos(lonRad)
			};

			result.push({
				photo,
				originalIndex,
				normal,
				latDeg: (latRad * 180) / Math.PI,
				lonDeg: (lonRad * 180) / Math.PI
			});
		}

		return result;
	});

	const hoveredNode = $derived(
		hoveredId ? (visibleNodes.find((node) => node.photo.id === hoveredId) ?? null) : null
	);

	function clamp(val: number, min: number, max: number): number {
		return Math.min(max, Math.max(min, val));
	}

	function computeEditorialTileSize(
		naturalWidth: number,
		naturalHeight: number,
		maxFootprint: number
	): { w: number; h: number } {
		if (
			!Number.isFinite(naturalWidth) ||
			!Number.isFinite(naturalHeight) ||
			naturalWidth <= 0 ||
			naturalHeight <= 0
		) {
			return { w: maxFootprint, h: Math.round(maxFootprint * 0.75) };
		}

		// Preserve natural aspect ratio clamped cleanly between 0.65 (portrait) and 1.65 (landscape)
		const ratio = clamp(naturalWidth / naturalHeight, 0.65, 1.65);
		if (ratio >= 1) {
			return {
				w: maxFootprint,
				h: Math.max(64, Math.round(maxFootprint / ratio))
			};
		}
		return {
			w: Math.max(64, Math.round(maxFootprint * ratio)),
			h: maxFootprint
		};
	}

	function computeSphereRadius(width: number, height: number, mobile: boolean, compact: boolean): number {
		const raw = Math.min(width, height) * 0.36;
		const clamped = mobile ? clamp(raw, 130, 190) : clamp(raw, 170, 300);
		return compact ? Math.round(clamped * 0.88) : Math.round(clamped);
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
		pressingNode = null;
		chargeCoords = null;
	}

	function releaseInspectHold() {
		clearHoldState();
		heldPhoto = null;
		heldOrigin = null;
		isDragging = false;
		mode = hoveredId ? 'HOVERING' : 'IDLE';
		targetSpeedMultiplier = hoveredId ? 0.12 : 1;
	}

	// Re-sync 3D sphere placement when filtered photos, batch, or footprint change
	$effect(() => {
		visibleNodes;
		baseFootprint;
		needsLayoutSync = true;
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

	function handleTileImageLoad(photo: PublicGalleryItem, img: HTMLImageElement) {
		loadedTiles[photo.id] = true;
		if (img.naturalWidth > 0 && img.naturalHeight > 0) {
			const sized = computeEditorialTileSize(img.naturalWidth, img.naturalHeight, baseFootprint);
			const prev = tileDims[photo.id];
			if (!prev || prev.w !== sized.w || prev.h !== sized.h) {
				tileDims[photo.id] = sized;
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
		const tileBtn = target?.closest<HTMLElement>('[data-globe-tile]');
		const tileId = tileBtn?.dataset.globeTile ?? null;
		const node = tileId ? (visibleNodes.find((item) => item.photo.id === tileId) ?? null) : null;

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

		if (node) {
			mode = 'PRESSING';
			pressingId = node.photo.id;
			pressingNode = node;
			targetSpeedMultiplier = 0;
			prefetchInspectImage(node.photo.imageUrl);

			const rect = stageEl.getBoundingClientRect();
			chargeCoords = {
				x: e.clientX - rect.left,
				y: e.clientY - rect.top
			};

			if (holdTimer) clearTimeout(holdTimer);
			const origin = { x: e.clientX, y: e.clientY };
			const heldCandidate = node.photo;

			holdTimer = setTimeout(() => {
				if (mode !== 'PRESSING' || pressingNode?.photo.id !== heldCandidate.id) return;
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

		if (mode === 'PRESSING' && pressingNode) {
			const targetIndex = pressingNode.originalIndex;
			clearHoldState();
			mode = hoveredId ? 'HOVERING' : 'IDLE';
			targetSpeedMultiplier = hoveredId ? 0.12 : 1;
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
		targetSpeedMultiplier = hoveredId ? 0.12 : 1;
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
		if (!stage) return;

		const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
		const mobileMq = window.matchMedia('(max-width: 767px)');

		reducedMotion = reducedMq.matches;
		isMobile = mobileMq.matches;
		if (reducedMotion) {
			velY = 0;
			velX = 0;
		}

		function measureStage() {
			if (!stage) return;
			const rect = stage.getBoundingClientRect();
			stageWidth = Math.max(300, Math.floor(rect.width));
			stageHeight = Math.max(480, Math.floor(rect.height));
			const nextRadius = computeSphereRadius(stageWidth, stageHeight, isMobile, isCompactDensity);
			if (nextRadius !== sphereRadius) {
				sphereRadius = nextRadius;
				needsLayoutSync = true;
			}
		}

		function renderFrame() {
			const rig = sphereRigEl;
			const nodes = visibleNodes;
			const count = nodes.length;
			if (!rig) return;

			const nextRadius = computeSphereRadius(stageWidth, stageHeight, isMobile, isCompactDensity);
			if (nextRadius !== sphereRadius) {
				sphereRadius = nextRadius;
				needsLayoutSync = true;
			}

			if (mode !== 'DRAGGING' && mode !== 'PRESSING' && mode !== 'INSPECTING_HOLD') {
				speedMultiplier += (targetSpeedMultiplier - speedMultiplier) * 0.1;

				if (count === 1) {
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

			const rotXDeg = (rotX * 180) / Math.PI;
			const rotYDeg = (rotY * 180) / Math.PI;
			rig.style.transform = `rotateX(${rotXDeg.toFixed(3)}deg) rotateY(${rotYDeg.toFixed(3)}deg)`;

			const cosY = Math.cos(rotY);
			const sinY = Math.sin(rotY);
			const cosX = Math.cos(rotX);
			const sinX = Math.sin(rotX);

			for (let i = 0; i < count; i++) {
				const node = nodes[i];
				const el = tileEls[node.photo.id];
				if (!el) continue;

				// Rotate unit normal by sphereRig transform (rotateY then rotateX)
				const z1 = -node.normal.x * sinY + node.normal.z * cosY;
				const zPrime = node.normal.y * sinX + z1 * cosX;

				const isFocused = hoveredId === node.photo.id || pressingId === node.photo.id;
				const prevBoost = hoverBoosts[node.photo.id] ?? 0;
				const targetBoost = isFocused ? 1 : 0;
				const nextBoost = reducedMotion
					? targetBoost
					: prevBoost + (targetBoost - prevBoost) * 0.18;
				const boostSettled = Math.abs(nextBoost - prevBoost) < 0.0008;
				const finalBoost = boostSettled ? targetBoost : nextBoost;
				hoverBoosts[node.photo.id] = finalBoost;

				if (needsLayoutSync || !boostSettled || prevBoost !== finalBoost) {
					const zDist = sphereRadius + finalBoost * 22;
					const scale = 1 + finalBoost * 0.04;
					el.style.transform = `translate(-50%, -50%) rotateY(${node.lonDeg.toFixed(3)}deg) rotateX(${(-node.latDeg).toFixed(3)}deg) translateZ(${zDist.toFixed(2)}px) scale(${scale.toFixed(4)})`;
				}

				// Smooth atmospheric opacity: back hemisphere (0.10..0.24) -> front hemisphere (0.55..1.0)
				let opacity: number;
				if (zPrime <= 0) {
					opacity = 0.1 + (zPrime + 1) * 0.14;
				} else if (zPrime <= 0.16) {
					opacity = 0.24 + (zPrime / 0.16) * 0.31;
				} else {
					opacity = 0.55 + ((zPrime - 0.16) / 0.84) * 0.45;
				}

				if (isFocused) {
					opacity = Math.max(opacity, 0.96);
				} else if (hoveredId && zPrime > 0) {
					opacity *= 0.82;
				}

				// Prevent accidental hits on far-side cards
				const canInteract = zPrime > 0.05;
				el.style.opacity = clamp(opacity, 0.1, 1).toFixed(3);
				el.style.pointerEvents = canInteract ? 'auto' : 'none';
				el.tabIndex = canInteract ? 0 : -1;
			}

			needsLayoutSync = false;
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
			reducedMq.removeEventListener('change', onReducedChange);
			mobileMq.removeEventListener('change', onMobileChange);
			window.removeEventListener('blur', onWindowBlur);
			window.removeEventListener('pointerup', handleStagePointerEnd);
			window.removeEventListener('pointercancel', handleStagePointerEnd);
		};
	});
</script>

<!-- Full-bleed, borderless editorial stage floating directly on var(--bg-canvas) -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	bind:this={stageEl}
	role="region"
	aria-label="Interactive 3D Editorial Gallery Sphere"
	onpointerdown={handleStagePointerDown}
	onpointermove={handleStagePointerMove}
	onpointerup={handleStagePointerEnd}
	onpointercancel={handleStagePointerEnd}
	onpointerleave={() => {
		parallaxTargetX = 0;
		parallaxTargetY = 0;
	}}
	onkeydown={handleStageKeydown}
	class="globe-stage relative h-[78vh] min-h-[540px] max-h-[820px] w-full overflow-hidden bg-[var(--bg-canvas)] select-none"
>
	<!-- Layer 1: Editorial Flanking Display Typography & Corner Watermarks -->
	<div aria-hidden="true" class="pointer-events-none absolute inset-0 z-0 select-none">
		<span
			class="absolute top-6 left-5 font-[var(--font-display)] text-[clamp(2.5rem,5.5vw,5rem)] font-bold leading-none tracking-tight text-[var(--ieee-navy)] md:top-1/2 md:left-12 md:-translate-y-1/2 dark:text-[var(--ieee-ink)]"
		>
			{activeLabel}
		</span>

		{#if yearSpanLabel}
			<span
				class="absolute top-6 right-5 font-[var(--font-display)] text-[clamp(2.5rem,5.5vw,5rem)] font-bold leading-none tracking-tight text-[var(--ieee-navy)] md:top-1/2 md:right-14 md:-translate-y-1/2 dark:text-[var(--ieee-ink)]"
			>
				{yearSpanLabel}
			</span>
		{/if}

		<span
			class="editorial-watermark absolute bottom-2 left-4 font-[var(--font-display)] text-[clamp(3rem,7.5vw,6.5rem)] font-bold leading-none tracking-tighter md:left-10"
		>
			IEEE SB
		</span>

		<span
			class="editorial-watermark absolute right-4 bottom-2 font-[var(--font-display)] text-[clamp(3rem,7.5vw,6.5rem)] font-bold leading-none tracking-tighter md:right-14"
		>
			CE KGR
		</span>
	</div>

	<!-- Layer 2: True 3D Perspective Viewport (preserve-3d surface-tangent rig) -->
	<div
		class={`absolute inset-0 z-10 transition-all duration-200 ease-out ${
			heldPhoto ? 'globe-receded' : ''
		}`}
	>
		<div class="globe-perspective flex h-full w-full items-center justify-center">
			<div bind:this={sphereRigEl} class="sphere-rig relative h-0 w-0">
				{#each visibleNodes as node (node.photo.id)}
					{@const dims = tileDims[node.photo.id] ?? defaultTileSize}
					{@const fmt = detectImageFormat(node.photo.imageUrl)}
					{@const isAlphaOrVec = isAlphaOrVectorFormat(fmt)}
					{@const isFocused = hoveredId === node.photo.id || pressingId === node.photo.id}
					{@const thumbUrl = buildMediaUrl(node.photo.imageUrl, 'thumb')}
					<button
						bind:this={tileEls[node.photo.id]}
						data-globe-tile={node.photo.id}
						type="button"
						aria-label={`${node.photo.title} — ${node.photo.societyCode ?? 'SB'} ${node.photo.year}. Hold to inspect or press Enter for lightbox.`}
						style:width={`${dims.w}px`}
						style:height={`${dims.h}px`}
						onpointerenter={(e) => {
							if (e.pointerType !== 'mouse' || isDragging || heldPhoto || pressingId) return;
							hoveredId = node.photo.id;
							mode = 'HOVERING';
							targetSpeedMultiplier = 0.12;
							prefetchInspectImage(node.photo.imageUrl);
						}}
						onpointerleave={() => {
							if (hoveredId === node.photo.id) {
								hoveredId = null;
								if (!isDragging && !pressingId && !heldPhoto) {
									mode = 'IDLE';
									targetSpeedMultiplier = 1;
								}
							}
						}}
						onfocus={() => {
							hoveredId = node.photo.id;
							targetSpeedMultiplier = 0.12;
							prefetchInspectImage(node.photo.imageUrl);
						}}
						onblur={() => {
							if (hoveredId === node.photo.id) {
								hoveredId = null;
								targetSpeedMultiplier = 1;
							}
						}}
						onclick={(e) => {
							if (e.detail === 0) {
								onOpenLightbox(node.originalIndex);
							}
						}}
						oncontextmenu={(e) => e.preventDefault()}
						class={`globe-tile absolute top-0 left-0 overflow-hidden rounded-[2px] border p-1.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ieee-blue)] ${
							isFocused
								? 'border-[var(--ieee-blue)] bg-[var(--ieee-navy)] dark:border-[var(--ieee-sky)] dark:bg-[var(--bg-surface)]'
								: 'border-[var(--ieee-navy)]/15 bg-[var(--ieee-navy)] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)]'
						}`}
					>
						<span
							class={`block h-full w-full overflow-hidden ${
								isAlphaOrVec ? 'bg-[var(--bg-surface)]' : ''
							}`}
						>
							<img
								use:syncNaturalDimensions={node.photo}
								src={thumbUrl}
								alt={node.photo.title}
								draggable="false"
								loading="eager"
								decoding="async"
								onload={(e) => {
									if (e.currentTarget instanceof HTMLImageElement) {
										handleTileImageLoad(node.photo, e.currentTarget);
									}
								}}
								class={`pointer-events-none h-full w-full transition-opacity duration-200 ${
									fmt === 'svg' ? 'object-contain' : isAlphaOrVec ? 'object-contain' : 'object-cover'
								} ${loadedTiles[node.photo.id] ? 'opacity-100' : 'opacity-90'}`}
							/>
						</span>
					</button>
				{/each}
			</div>
		</div>

		<!-- 0ms Circular Hold Charge Ring -->
		{#if pressingId && chargeCoords && !heldPhoto}
			<div
				aria-hidden="true"
				class="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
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

	<!-- Minimal Hover Caption Line (Zero Idle Chrome; Appears Only When Pointing at a Card) -->
	{#if hoveredNode && !heldPhoto && !isDragging}
		<div
			aria-live="polite"
			class="pointer-events-none absolute right-6 bottom-5 left-6 z-20 flex justify-center"
		>
			<p class="truncate bg-[var(--bg-canvas)]/85 px-3 py-1 font-mono text-[11px] tracking-wide text-[var(--ieee-navy)] backdrop-blur-xs dark:text-[var(--ieee-ink)]">
				<span class="font-semibold text-[var(--ieee-blue)] dark:text-[var(--ieee-sky)]">
					[{hoveredNode.photo.societyCode ?? 'SB'}] · {hoveredNode.photo.year}
				</span>
				<span aria-hidden="true" class="mx-2 text-[var(--text-muted)]">—</span>
				<span>{hoveredNode.photo.title}</span>
				<span aria-hidden="true" class="mx-2 text-[var(--text-muted)]">·</span>
				<span class="uppercase text-[var(--text-muted)]">Hold to inspect</span>
			</p>
		</div>
	{/if}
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

	.globe-perspective {
		perspective: 1150px;
		perspective-origin: 50% 50%;
	}

	.sphere-rig {
		transform-style: preserve-3d;
		will-change: transform;
	}

	.globe-tile {
		backface-visibility: visible;
		-webkit-touch-callout: none;
		-webkit-user-select: none;
		user-select: none;
		will-change: transform, opacity;
	}

	.editorial-watermark {
		color: color-mix(in srgb, var(--ieee-ink) 6%, transparent);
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
