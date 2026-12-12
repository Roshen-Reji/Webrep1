<script lang="ts">
	import { onMount } from 'svelte';

	interface Ripple {
		x: number;
		y: number;
		radius: number;
		maxRadius: number;
		alpha: number;
	}

	let {
		spacing = 18,
		interactive = true,
		showWatermark = true,
		accentHex = '',
		className = ''
	}: {
		spacing?: number;
		interactive?: boolean;
		showWatermark?: boolean;
		accentHex?: string;
		className?: string;
	} = $props();

	let canvasEl: HTMLCanvasElement | undefined = $state();

	const GLYPHS: Record<string, string[]> = {
		C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
		E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
		K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
		'2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
		'0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
		'1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
		'5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110']
	};

	function hexToRgbString(hex: string): string | null {
		const normalized = hex.trim().replace(/^#/, '');
		if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return null;
		const r = parseInt(normalized.slice(0, 2), 16);
		const g = parseInt(normalized.slice(2, 4), 16);
		const b = parseInt(normalized.slice(4, 6), 16);
		return `${r}, ${g}, ${b}`;
	}

	function buildWatermarkSet(cols: number, rows: number): Set<string> {
		const active = new Set<string>();
		if (!showWatermark || cols < 28 || rows < 18) return active;

		const topWord = 'CEK';
		const bottomWord = '2015';
		const wordCols = (len: number) => len * 6 - 1;
		const startColTop = Math.max(2, cols - wordCols(topWord.length) - 3);
		const startRowTop = Math.max(2, Math.floor(rows * 0.2));
		const startColBot = Math.max(2, cols - wordCols(bottomWord.length) - 3);
		const startRowBot = startRowTop + 9;

		const stamp = (word: string, ox: number, oy: number) => {
			for (let i = 0; i < word.length; i++) {
				const matrix = GLYPHS[word[i]];
				if (!matrix) continue;
				for (let r = 0; r < matrix.length; r++) {
					const rowBits = matrix[r];
					for (let c = 0; c < rowBits.length; c++) {
						if (rowBits[c] === '1') {
							active.add(`${ox + i * 6 + c}:${oy + r}`);
						}
					}
				}
			}
		};

		stamp(topWord, startColTop, startRowTop);
		if (startRowBot + 7 < rows) {
			stamp(bottomWord, startColBot, startRowBot);
		}
		return active;
	}

	onMount(() => {
		if (!canvasEl) return;
		const context = canvasEl.getContext('2d');
		if (!context) return;

		const canvas: HTMLCanvasElement = canvasEl;
		const ctx: CanvasRenderingContext2D = context;
		const host = canvas.parentElement ?? canvas;
		const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

		let width = 0;
		let height = 0;
		let dpr = 1;
		let cols = 0;
		let rows = 0;
		let watermarkDots = new Set<string>();
		let isVisible = true;
		let rafId = 0;
		let lastPointerMove = 0;
		const pointer = { x: -9999, y: -9999, active: false };
		const ripples: Ripple[] = [];

		let baseRgb = '0, 98, 155';
		let accentRgb = '0, 116, 125';

		function readThemeColors() {
			const isDark = document.documentElement.classList.contains('dark');
			const custom = accentHex ? hexToRgbString(accentHex) : null;
			if (custom) {
				baseRgb = custom;
				accentRgb = isDark ? '56, 189, 248' : custom;
				return;
			}
			baseRgb = isDark ? '56, 163, 224' : '0, 98, 155';
			accentRgb = isDark ? '56, 189, 248' : '0, 116, 125';
		}

		function resize() {
			const rect = host.getBoundingClientRect();
			width = Math.max(1, Math.floor(rect.width));
			height = Math.max(1, Math.floor(rect.height));
			dpr = Math.min(window.devicePixelRatio || 1, 2);

			canvas.width = Math.floor(width * dpr);
			canvas.height = Math.floor(height * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

			cols = Math.ceil(width / spacing) + 1;
			rows = Math.ceil(height / spacing) + 1;
			watermarkDots = buildWatermarkSet(cols, rows);
		}

		function spawnRipple(x: number, y: number, maxRadius: number, alpha: number) {
			if (ripples.length >= 6) ripples.shift();
			ripples.push({ x, y, radius: 4, maxRadius, alpha });
		}

		function drawFrame(timeMs: number) {
			ctx.clearRect(0, 0, width, height);
			const t = timeMs * 0.0014;
			const offsetX = (width % spacing) * 0.5;
			const offsetY = (height % spacing) * 0.5;

			for (let r = 0; r < rows; r++) {
				const y = offsetY + r * spacing;
				for (let c = 0; c < cols; c++) {
					const x = offsetX + c * spacing;
					const wave = Math.sin(c * 0.24 + r * 0.19 - t) * 0.5 + 0.5;
					const isGlyph = watermarkDots.has(`${c}:${r}`);

					let radius = 1.15 + wave * 1.15;
					let alpha = 0.11 + wave * 0.17;
					let useAccent = false;

					if (isGlyph) {
						radius = Math.max(radius, 2.05);
						alpha = Math.max(alpha, 0.28);
					}

					if (pointer.active) {
						const dx = x - pointer.x;
						const dy = y - pointer.y;
						const distSq = dx * dx + dy * dy;
						if (distSq < 15625) {
							const factor = 1 - Math.sqrt(distSq) / 125;
							radius += factor * 1.4;
							alpha = Math.min(0.75, alpha + factor * 0.42);
							if (factor > 0.45) useAccent = true;
						}
					}

					for (let i = 0; i < ripples.length; i++) {
						const rip = ripples[i];
						const dist = Math.hypot(x - rip.x, y - rip.y);
						const ringDelta = Math.abs(dist - rip.radius);
						if (ringDelta < 34) {
							const strength = (1 - ringDelta / 34) * rip.alpha;
							radius += strength * 1.5;
							alpha = Math.min(0.85, alpha + strength * 0.52);
							useAccent = true;
						}
					}

					ctx.fillStyle = `rgba(${useAccent ? accentRgb : baseRgb}, ${alpha.toFixed(3)})`;
					ctx.beginPath();
					ctx.arc(x, y, radius, 0, Math.PI * 2);
					ctx.fill();
				}
			}
		}

		function step(now: number) {
			for (let i = ripples.length - 1; i >= 0; i--) {
				const rip = ripples[i];
				rip.radius += 3.8;
				rip.alpha *= 0.945;
				if (rip.radius > rip.maxRadius || rip.alpha < 0.03) {
					ripples.splice(i, 1);
				}
			}

			drawFrame(now);

			if (isVisible && !reducedMotionQuery.matches) {
				rafId = requestAnimationFrame(step);
			} else {
				rafId = 0;
			}
		}

		function startLoop() {
			if (reducedMotionQuery.matches) {
				if (rafId) {
					cancelAnimationFrame(rafId);
					rafId = 0;
				}
				drawFrame(0);
				return;
			}
			if (isVisible && !rafId) {
				rafId = requestAnimationFrame(step);
			}
		}

		function stopLoop() {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
		}

		function onPointerMove(e: PointerEvent) {
			if (!interactive || reducedMotionQuery.matches) return;
			const rect = host.getBoundingClientRect();
			const inside =
				e.clientX >= rect.left &&
				e.clientX <= rect.right &&
				e.clientY >= rect.top &&
				e.clientY <= rect.bottom;
			if (!inside) {
				pointer.active = false;
				return;
			}
			pointer.x = e.clientX - rect.left;
			pointer.y = e.clientY - rect.top;
			pointer.active = true;

			const now = performance.now();
			if (now - lastPointerMove > 140) {
				lastPointerMove = now;
				spawnRipple(pointer.x, pointer.y, 130, 0.35);
			}
		}

		function onPointerDown(e: PointerEvent) {
			if (!interactive || reducedMotionQuery.matches) return;
			const rect = host.getBoundingClientRect();
			if (
				e.clientX >= rect.left &&
				e.clientX <= rect.right &&
				e.clientY >= rect.top &&
				e.clientY <= rect.bottom
			) {
				pointer.x = e.clientX - rect.left;
				pointer.y = e.clientY - rect.top;
				pointer.active = true;
				spawnRipple(pointer.x, pointer.y, 210, 0.8);
			}
		}

		readThemeColors();
		resize();

		const resizeObserver = new ResizeObserver(() => {
			resize();
			if (reducedMotionQuery.matches) drawFrame(0);
		});
		resizeObserver.observe(host);

		const intersectionObserver = new IntersectionObserver(
			(entries) => {
				isVisible = entries.some((entry) => entry.isIntersecting);
				if (isVisible) {
					startLoop();
				} else {
					stopLoop();
				}
			},
			{ threshold: 0.01 }
		);
		intersectionObserver.observe(host);

		const themeObserver = new MutationObserver(() => {
			readThemeColors();
			if (reducedMotionQuery.matches || !isVisible) {
				drawFrame(0);
			}
		});
		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['class']
		});

		const onMotionChange = () => startLoop();
		reducedMotionQuery.addEventListener('change', onMotionChange);

		if (interactive) {
			window.addEventListener('pointermove', onPointerMove, { passive: true });
			window.addEventListener('pointerdown', onPointerDown, { passive: true });
		}

		startLoop();

		return () => {
			stopLoop();
			resizeObserver.disconnect();
			intersectionObserver.disconnect();
			themeObserver.disconnect();
			reducedMotionQuery.removeEventListener('change', onMotionChange);
			if (interactive) {
				window.removeEventListener('pointermove', onPointerMove);
				window.removeEventListener('pointerdown', onPointerDown);
			}
		};
	});
</script>

<canvas
	bind:this={canvasEl}
	aria-hidden="true"
	class={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
></canvas>
