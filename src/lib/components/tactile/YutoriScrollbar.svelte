<script lang="ts">
	import { onMount } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { page } from '$app/state';

	interface SectionTick {
		id: string;
		label: string;
		el: HTMLElement;
		fraction: number;
	}

	let ticks = $state<SectionTick[]>([]);
	let activeIndex = $state(0);
	let scrollProgress = $state(0);
	let viewportRatio = $state(0.25);
	let canScroll = $state(false);
	let isHoveringRail = $state(false);
	let isDragging = $state(false);
	let mobileMenuOpen = $state(false);
	let isScrollingRecently = $state(false);
	let railEl: HTMLElement | undefined = $state();

	const thumbProgressSpring = new Spring(0, { stiffness: 0.32, damping: 0.8 });

	const currentPath = $derived(page.url.pathname);
	const activeTick = $derived(ticks[activeIndex] ?? ticks[0] ?? null);

	let scrollIdleTimer: ReturnType<typeof setTimeout> | undefined;
	let reducedMotion = false;

	function measureSections() {
		if (typeof document === 'undefined') return;
		const mainEl = document.getElementById('main-content');
		const docEl = document.documentElement;
		const maxScroll = Math.max(0, docEl.scrollHeight - window.innerHeight);

		canScroll = maxScroll > 48;
		viewportRatio =
			docEl.scrollHeight > 0 ? Math.min(1, Math.max(0.08, window.innerHeight / docEl.scrollHeight)) : 1;

		if (!mainEl) {
			ticks = [];
			return;
		}

		const nodes = [...mainEl.querySelectorAll<HTMLElement>('[data-section-label]')];
		ticks = nodes.map((el, idx) => {
			const label = el.dataset.sectionLabel?.trim() || `Section ${idx + 1}`;
			const rect = el.getBoundingClientRect();
			const top = rect.top + window.scrollY;
			const fraction = maxScroll > 0 ? Math.min(1, Math.max(0, (top - 72) / maxScroll)) : 0;
			return {
				id: el.id || `sec-${idx}`,
				label,
				el,
				fraction
			};
		});

		updateScrollState();
	}

	function updateScrollState() {
		const docEl = document.documentElement;
		const maxScroll = Math.max(0, docEl.scrollHeight - window.innerHeight);
		const prog = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
		scrollProgress = prog;
		thumbProgressSpring.set(prog, reducedMotion || isDragging ? { instant: true } : undefined);

		if (ticks.length > 0) {
			const markerY = window.scrollY + window.innerHeight * 0.28;
			let currentIdx = 0;
			for (let i = 0; i < ticks.length; i++) {
				const top = ticks[i].el.getBoundingClientRect().top + window.scrollY;
				if (top <= markerY) {
					currentIdx = i;
				}
			}
			activeIndex = currentIdx;
		}
	}

	function jumpToFraction(fraction: number, instant = false) {
		const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
		const targetTop = Math.round(Math.min(1, Math.max(0, fraction)) * maxScroll);
		window.scrollTo({
			top: targetTop,
			behavior: instant || reducedMotion ? 'instant' : 'smooth'
		});
	}

	function jumpToSection(tick: SectionTick) {
		mobileMenuOpen = false;
		const rect = tick.el.getBoundingClientRect();
		const targetTop = Math.max(0, rect.top + window.scrollY - 72);
		window.scrollTo({
			top: targetTop,
			behavior: reducedMotion ? 'instant' : 'smooth'
		});
	}

	function scrubFromPointer(clientY: number) {
		if (!railEl) return;
		const rect = railEl.getBoundingClientRect();
		if (rect.height <= 0) return;
		const frac = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
		jumpToFraction(frac, true);
	}

	function handleRailPointerDown(e: PointerEvent) {
		if (!railEl) return;
		isDragging = true;
		railEl.setPointerCapture(e.pointerId);
		scrubFromPointer(e.clientY);
	}

	function handleRailPointerMove(e: PointerEvent) {
		if (!isDragging) return;
		scrubFromPointer(e.clientY);
	}

	function handleRailPointerUp(e: PointerEvent) {
		if (!isDragging) return;
		isDragging = false;
		if (railEl?.hasPointerCapture(e.pointerId)) {
			railEl.releasePointerCapture(e.pointerId);
		}
	}

	onMount(() => {
		document.documentElement.classList.add('has-yutori-scrollbar');
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		reducedMotion = mq.matches;
		const onMotionChange = () => {
			reducedMotion = mq.matches;
		};
		mq.addEventListener('change', onMotionChange);

		let rafPending = false;
		const onScroll = () => {
			isScrollingRecently = true;
			if (scrollIdleTimer) clearTimeout(scrollIdleTimer);
			scrollIdleTimer = setTimeout(() => {
				isScrollingRecently = false;
			}, 1800);

			if (!rafPending) {
				rafPending = true;
				requestAnimationFrame(() => {
					rafPending = false;
					updateScrollState();
				});
			}
		};

		const resizeObserver = new ResizeObserver(() => {
			measureSections();
		});
		resizeObserver.observe(document.documentElement);

		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', measureSections, { passive: true });

		measureSections();

		return () => {
			document.documentElement.classList.remove('has-yutori-scrollbar');
			mq.removeEventListener('change', onMotionChange);
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', measureSections);
			resizeObserver.disconnect();
			if (scrollIdleTimer) clearTimeout(scrollIdleTimer);
		};
	});

	$effect(() => {
		currentPath;
		mobileMenuOpen = false;
		if (typeof window !== 'undefined') {
			requestAnimationFrame(() => {
				measureSections();
			});
		}
	});
