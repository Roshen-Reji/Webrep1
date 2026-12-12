<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowRight, Calendar, Pause, Play } from 'lucide-svelte';
	import type { PublicEvent } from '$lib/server/public-data';
	import WabiEventRibbon from './WabiEventRibbon.svelte';
	import WabiEventStage from './WabiEventStage.svelte';

	const AUTO_MS = 6000;

	let {
		events = [],
		showcaseMode = 'upcoming',
		joinIeeeUrl = 'https://www.ieee.org/membership/join/index.html'
	}: {
		events: PublicEvent[];
		showcaseMode?: 'upcoming' | 'recent';
		joinIeeeUrl?: string;
	} = $props();

	let virtualIndex = $state(0);
	let dragOffsetX = $state(0);
	let isDragging = $state(false);
	let progress = $state(0);

	let hoverPaused = $state(false);
	let focusPaused = $state(false);
	let docHidden = $state(false);
	let inViewport = $state(true);
	let manualPaused = $state(false);
	let reducedMotion = $state(false);
	let rootEl: HTMLElement | undefined = $state();

	const n = $derived(events.length);
	const activeIndex = $derived(n > 0 ? ((virtualIndex % n) + n) % n : 0);
	const canAutoAdvance = $derived(n >= 2);
	const isPaused = $derived(
		!canAutoAdvance ||
			hoverPaused ||
			isDragging ||
			focusPaused ||
			docHidden ||
			!inViewport ||
			manualPaused ||
			reducedMotion
	);

	function commitStep(delta: number) {
		if (n === 0) return;
		virtualIndex += delta;
		progress = 0;
	}

	function selectOffset(offset: number) {
		if (n === 0 || offset === 0) return;
		virtualIndex += offset;
		progress = 0;
	}

	function handleKeyDown(e: KeyboardEvent) {
		if (n <= 1) return;
		if (e.key === 'ArrowLeft') {
			e.preventDefault();
			commitStep(-1);
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			commitStep(1);
		}
	}

	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		const syncMotion = () => (reducedMotion = mq.matches);
		syncMotion();
		mq.addEventListener('change', syncMotion);

		const syncVis = () => (docHidden = document.visibilityState !== 'visible');
		syncVis();
		document.addEventListener('visibilitychange', syncVis);

		let observer: IntersectionObserver | undefined;
		if (rootEl && typeof IntersectionObserver !== 'undefined') {
			observer = new IntersectionObserver(
				(entries) => {
					inViewport = entries.some((entry) => entry.isIntersecting);
				},
				{ threshold: 0.1 }
			);
			observer.observe(rootEl);
		}

		let rafId = 0;
		let lastTime = performance.now();

		const tick = (now: number) => {
			const dt = Math.min(120, Math.max(0, now - lastTime));
			lastTime = now;

			if (!isPaused && n >= 2) {
				progress += dt / AUTO_MS;
				if (progress >= 1) {
					virtualIndex += 1;
					progress = 0;
				}
			}

			rafId = requestAnimationFrame(tick);
		};

		rafId = requestAnimationFrame(tick);

		const host = rootEl;
		const onKey = (e: KeyboardEvent) => handleKeyDown(e);
		const onEnter = () => (hoverPaused = true);
		const onLeave = () => (hoverPaused = false);
		const onFocusIn = () => (focusPaused = true);
		const onFocusOut = () => (focusPaused = false);
		host?.addEventListener('keydown', onKey);
		host?.addEventListener('pointerenter', onEnter);
		host?.addEventListener('pointerleave', onLeave);
		host?.addEventListener('focusin', onFocusIn);
		host?.addEventListener('focusout', onFocusOut);

		return () => {
			cancelAnimationFrame(rafId);
			mq.removeEventListener('change', syncMotion);
			document.removeEventListener('visibilitychange', syncVis);
			host?.removeEventListener('keydown', onKey);
			host?.removeEventListener('pointerenter', onEnter);
			host?.removeEventListener('pointerleave', onLeave);
			host?.removeEventListener('focusin', onFocusIn);
			host?.removeEventListener('focusout', onFocusOut);
			observer?.disconnect();
		};
	});
</script>

