<script lang="ts">
	import { onMount } from 'svelte';
	import {
		ArrowRight,
		Calendar,
		CalendarPlus,
		ChevronLeft,
		ChevronRight,
		ExternalLink,
		MapPin
	} from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import type { PublicEvent } from '$lib/server/public-data';

	interface StageSlot {
		slotVirtual: number;
		offset: number;
		event: PublicEvent;
	}

	let {
		events,
		virtualIndex,
		dragOffsetX = $bindable(0),
		isDragging = $bindable(false),
		reducedMotion = false,
		onCommitStep,
		onSelectOffset
	}: {
		events: PublicEvent[];
		virtualIndex: number;
		dragOffsetX?: number;
		isDragging?: boolean;
		reducedMotion?: boolean;
		onCommitStep: (delta: number) => void;
		onSelectOffset: (offset: number) => void;
	} = $props();

	let isMobile = $state(false);
	let hasDragged = false;
	let startX = 0;
	let startY = 0;
	let startTime = 0;
	let axisLock: 'none' | 'x' | 'y' = 'none';
	let activePointerId: number | null = null;

	onMount(() => {
		const mq = window.matchMedia('(max-width: 767px)');
		const sync = () => (isMobile = mq.matches);
		sync();
		mq.addEventListener('change', sync);
		return () => mq.removeEventListener('change', sync);
	});

	const offsets = $derived.by(() => {
		const n = events.length;
		if (n === 0) return [] as number[];
		if (n === 1) return [0];
		if (n === 2) return [0, 1];
		if (n === 3) return [-1, 0, 1];
		return [-2, -1, 0, 1, 2];
	});

	const slots: StageSlot[] = $derived.by(() => {
		const n = events.length;
		if (n === 0) return [];
		return offsets.map((offset) => {
			const slotVirtual = virtualIndex + offset;
			const wrappedIdx = ((slotVirtual % n) + n) % n;
			return {
				slotVirtual,
				offset,
				event: events[wrappedIdx]
			};
		});
	});

	function formatShortDate(iso: string): string {
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '';
		return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
	}

	function formatFullDate(iso: string): string {
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '';
		return d.toLocaleDateString('en-IN', {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		});
	}

	function handlePointerDown(e: PointerEvent) {
		if (events.length <= 1 || e.button !== 0) return;
		activePointerId = e.pointerId;
		startX = e.clientX;
		startY = e.clientY;
		startTime = performance.now();
		axisLock = 'none';
		hasDragged = false;
		dragOffsetX = 0;
	}

	function handlePointerMove(e: PointerEvent) {
		if (activePointerId !== e.pointerId || events.length <= 1) return;
		const dx = e.clientX - startX;
		const dy = e.clientY - startY;

		if (axisLock === 'none') {
			if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
			axisLock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
			if (axisLock === 'x') {
				isDragging = true;
				hasDragged = true;
			} else {
				activePointerId = null;
				return;
			}
		}

		if (axisLock === 'x') {
			dragOffsetX = dx;
		}
	}

	function finishPointerGesture(e: PointerEvent) {
		if (activePointerId !== e.pointerId) return;
		if (axisLock === 'x') {
			const dx = e.clientX - startX;
			const dt = performance.now() - startTime;
			const vx = dx / Math.max(dt, 1);
			if (Math.abs(dx) > 55 || Math.abs(vx) > 0.35) {
				onCommitStep(dx < 0 ? 1 : -1);
			}
		}
		activePointerId = null;
		axisLock = 'none';
		isDragging = false;
		dragOffsetX = 0;
		setTimeout(() => {
			hasDragged = false;
		}, 40);
	}

	function getSlotStyle(offset: number): {
		transform: string;
		filter: string;
		opacity: number;
		zIndex: number;
	} {
		const abs = Math.abs(offset);
		if (abs === 0) {
			return {
				transform: `translate3d(calc(-50% + ${dragOffsetX}px), 0, 0) scale(1)`,
				filter: 'blur(0px)',
				opacity: 1,
				zIndex: 20
			};
		}
		if (abs === 1) {
			const x = offset * (isMobile ? 195 : 255) + dragOffsetX * 0.72;
			return {
				transform: `translate3d(calc(-50% + ${x}px), 24px, 0) scale(0.86)`,
				filter: reducedMotion ? 'none' : 'blur(7px)',
				opacity: 0.46,
				zIndex: 10
			};
		}
		const x = offset * (isMobile ? 310 : 410) + dragOffsetX * 0.5;
		return {
			transform: `translate3d(calc(-50% + ${x}px), 44px, 0) scale(0.74)`,
			filter: reducedMotion ? 'none' : 'blur(12px)',
			opacity: 0,
			zIndex: 5
		};
	}