</script>

{#if canScroll}
	<!-- Desktop 1:1 Yutori Vertical Scrubber Rail -->
	<aside
		aria-label="Page section scrubber"
		class="fixed top-24 right-2.5 bottom-8 z-30 hidden w-9 flex-col items-end md:flex"
		onmouseenter={() => (isHoveringRail = true)}
		onmouseleave={() => (isHoveringRail = false)}
	>
		<div
			bind:this={railEl}
			role="slider"
			tabindex="0"
			aria-label="Scroll progress"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(scrollProgress * 100)}
			onpointerdown={handleRailPointerDown}
			onpointermove={handleRailPointerMove}
			onpointerup={handleRailPointerUp}
			onpointercancel={handleRailPointerUp}
			onkeydown={(e) => {
				if (e.key === 'ArrowDown' || e.key === 'PageDown') {
					e.preventDefault();
					jumpToFraction(scrollProgress + 0.12);
				} else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
					e.preventDefault();
					jumpToFraction(scrollProgress - 0.12);
				} else if (e.key === 'Home') {
					e.preventDefault();
					jumpToFraction(0);
				} else if (e.key === 'End') {
					e.preventDefault();
					jumpToFraction(1);
				}
			}}
			class="relative h-full w-full cursor-pointer select-none touch-none"
		>
			<!-- Central Hairline Track -->
			<div
				aria-hidden="true"
				class="absolute top-0 right-2 bottom-0 w-px bg-[var(--border-hairline)] transition-colors"
			></div>

			<!-- Proportional Active Thumb -->
			<div
				aria-hidden="true"
				class="absolute right-[5px] w-[5px] rounded-full bg-[var(--ieee-blue)] shadow-sm transition-colors hover:bg-[var(--ieee-sky)]"
				style:height={`${Math.max(10, Math.round(viewportRatio * 100))}%`}
				style:top={`${thumbProgressSpring.current * (100 - Math.max(10, Math.round(viewportRatio * 100)))}%`}
			></div>

			<!-- Section Ticks + Hover Monospace Labels -->
			{#each ticks as tick, idx (tick.id + idx)}
				{@const isCurrent = idx === activeIndex}
				<button
					type="button"
					aria-label={`Jump to ${tick.label}`}
					onclick={(e) => {
						e.stopPropagation();
						jumpToSection(tick);
					}}
					class="group/tick absolute right-0 flex -translate-y-1/2 items-center"
					style:top={`${Math.min(97, Math.max(3, tick.fraction * 100))}%`}
				>
					<span
						class={`mr-4 whitespace-nowrap border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider shadow-xs transition-all duration-150 ${
							isHoveringRail || isDragging
								? 'translate-x-0 opacity-100'
								: 'pointer-events-none translate-x-1 opacity-0'
						} ${
							isCurrent
								? 'border-[var(--ieee-blue)] bg-[var(--ieee-blue)] font-semibold text-white'
								: 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] group-hover/tick:border-[var(--ieee-blue)] group-hover/tick:text-[var(--ieee-navy)]'
						}`}
					>
						{tick.label}
					</span>
					<span
						aria-hidden="true"
						class={`mr-[5px] h-1.5 w-1.5 rounded-full transition-transform ${
							isCurrent
								? 'scale-125 bg-[var(--ieee-sky)] ring-2 ring-[var(--bg-canvas)]'
								: 'bg-[var(--text-muted)]/45 group-hover/tick:scale-125 group-hover/tick:bg-[var(--ieee-blue)]'
						}`}
					></span>
				</button>
			{/each}
		</div>
	</aside>

	<!-- Mobile Razor-Thin 3px Edge Progress Rail (Zero Touch Obstruction) -->
	<div
		aria-hidden="true"
		class="pointer-events-none fixed top-16 right-0 bottom-0 z-30 w-[3px] bg-[var(--border-hairline)]/40 md:hidden"
	>
		<div
			class="w-full origin-top bg-[var(--ieee-blue)]"
			style:height="100%"
			style:transform={`scaleY(${scrollProgress})`}
		></div>
	</div>

	<!-- Mobile Tap-to-Jump Section Pill -->
	{#if activeTick && ticks.length > 1}
		<div class="fixed right-2.5 bottom-4 z-30 md:hidden">
			{#if mobileMenuOpen}
				<div
					class="mb-2 flex flex-col gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 p-1.5 shadow-lg backdrop-blur-md"
				>
					{#each ticks as tick, idx (tick.id + idx)}
						<button
							type="button"
							onclick={() => jumpToSection(tick)}
							class={`px-3 py-1.5 text-left font-mono text-[11px] uppercase tracking-wider ${
								idx === activeIndex
									? 'bg-[var(--ieee-blue)] font-semibold text-white'
									: 'text-[var(--ieee-navy)] hover:bg-[var(--bg-canvas)]'
							}`}
						>
							{tick.label}
						</button>
					{/each}
				</div>
			{/if}

			<button
				type="button"
				onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
				aria-expanded={mobileMenuOpen}
				aria-label="Toggle quick section jump menu"
				class={`inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ieee-navy)] shadow-sm backdrop-blur-md transition-opacity ${
					isScrollingRecently || mobileMenuOpen ? 'opacity-100' : 'opacity-75'
				}`}
			>
				<span class="h-1.5 w-1.5 rounded-full bg-[var(--ieee-cyan)]"></span>
				<span>{activeTick.label}</span>
			</button>
		</div>
	{/if}
{/if}
