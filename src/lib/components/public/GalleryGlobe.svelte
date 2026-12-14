<script lang="ts">
	import { onMount, tick } from "svelte";
	import type { PublicGalleryItem } from "$lib/server/public-types";
	import {
		buildMediaUrl,
		detectImageFormat,
		isAlphaOrVectorFormat,
	} from "$lib/utils/media-format";
	import type {
		ExpandPayload,
		TileScreenRect,
	} from "./GalleryInspectOverlay.svelte";

	type PointerMode =
		| "IDLE"
		| "HOVERING"
		| "PRESSING"
		| "DRAGGING"
		| "INSPECTING_HOLD";

	interface SphereNode {
		photo: PublicGalleryItem;
		originalIndex: number;
		normal: { x: number; y: number; z: number };
		latDeg: number;
		lonDeg: number;
	}

	const SLICE_COUNT = 5;
	const SLICE_CENTER_INDEX = 2;
	const SLICE_INDICES = [0, 1, 2, 3, 4] as const;
	const SLICE_OVERLAP_PX = 1.5;
	const MAX_SPHERE_NODES_DESKTOP = 18;
	const MAX_SPHERE_NODES_MOBILE = 12;

	let {
		photos = [],
		activeLabel = "Gallery",
		batchOffset = 0,
		activePhotoId = null,
		onExpand,
		onReleaseHold,
	}: {
		photos: PublicGalleryItem[];
		activeLabel?: string;
		batchOffset?: number;
		activePhotoId?: string | null;
		onExpand: (payload: ExpandPayload) => void;
		onReleaseHold?: () => void;
	} = $props();

	let stageEl: HTMLDivElement | undefined = $state();
	let sphereRigEl: HTMLDivElement | undefined = $state();

	let isMobile = $state(false);
	let reducedMotion = $state(false);
	let stageWidth = $state(1200);
	let stageHeight = $state(640);
	let hoveredId = $state<string | null>(null);
	let pressingId = $state<string | null>(null);
	let isDragging = $state(false);
	let chargeCoords = $state<{ x: number; y: number } | null>(null);
	let tileRatios = $state<Record<string, number>>({});
	let loadedTiles = $state<Record<string, boolean>>({});

	// Imperative non-reactive animation variables (60fps zero Svelte state churn)
	let rotY = 0.38; // radians
	let rotX = -0.18; // radians
	let velY = 0.0022;
	let velX = 0;
	let speedMultiplier = 1;
	let targetSpeedMultiplier = 1;
	let spinFactor = 1;
	let isFrozen = false;
	let prevActivePhotoId: string | null = null;
	let parallaxTargetX = 0;
	let parallaxTargetY = 0;
	let isVisible = true;
	let rafId = 0;
	let needsLayoutSync = true;
	let renderFrameFn: (() => void) | null = null;

	let mode: PointerMode = "IDLE";
	let activePointerId: number | null = null;
	let startX = 0;
	let startY = 0;
	let lastX = 0;
	let lastY = 0;
	let pressingNode: SphereNode | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | undefined;

	const tileEls: Record<string, HTMLButtonElement | undefined> = {};
	const hoverBoosts: Record<string, number> = {};
	const lastOpacities: Record<string, string> = {};
	const lastInteractable: Record<string, boolean> = {};
	const prefetchedUrls = new Set<string>();

	const maxNodes = $derived(
		isMobile ? MAX_SPHERE_NODES_MOBILE : MAX_SPHERE_NODES_DESKTOP,
	);
	const baseFootprint = $derived(isMobile ? 92 : 132);
	const sphereRadius = $derived(
		computeSphereRadius(stageWidth, stageHeight, isMobile),
	);

	const visibleNodes = $derived.by((): SphereNode[] => {
		const total = photos.length;
		if (total === 0) return [];

		const count = Math.min(total, maxNodes);
		const start =
			total > count ? ((batchOffset % total) + total) % total : 0;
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
				z: cosLat * Math.cos(lonRad),
			};

			result.push({
				photo,
				originalIndex,
				normal,
				latDeg: (latRad * 180) / Math.PI,
				lonDeg: (lonRad * 180) / Math.PI,
			});
		}

		return result;
	});

	const hoveredNode = $derived(
		hoveredId && activePhotoId === null
			? (visibleNodes.find((node) => node.photo.id === hoveredId) ?? null)
			: null,
	);

	export function getTileAspect(photoId: string): number {
		const ratio = tileRatios[photoId];
		return ratio && Number.isFinite(ratio) && ratio > 0 ? ratio : 4 / 3;
	}

	export function getTileRect(photoId: string): TileScreenRect | null {
		const node = visibleNodes.find((item) => item.photo.id === photoId);
		if (!node) return null;

		const cosY = Math.cos(rotY);
		const sinY = Math.sin(rotY);
		const cosX = Math.cos(rotX);
		const sinX = Math.sin(rotX);
		const z1 = -node.normal.x * sinY + node.normal.z * cosY;
		const zPrime = node.normal.y * sinX + z1 * cosX;
		if (zPrime <= 0.05) return null;

		const el = tileEls[photoId];
		if (!el) return null;

		const slices = el.children;
		if (!slices || slices.length === 0) {
			const r = el.getBoundingClientRect();
			return r.width > 0 && r.height > 0
				? { left: r.left, top: r.top, width: r.width, height: r.height }
				: null;
		}

		let minLeft = Infinity;
		let minTop = Infinity;
		let maxRight = -Infinity;
		let maxBottom = -Infinity;

		for (let i = 0; i < slices.length; i++) {
			const r = (slices[i] as HTMLElement).getBoundingClientRect();
			if (r.width <= 0 && r.height <= 0) continue;
			if (r.left < minLeft) minLeft = r.left;
			if (r.top < minTop) minTop = r.top;
			if (r.right > maxRight) maxRight = r.right;
			if (r.bottom > maxBottom) maxBottom = r.bottom;
		}

		if (
			!Number.isFinite(minLeft) ||
			!Number.isFinite(minTop) ||
			maxRight <= minLeft ||
			maxBottom <= minTop
		) {
			return null;
		}

		return {
			left: minLeft,
			top: minTop,
			width: maxRight - minLeft,
			height: maxBottom - minTop,
		};
	}

	function clamp(val: number, min: number, max: number): number {
		return Math.min(max, Math.max(min, val));
	}

	function computeTileSizeFromRatio(
		ratio: number | undefined,
		maxFootprint: number,
	): { w: number; h: number } {
		if (!ratio || !Number.isFinite(ratio) || ratio <= 0) {
			return { w: maxFootprint, h: Math.round(maxFootprint * 0.75) };
		}

		// Preserve natural aspect ratio clamped cleanly between 0.65 (portrait) and 1.65 (landscape)
		const clampedRatio = clamp(ratio, 0.65, 1.65);
		if (clampedRatio >= 1) {
			return {
				w: maxFootprint,
				h: Math.max(52, Math.round(maxFootprint / clampedRatio)),
			};
		}
		return {
			w: Math.max(52, Math.round(maxFootprint * clampedRatio)),
			h: maxFootprint,
		};
	}

	function computeSphereRadius(
		width: number,
		height: number,
		mobile: boolean,
	): number {
		const raw = Math.min(width, height) * 0.405;
		const clamped = mobile ? clamp(raw, 148, 215) : clamp(raw, 220, 345);
		return Math.round(clamped);
	}

	function getSliceGeometry(tileW: number, radius: number) {
		const safeRadius = Math.max(120, radius);
		const segW = tileW / SLICE_COUNT;
		const alphaDeg = (tileW / safeRadius) * (180 / Math.PI);
		const deltaThetaDeg = alphaDeg / SLICE_COUNT;
		return { segW, deltaThetaDeg };
	}

	function prefetchInspectImage(url: string) {
		if (typeof Image === "undefined" || !url || prefetchedUrls.has(url))
			return;
		const inspectUrl = buildMediaUrl(url, "inspect");
		if (!inspectUrl || prefetchedUrls.has(inspectUrl)) return;
		prefetchedUrls.add(inspectUrl);
		const img = new Image();
		img.decoding = "async";
		img.src = inspectUrl;
	}

	function buildExpandPayload(
		photo: PublicGalleryItem,
		expandMode: "hold" | "lightbox",
		sourceRect: TileScreenRect,
	): ExpandPayload {
		return {
			photo,
			mode: expandMode,
			sourceRect,
			thumbSrc: buildMediaUrl(photo.imageUrl, "thumb"),
			fullSrc: buildMediaUrl(photo.imageUrl, "inspect"),
			naturalAspect: getTileAspect(photo.id),
		};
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

	function resetHoldInteraction() {
		clearHoldState();
		isDragging = false;
		hoveredId = null;
		mode = "IDLE";
		targetSpeedMultiplier = 1;
	}

	// Freeze sphere and hide source tile while an image is expanded; ramp spin back up on close
	$effect(() => {
		const currentActive = activePhotoId;
		const wasFrozen = prevActivePhotoId !== null;
		const willFreeze = currentActive !== null;
		prevActivePhotoId = currentActive;

		isFrozen = willFreeze;
		needsLayoutSync = true;

		if (willFreeze) {
			chargeCoords = null;
		} else if (wasFrozen) {
			spinFactor = 0;
			velY = 0;
			velX = 0;
			hoveredId = null;
			mode = "IDLE";
			targetSpeedMultiplier = 1;
		}

		renderFrameFn?.();
	});

	// Re-sync 3D sphere placement when filtered photos, batch, or footprint change
	$effect(() => {
		visibleNodes;
		baseFootprint;
		sphereRadius;
		needsLayoutSync = true;
		hoveredId = null;
		clearHoldState();
		isDragging = false;
		mode = "IDLE";
		targetSpeedMultiplier = 1;
		for (const key of Object.keys(lastOpacities)) {
			delete lastOpacities[key];
		}
		for (const key of Object.keys(lastInteractable)) {
			delete lastInteractable[key];
		}
		if (photos.length >= 2 && photos.length <= 5) {
			rotX = -0.24;
		} else if (photos.length === 1) {
			rotX = 0;
			rotY = 0;
		}
		tick().then(() => {
			renderFrameFn?.();
		});
	});

	function handleTileImageLoad(
		photo: PublicGalleryItem,
		img: HTMLImageElement,
	) {
		loadedTiles[photo.id] = true;
		if (img.naturalWidth > 0 && img.naturalHeight > 0) {
			const nextRatio = img.naturalWidth / img.naturalHeight;
			const prevRatio = tileRatios[photo.id];
			if (
				prevRatio === undefined ||
				Math.abs(prevRatio - nextRatio) > 0.002
			) {
				tileRatios[photo.id] = nextRatio;
			}
		}
	}

	function syncNaturalDimensions(
		img: HTMLImageElement,
		photo: PublicGalleryItem,
	) {
		if (img.complete && img.naturalWidth > 0) {
			handleTileImageLoad(photo, img);
		}
		return {
			update(nextPhoto: PublicGalleryItem) {
				if (img.complete && img.naturalWidth > 0) {
					handleTileImageLoad(nextPhoto, img);
				}
			},
		};
	}

	function handleStagePointerDown(e: PointerEvent) {
		if (!stageEl || isFrozen || activePhotoId !== null) return;
		if (e.pointerType === "mouse" && e.button !== 0) return;

		const target = e.target as HTMLElement | null;
		const tileBtn = target?.closest<HTMLElement>("[data-globe-tile]");
		const tileId = tileBtn?.dataset.globeTile ?? null;
		const node = tileId
			? (visibleNodes.find((item) => item.photo.id === tileId) ?? null)
			: null;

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
			mode = "PRESSING";
			pressingId = node.photo.id;
			pressingNode = node;
			targetSpeedMultiplier = 0;
			prefetchInspectImage(node.photo.imageUrl);

			const rect = stageEl.getBoundingClientRect();
			chargeCoords = {
				x: e.clientX - rect.left,
				y: e.clientY - rect.top,
			};

			if (holdTimer) clearTimeout(holdTimer);
			const heldCandidate = node.photo;

			holdTimer = setTimeout(() => {
				if (
					mode !== "PRESSING" ||
					pressingNode?.photo.id !== heldCandidate.id ||
					isFrozen ||
					activePhotoId !== null
				) {
					return;
				}
				const sourceRect = getTileRect(heldCandidate.id);
				if (!sourceRect) {
					clearHoldState();
					mode = "IDLE";
					targetSpeedMultiplier = 1;
					return;
				}
				mode = "INSPECTING_HOLD";
				chargeCoords = null;
				if (
					typeof navigator !== "undefined" &&
					typeof navigator.vibrate === "function"
				) {
					navigator.vibrate(10);
				}
				onExpand(buildExpandPayload(heldCandidate, "hold", sourceRect));
			}, 220);
		} else {
			mode = "DRAGGING";
			isDragging = true;
			hoveredId = null;
			targetSpeedMultiplier = 0;
		}
	}

	function handleStagePointerMove(e: PointerEvent) {
		if (!stageEl) return;

		if (
			e.pointerType === "mouse" &&
			activePointerId === null &&
			!hoveredId &&
			!reducedMotion &&
			!isFrozen
		) {
			const rect = stageEl.getBoundingClientRect();
			if (rect.width > 0 && rect.height > 0) {
				const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
				const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
				parallaxTargetX = clamp(nx, -1, 1);
				parallaxTargetY = clamp(ny, -1, 1);
			}
		}

		if (activePointerId === null || e.pointerId !== activePointerId) return;

		if (mode === "PRESSING") {
			const moved = Math.hypot(e.clientX - startX, e.clientY - startY);
			if (moved > 6) {
				clearHoldState();
				mode = "DRAGGING";
				isDragging = true;
				hoveredId = null;
				targetSpeedMultiplier = 0;
			} else {
				return;
			}
		}

		if (mode === "DRAGGING" && !isFrozen) {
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

		if (mode === "PRESSING" && pressingNode) {
			const targetPhoto = pressingNode.photo;
			const sourceRect = getTileRect(targetPhoto.id);
			clearHoldState();
			mode = "IDLE";
			hoveredId = null;
			targetSpeedMultiplier = 1;
			if (sourceRect) {
				onExpand(buildExpandPayload(targetPhoto, "lightbox", sourceRect));
			}
			return;
		}

		if (mode === "INSPECTING_HOLD") {
			resetHoldInteraction();
			onReleaseHold?.();
			return;
		}

		isDragging = false;
		clearHoldState();
		mode = hoveredId ? "HOVERING" : "IDLE";
		targetSpeedMultiplier = hoveredId ? 0.12 : 1;
	}

	function handleStageKeydown(e: KeyboardEvent) {
		if (isFrozen || activePhotoId !== null) return;
		if (e.key === "ArrowLeft") {
			e.preventDefault();
			velY = -0.028;
			rotY -= 0.14;
		} else if (e.key === "ArrowRight") {
			e.preventDefault();
			velY = 0.028;
			rotY += 0.14;
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			rotX = clamp(rotX + 0.12, -1.15, 1.15);
		} else if (e.key === "ArrowDown") {
			e.preventDefault();
			rotX = clamp(rotX - 0.12, -1.15, 1.15);
		}
	}

	onMount(() => {
		const stage = stageEl;
		if (!stage) return;

		const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
		const mobileMq = window.matchMedia("(max-width: 767px)");

		reducedMotion = reducedMq.matches;
		isMobile = mobileMq.matches;
		if (reducedMotion) {
			velY = 0;
			velX = 0;
		}

		function measureStage() {
			if (!stage) return;
			const rect = stage.getBoundingClientRect();
			const nextW = Math.max(300, Math.floor(rect.width));
			const nextH = Math.max(480, Math.floor(rect.height));
			if (nextW !== stageWidth) stageWidth = nextW;
			if (nextH !== stageHeight) stageHeight = nextH;
			needsLayoutSync = true;
		}

		function renderFrame() {
			const rig = sphereRigEl;
			const nodes = visibleNodes;
			const count = nodes.length;
			if (!rig) return;

			if (
				!isFrozen &&
				mode !== "DRAGGING" &&
				mode !== "PRESSING" &&
				mode !== "INSPECTING_HOLD"
			) {
				speedMultiplier +=
					(targetSpeedMultiplier - speedMultiplier) * 0.1;

				if (spinFactor < 1) {
					spinFactor += (1 - spinFactor) * 0.07;
					if (spinFactor > 0.998) spinFactor = 1;
				}

				if (count === 1) {
					rotY += (parallaxTargetX * 0.14 - rotY) * 0.08;
					rotX += (parallaxTargetY * -0.1 - rotX) * 0.08;
				} else {
					const baseVelY = reducedMotion
						? 0
						: 0.0022 * speedMultiplier * spinFactor;
					const targetParallaxVelX =
						!reducedMotion && !hoveredId
							? parallaxTargetY * -0.0005 * speedMultiplier * spinFactor
							: 0;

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

				const isExpandedSource = activePhotoId === node.photo.id;
				const isFocused =
					!isFrozen &&
					(hoveredId === node.photo.id || pressingId === node.photo.id);
				const prevBoost = hoverBoosts[node.photo.id] ?? 0;
				const targetBoost = isExpandedSource
					? prevBoost
					: isFocused
						? 1
						: 0;
				const nextBoost = reducedMotion
					? targetBoost
					: prevBoost + (targetBoost - prevBoost) * 0.18;
				const boostSettled = Math.abs(nextBoost - prevBoost) < 0.0008;
				const finalBoost = boostSettled ? targetBoost : nextBoost;
				hoverBoosts[node.photo.id] = finalBoost;

				if (
					needsLayoutSync ||
					!boostSettled ||
					prevBoost !== finalBoost
				) {
					const liftZ = finalBoost * 14;
					const scale = 1 + finalBoost * 0.04;
					el.style.transform = `rotateY(${node.lonDeg.toFixed(3)}deg) rotateX(${(-node.latDeg).toFixed(3)}deg) translateZ(${liftZ.toFixed(2)}px) scale(${scale.toFixed(4)})`;
				}

				// Smooth atmospheric opacity: back hemisphere (0.10..0.22) -> front hemisphere (0.55..1.0)
				let opacity: number;
				if (zPrime <= 0) {
					opacity = 0.1 + (zPrime + 1) * 0.12;
				} else if (zPrime <= 0.16) {
					opacity = 0.22 + (zPrime / 0.16) * 0.33;
				} else {
					opacity = 0.55 + ((zPrime - 0.16) / 0.84) * 0.45;
				}

				if (isFocused) {
					opacity = Math.max(opacity, 0.96);
				} else if (!isFrozen && hoveredId && zPrime > 0) {
					opacity *= 0.82;
				}

				// Apply opacity on leaf slices (0 while expanded source so there is no duplicate behind flying frame)
				const opacityStr = isExpandedSource
					? "0"
					: clamp(opacity, 0.1, 1).toFixed(3);
				if (needsLayoutSync || lastOpacities[node.photo.id] !== opacityStr) {
					lastOpacities[node.photo.id] = opacityStr;
					const slices = el.children;
					for (let s = 0; s < slices.length; s++) {
						(slices[s] as HTMLElement).style.opacity = opacityStr;
					}
				}

				// Prevent accidental hits on far-side or currently expanded cards
				const canInteract = !isFrozen && !isExpandedSource && zPrime > 0.05;
				if (needsLayoutSync || lastInteractable[node.photo.id] !== canInteract) {
					lastInteractable[node.photo.id] = canInteract;
					el.style.pointerEvents = canInteract ? "auto" : "none";
					el.tabIndex = canInteract ? 0 : -1;
				}
			}

			needsLayoutSync = false;
		}

		renderFrameFn = renderFrame;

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
			{ threshold: 0.02 },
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
			if (mode === "INSPECTING_HOLD") {
				activePointerId = null;
				resetHoldInteraction();
				onReleaseHold?.();
			} else if (pressingId || isDragging) {
				activePointerId = null;
				resetHoldInteraction();
			}
		};

		reducedMq.addEventListener("change", onReducedChange);
		mobileMq.addEventListener("change", onMobileChange);
		window.addEventListener("blur", onWindowBlur);
		window.addEventListener("pointerup", handleStagePointerEnd);
		window.addEventListener("pointercancel", handleStagePointerEnd);

		startLoop();

		return () => {
			renderFrameFn = null;
			stopLoop();
			clearHoldState();
			resizeObserver.disconnect();
			intersectionObserver.disconnect();
			reducedMq.removeEventListener("change", onReducedChange);
			mobileMq.removeEventListener("change", onMobileChange);
			window.removeEventListener("blur", onWindowBlur);
			window.removeEventListener("pointerup", handleStagePointerEnd);
			window.removeEventListener("pointercancel", handleStagePointerEnd);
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
	class="globe-stage relative h-[82vh] min-h-[580px] max-h-[880px] w-full overflow-hidden bg-[var(--bg-canvas)] select-none touch-none"
>
	<!-- Layer 1: Timeless Editorial Flanking Typography & Corner Watermarks -->
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-0 z-0 select-none"
	>
		<span
			class="absolute top-6 left-5 font-[var(--font-display)] text-[clamp(2.5rem,5.5vw,5rem)] font-bold leading-none tracking-tight text-[var(--ieee-ink)] md:top-1/2 md:left-12 md:-translate-y-1/2"
		>
			{activeLabel}
		</span>

		<span
			class="absolute top-6 right-5 font-[var(--font-display)] text-[clamp(2.5rem,5.5vw,5rem)] font-bold leading-none tracking-tight text-[var(--ieee-ink)] md:top-1/2 md:right-14 md:-translate-y-1/2"
		>
			Archive
		</span>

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

	<!-- Layer 2: True 3D Perspective Viewport (preserve-3d 5-slice curved sphere rig) -->
	<div class="absolute inset-0 z-10">
		<div
			class="globe-perspective flex h-full w-full items-center justify-center"
		>
			<div bind:this={sphereRigEl} class="sphere-rig relative h-0 w-0">
				{#each visibleNodes as node (node.photo.id)}
					{@const dims = computeTileSizeFromRatio(
						tileRatios[node.photo.id],
						baseFootprint,
					)}
					{@const { segW, deltaThetaDeg } = getSliceGeometry(
						dims.w,
						sphereRadius,
					)}
					{@const fmt = detectImageFormat(node.photo.imageUrl)}
					{@const isAlphaOrVec = isAlphaOrVectorFormat(fmt)}
					{@const isFocused =
						activePhotoId === null &&
						(hoveredId === node.photo.id ||
							pressingId === node.photo.id)}
					{@const thumbUrl = buildMediaUrl(
						node.photo.imageUrl,
						"thumb",
					)}
					<button
						bind:this={tileEls[node.photo.id]}
						data-globe-tile={node.photo.id}
						type="button"
						aria-label={`${node.photo.title} — ${node.photo.societyCode ?? "SB"} ${node.photo.year}. Hold to inspect or press Enter for lightbox.`}
						style:transform={`rotateY(${node.lonDeg.toFixed(3)}deg) rotateX(${(-node.latDeg).toFixed(3)}deg)`}
						onpointerenter={(e) => {
							if (
								e.pointerType !== "mouse" ||
								isFrozen ||
								activePhotoId !== null ||
								isDragging ||
								pressingId
							)
								return;
							hoveredId = node.photo.id;
							mode = "HOVERING";
							targetSpeedMultiplier = 0.12;
							prefetchInspectImage(node.photo.imageUrl);
						}}
						onpointerleave={() => {
							if (hoveredId === node.photo.id) {
								hoveredId = null;
								if (!isDragging && !pressingId && !isFrozen) {
									mode = "IDLE";
									targetSpeedMultiplier = 1;
								}
							}
						}}
						onfocus={() => {
							if (isFrozen || activePhotoId !== null) return;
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
							if (
								e.detail === 0 &&
								!isFrozen &&
								activePhotoId === null
							) {
								const sourceRect = getTileRect(node.photo.id);
								if (sourceRect) {
									onExpand(
										buildExpandPayload(
											node.photo,
											"lightbox",
											sourceRect,
										),
									);
								}
							}
						}}
						oncontextmenu={(e) => e.preventDefault()}
						class="curved-tile absolute top-0 left-0 h-0 w-0 cursor-grab border-0 bg-transparent p-0 text-left focus:outline-none active:cursor-grabbing"
					>
						{#each SLICE_INDICES as k (k)}
							{@const sliceWidth =
								k < SLICE_COUNT - 1
									? segW + SLICE_OVERLAP_PX
									: segW}
							{@const sliceAngleDeg =
								(k - SLICE_CENTER_INDEX) * deltaThetaDeg}
							<span
								aria-hidden="true"
								class="globe-slice absolute top-0 left-0 block overflow-hidden"
								style:width={`${sliceWidth.toFixed(3)}px`}
								style:height={`${dims.h}px`}
								style:transform-origin={`${(segW / 2).toFixed(3)}px 50%`}
								style:transform={`translate(${(-segW / 2).toFixed(3)}px, -50%) rotateY(${sliceAngleDeg.toFixed(3)}deg) translateZ(${sphereRadius}px)`}
							>
								<span
									class={`curved-tile-card pointer-events-none block rounded-[2px] border p-1 transition-colors duration-150 md:p-1.5 ${
										isFocused ? "is-focused" : ""
									}`}
									style:width={`${dims.w}px`}
									style:height={`${dims.h}px`}
									style:max-width="none"
									style:transform={`translateX(${(-k * segW).toFixed(3)}px)`}
								>
									<span
										class={`block h-full w-full overflow-hidden ${
											isAlphaOrVec
												? "bg-[var(--bg-surface)]"
												: ""
										}`}
									>
										{#if k === SLICE_CENTER_INDEX}
											<img
												use:syncNaturalDimensions={node.photo}
												src={thumbUrl}
												alt=""
												draggable="false"
												loading="eager"
												decoding="async"
												onload={(e) => {
													if (
														e.currentTarget instanceof
														HTMLImageElement
													) {
														handleTileImageLoad(
															node.photo,
															e.currentTarget,
														);
													}
												}}
												class={`pointer-events-none h-full w-full max-w-none transition-opacity duration-200 ${
													fmt === "svg" || isAlphaOrVec
														? "object-contain"
														: "object-cover"
												} ${loadedTiles[node.photo.id] ? "opacity-100" : "opacity-90"}`}
											/>
										{:else}
											<img
												src={thumbUrl}
												alt=""
												draggable="false"
												loading="eager"
												decoding="async"
												class={`pointer-events-none h-full w-full max-w-none transition-opacity duration-200 ${
													fmt === "svg" || isAlphaOrVec
														? "object-contain"
														: "object-cover"
												} ${loadedTiles[node.photo.id] ? "opacity-100" : "opacity-90"}`}
											/>
										{/if}
									</span>
								</span>
							</span>
						{/each}
					</button>
				{/each}
			</div>
		</div>

		<!-- 0ms Circular Hold Charge Ring -->
		{#if pressingId && chargeCoords && activePhotoId === null}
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
	{#if hoveredNode && activePhotoId === null && !isDragging}
		<div
			aria-live="polite"
			class="pointer-events-none absolute right-6 bottom-5 left-6 z-20 flex justify-center"
		>
			<p
				class="truncate bg-[var(--bg-canvas)]/85 px-3 py-1 font-mono text-[11px] tracking-wide text-[var(--ieee-ink)] backdrop-blur-xs"
			>
				<span class="hover-caption-code font-semibold">
					[{hoveredNode.photo.societyCode ?? "SB"}] · {hoveredNode
						.photo.year}
				</span>
				<span aria-hidden="true" class="mx-2 text-[var(--text-muted)]">
					—
				</span>
				<span>{hoveredNode.photo.title}</span>
				<span aria-hidden="true" class="mx-2 text-[var(--text-muted)]">
					·
				</span>
				<span class="uppercase text-[var(--text-muted)]">
					Hold to inspect
				</span>
			</p>
		</div>
	{/if}
</div>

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
		perspective: 1200px;
		perspective-origin: 50% 50%;
	}

	.sphere-rig {
		transform-style: preserve-3d;
		will-change: transform;
	}

	.curved-tile {
		transform-style: preserve-3d;
		-webkit-touch-callout: none;
		-webkit-user-select: none;
		user-select: none;
	}

	.globe-slice {
		backface-visibility: visible;
		-webkit-touch-callout: none;
		-webkit-user-select: none;
		user-select: none;
		will-change: opacity;
	}

	.curved-tile-card {
		box-sizing: border-box;
		background-color: var(--ieee-navy);
		border-color: color-mix(in srgb, var(--ieee-navy) 15%, transparent);
	}

	.curved-tile-card.is-focused,
	.curved-tile:focus-visible .curved-tile-card {
		border-color: var(--ieee-blue);
	}

	.curved-tile:focus-visible .curved-tile-card {
		box-shadow: inset 0 0 0 1px var(--ieee-blue);
	}

	.hover-caption-code {
		color: var(--ieee-blue);
	}

	:global(:root.dark) .curved-tile-card {
		background-color: var(--bg-surface);
		border-color: var(--border-hairline);
	}

	:global(:root.dark) .curved-tile-card.is-focused,
	:global(:root.dark) .curved-tile:focus-visible .curved-tile-card {
		border-color: var(--ieee-sky);
	}

	:global(:root.dark) .curved-tile:focus-visible .curved-tile-card {
		box-shadow: inset 0 0 0 1px var(--ieee-sky);
	}

	:global(:root.dark) .hover-caption-code {
		color: var(--ieee-sky);
	}

	.editorial-watermark {
		color: color-mix(in srgb, var(--ieee-ink) 6%, transparent);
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
		.charge-ring-progress {
			animation: none;
			stroke-dashoffset: 0;
		}
	}
</style>