</script>

<div
	role="region"
	aria-roledescription="carousel"
	aria-label="Featured IEEE event stage"
	class="relative flex h-[540px] w-full touch-pan-y items-center justify-center overflow-x-clip select-none md:h-[600px]"
	ondragstart={(e) => e.preventDefault()}
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={finishPointerGesture}
	onpointercancel={finishPointerGesture}
	onclickcapture={(e) => {
		if (hasDragged) {
			e.preventDefault();
			e.stopPropagation();
		}
	}}
>
	{#if events.length > 1}
		<button
			type="button"
			onclick={() => onCommitStep(-1)}
			aria-label="Previous featured event"
			class="absolute left-4 z-30 hidden h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[var(--ieee-ink)] shadow-md transition-transform hover:scale-105 active:scale-95 md:flex lg:left-8 dark:border-slate-700 dark:bg-[#0D1B2E]/95"
		>
			<ChevronLeft class="h-5 w-5" aria-hidden="true" />
		</button>

		<button
			type="button"
			onclick={() => onCommitStep(1)}
			aria-label="Next featured event"
			class="absolute right-4 z-30 hidden h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[var(--ieee-ink)] shadow-md transition-transform hover:scale-105 active:scale-95 md:flex lg:right-8 dark:border-slate-700 dark:bg-[#0D1B2E]/95"
		>
			<ChevronRight class="h-5 w-5" aria-hidden="true" />
		</button>
	{/if}

	{#each slots as slot (slot.slotVirtual)}
		{@const isCenter = slot.offset === 0}
		{@const isFlank = Math.abs(slot.offset) === 1}
		{@const styleObj = getSlotStyle(slot.offset)}
		{@const ev = slot.event}
		{@const isUpcoming = new Date(ev.startDate).getTime() >= Date.now()}
		{@const hasExternalRegister = Boolean(ev.registrationUrl && isUpcoming)}

		<article
			aria-hidden={Math.abs(slot.offset) === 2 ? 'true' : undefined}
			style:z-index={styleObj.zIndex}
			style:opacity={styleObj.opacity}
			style:filter={styleObj.filter}
			style:transform={styleObj.transform}
			style:transition={isDragging || reducedMotion
				? 'none'
				: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease, filter 420ms ease'}
			class={`will-change-[transform,opacity] absolute top-1/2 -translate-y-1/2 left-1/2 h-[500px] w-[min(84vw,350px)] md:h-[550px] md:w-[396px] ${
				isCenter ? '' : isFlank ? '' : 'pointer-events-none'
			}`}
		>
			{#if isFlank}
				<button
					type="button"
					tabindex={-1}
					aria-label={`Focus ${ev.title}`}
					onclick={() => onSelectOffset(slot.offset)}
					class="absolute inset-0 z-30 cursor-pointer rounded-[38px] bg-transparent"
				></button>
			{/if}
			<!-- Outer Metallic Hardware Bezel -->
			<div
				class="h-full rounded-[38px] border border-slate-300/80 bg-gradient-to-b from-slate-100 via-white to-slate-200/80 p-[9px] shadow-[0_28px_64px_-20px_rgba(11,31,58,0.16),0_4px_16px_-4px_rgba(11,31,58,0.06)] dark:border-slate-700 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800"
			>
				<!-- Inner Viewport -->
				<div
					class={`flex h-full flex-col overflow-hidden rounded-[30px] border border-slate-200/70 bg-white dark:border-slate-800 dark:bg-[#0D1B2E] ${
						isCenter ? '' : 'pointer-events-none'
					}`}
				>
					<!-- 3. Top Functional Status Capsule -->
					<div
						class="mx-auto mt-3 flex items-center gap-2 rounded-full bg-[#0B1F3A] px-3.5 py-1 font-mono text-[11px] tracking-wider text-white dark:bg-slate-800"
					>
						<span aria-hidden="true" class="h-1.5 w-1.5 animate-pulse rounded-full bg-[#38A3E0]"></span>
						<span>{ev.societyCode} · {formatShortDate(ev.startDate)}</span>
					</div>

					<!-- 4. Poster Media -->
					<div class="px-4 pt-3">
						<a
							href={`/events/${ev.slug}`}
							tabindex={isCenter ? 0 : -1}
							class="block overflow-hidden rounded-[18px] border border-slate-100 dark:border-slate-800"
						>
							<BlurImage
								src={ev.coverImageUrl}
								blurhash={ev.coverBlurhash}
								alt={ev.title}
								aspectRatio="16 / 10"
								priority={isCenter}
								transitionName={isCenter ? `event-poster-${ev.slug}` : ''}
								fallbackLabel={ev.societyCode}
							/>
						</a>
					</div>

					<!-- 5. Event Body -->
					<div class="flex flex-1 flex-col px-4 pt-3.5 pb-2">
						<div class="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase">
							<span
								class="rounded-full border border-slate-200 px-2.5 py-0.5 font-semibold dark:border-slate-700"
								style:color={ev.societyColor}
							>
								[{ev.societyCode}]
							</span>
							<span
								class={`rounded-full px-2.5 py-0.5 font-semibold ${
									isUpcoming
										? 'bg-[#EBF5FB] text-[#00629B] dark:bg-[#38A3E0]/20 dark:text-[#38A3E0]'
										: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
								}`}
							>
								{isUpcoming ? 'Upcoming' : 'Completed'}
							</span>
							<span class="rounded-full border border-slate-200 px-2 py-0.5 text-[var(--text-muted)] dark:border-slate-700">
								{ev.feeInr === 0 ? 'Free' : `₹${ev.feeInr}`}
							</span>
						</div>

						<h2 class="mt-2.5 line-clamp-2 font-[var(--font-display)] text-[1.2rem] leading-snug font-semibold tracking-tight text-[var(--ieee-ink)]">
							<a href={`/events/${ev.slug}`} tabindex={isCenter ? 0 : -1} class="hover:text-[#00629B] dark:hover:text-[#38A3E0]">
								{ev.title}
							</a>
						</h2>

						<div class="mt-2.5 space-y-1 text-xs text-[var(--text-muted)]">
							<div class="flex items-center gap-1.5 font-mono text-[11px]">
								<Calendar class="h-3.5 w-3.5 shrink-0 text-[#00629B] dark:text-[#38A3E0]" aria-hidden="true" />
								<span class="truncate">
									{formatFullDate(ev.startDate)}{ev.timeLabel ? ` · ${ev.timeLabel}` : ''}
								</span>
							</div>
							<div class="flex items-center gap-1.5 font-mono text-[11px]">
								<MapPin class="h-3.5 w-3.5 shrink-0 text-[#00629B] dark:text-[#38A3E0]" aria-hidden="true" />
								<span class="truncate">{ev.venue}</span>
							</div>
						</div>

						<p class="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)] sm:text-[13px]">
							{ev.summary}
						</p>
					</div>

					<!-- 6. Pinned Bottom Action Bar -->
					<div
						class="mt-auto flex items-center gap-2 border-t border-slate-100 px-4 pt-3 pb-4 dark:border-slate-800"
					>
						{#if hasExternalRegister}
							<a
								href={ev.registrationUrl!}
								target="_blank"
								rel="noopener noreferrer"
								tabindex={isCenter ? 0 : -1}
								class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#00629B] py-2.5 text-sm font-medium text-white transition hover:bg-[#004B7A] active:scale-[0.97]"
							>
								<span>Register Now</span>
								<ExternalLink class="h-3.5 w-3.5" aria-hidden="true" />
							</a>
							<a
								href={`/events/${ev.slug}`}
								tabindex={isCenter ? 0 : -1}
								class="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-[var(--ieee-ink)] transition hover:border-[#00629B] dark:border-slate-700"
							>
								<span>Details</span>
								<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
							</a>
						{:else}
							<a
								href={`/events/${ev.slug}`}
								tabindex={isCenter ? 0 : -1}
								class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#00629B] py-2.5 text-sm font-medium text-white transition hover:bg-[#004B7A] active:scale-[0.97]"
							>
								<span>View Details</span>
								<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
							</a>
						{/if}

						<a
							href={`/events/${ev.slug}/calendar.ics`}
							download={`${ev.slug}.ics`}
							tabindex={isCenter ? 0 : -1}
							aria-label={`Download calendar invite (.ics) for ${ev.title}`}
							title="Add to Calendar (.ics)"
							class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 text-[var(--ieee-ink)] transition hover:border-[#00629B] hover:text-[#00629B] dark:border-slate-700 dark:hover:text-[#38A3E0]"
						>
							<CalendarPlus class="h-4 w-4" aria-hidden="true" />
						</a>
					</div>
				</div>
			</div>
		</article>
	{/each}
</div>