<section
	bind:this={rootEl}
	data-section-label="Events Showcase"
	aria-label="IEEE Events Showcase"
	class="relative bg-[#FAFBFD] pt-10 pb-14 outline-none md:pt-14 md:pb-18 dark:bg-[#07111F]"
>
	<!-- Editorial Header -->
	<div class="mx-auto max-w-4xl px-4 text-center sm:px-6">
		<p class="font-mono text-xs uppercase tracking-widest text-[#00629B] dark:text-[#38A3E0]">
			[{showcaseMode === 'upcoming' ? 'UPCOMING SCHEDULE' : 'RECENT HIGHLIGHTS'}] · CE KIDANGOOR
		</p>
		<h1
			class="mt-3 font-[var(--font-display)] text-[var(--ieee-ink)]"
			style="font-size: clamp(2.25rem, 5.5vw, 4rem); font-weight: 600; letter-spacing: -0.035em; line-height: 1.06;"
		>
			Every IEEE event, organized.
		</h1>
		<p class="mx-auto mt-3.5 max-w-[440px] text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
			Workshops, hackathons, and technical talks from every IEEE SB CE KGR society—browse the stage
			or export schedules directly to your calendar.
		</p>
	</div>

	{#if n === 0}
		<!-- Graceful Callout When DB Has Zero Approved Events -->
		<div class="mx-auto mt-10 max-w-2xl px-4 sm:px-6">
			<div class="border border-[var(--border-hairline)] bg-white p-8 text-center shadow-sm dark:bg-[#0D1B2E]">
				<Calendar class="mx-auto h-7 w-7 text-[#00629B] dark:text-[#38A3E0]" aria-hidden="true" />
				<h2 class="mt-4 font-[var(--font-display)] text-2xl font-semibold text-[var(--ieee-ink)]">
					Next event announcing soon
				</h2>
				<p class="mx-auto mt-2 max-w-md text-sm text-[var(--text-muted)]">
					Upcoming workshops and society summits publish here as soon as approved by Faculty
					Advisors. Join IEEE at CE Kidangoor to get priority workshop notifications.
				</p>
				<div class="mt-6 flex flex-wrap justify-center gap-3">
					<a
						href="/join"
						class="inline-flex items-center gap-2 rounded-full bg-[#00629B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#004B7A]"
					>
						<span>Join IEEE</span>
						<ArrowRight class="h-4 w-4" aria-hidden="true" />
					</a>
					<a
						href={joinIeeeUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center rounded-full border border-slate-200 px-5 py-2.5 text-sm font-medium text-[var(--ieee-ink)] dark:border-slate-700"
					>
						IEEE.org Portal
					</a>
				</div>
			</div>
		</div>
	{:else}
		<div class="mt-8 space-y-4">
			<!-- Center-Locked Top Pill Ribbon -->
			<WabiEventRibbon
				{events}
				{virtualIndex}
				{dragOffsetX}
				{isDragging}
				{progress}
				{reducedMotion}
				onSelectOffset={selectOffset}
			/>

			<!-- Depth-of-Field Hardware-Framed Stage -->
			<WabiEventStage
				{events}
				{virtualIndex}
				bind:dragOffsetX
				bind:isDragging
				{reducedMotion}
				onCommitStep={commitStep}
				onSelectOffset={selectOffset}
			/>

			<!-- Minimal Monospace Counter & Auto-Advance Toggle -->
			<div class="mx-auto flex max-w-xs items-center justify-center gap-3 pt-1 font-mono text-xs text-[var(--text-muted)]">
				<span>
					{String(activeIndex + 1).padStart(2, '0')} / {String(n).padStart(2, '0')} · {showcaseMode.toUpperCase()}
				</span>
				{#if canAutoAdvance}
					<button
						type="button"
						onclick={() => (manualPaused = !manualPaused)}
						aria-label={manualPaused ? 'Resume automatic slideshow' : 'Pause automatic slideshow'}
						class="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-[var(--ieee-ink)] transition hover:border-[#00629B] dark:border-slate-700 dark:bg-[#0D1B2E]"
					>
						{#if manualPaused}
							<Play class="h-3 w-3" aria-hidden="true" />
						{:else}
							<Pause class="h-3 w-3" aria-hidden="true" />
						{/if}
					</button>
				{/if}
			</div>
		</div>
	{/if}
</section>
