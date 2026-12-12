<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowRight, Calendar, ChevronLeft, ChevronRight, MapPin } from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import type { PublicEvent } from '$lib/server/public-data';

	interface DeckCard {
		id: string;
		slug: string;
		title: string;
		shortPill: string;
		summary: string;
		societyCode: string;
		societyColor: string;
		mode: 'online' | 'offline' | 'hybrid';
		feeInr: number;
		startDate: string;
		venue: string;
		coverImageUrl: string | null;
		coverBlurhash: string | null;
		href: string;
		isUpcoming: boolean;
	}

	let {
		events,
		showingPastHighlight = false
	}: {
		events: PublicEvent[];
		showingPastHighlight?: boolean;
	} = $props();

	const FALLBACK_CARDS: DeckCard[] = [
		{
			id: 'legacy-synergio',
			slug: 'synergio-flagship-summit',
			title: 'Synergio — All-Kerala Technical Summit',
			shortPill: 'Synergio',
			summary:
				'Flagship multi-track technical & leadership summit uniting student engineers across Kerala Section.',
			societyCode: 'SB',
			societyColor: '#00629B',
			mode: 'offline',
			feeInr: 0,
			startDate: '2024-10-18T09:30:00.000Z',
			venue: 'CE Kidangoor Campus',
			coverImageUrl: null,
			coverBlurhash: null,
			href: '/events',
			isUpcoming: false
		},
		{
			id: 'legacy-excelsior',
			slug: 'excelsior-technical-fest',
			title: 'Excelsior — Inter-College Tech Series',
			shortPill: 'Excelsior',
			summary:
				'Circuitron hardware debugging, BuildX product prototyping sprints, and hands-on engineering labs.',
			societyCode: 'SB',
			societyColor: '#00629B',
			mode: 'offline',
			feeInr: 0,
			startDate: '2024-03-14T09:30:00.000Z',
			venue: 'CE Kidangoor Auditorium',
			coverImageUrl: null,
			coverBlurhash: null,
			href: '/events',
			isUpcoming: false
		},
		{
			id: 'legacy-figma101',
			slug: 'figma101-ui-ux-workshop',
			title: 'Figma101 — Interface Design Bootcamp',
			shortPill: 'Figma101',
			summary:
				'Hands-on component architecture, auto-layout workflows, and collaborative design sprints by CS SBC CEK.',
			societyCode: 'CS',
			societyColor: '#B45309',
			mode: 'online',
			feeInr: 0,
			startDate: '2024-08-24T19:00:00.000Z',
			venue: 'Google Meet (Online)',
			coverImageUrl: null,
			coverBlurhash: null,
			href: '/events',
			isUpcoming: false
		}
	];

	const deckCards: DeckCard[] = $derived.by(() => {
		if (events.length === 0) return FALLBACK_CARDS;
		return events.slice(0, 6).map((ev) => ({
			id: ev.id,
			slug: ev.slug,
			title: ev.title,
			shortPill: ev.title.split(/[—:-]/)[0].trim().slice(0, 20),
			summary: ev.summary,
			societyCode: ev.societyCode,
			societyColor: ev.societyColor,
			mode: ev.mode,
			feeInr: ev.feeInr,
			startDate: ev.startDate,
			venue: ev.venue,
			coverImageUrl: ev.coverImageUrl,
			coverBlurhash: ev.coverBlurhash,
			href: `/events/${ev.slug}`,
			isUpcoming: new Date(ev.startDate).getTime() >= Date.now()
		}));
	});

	let activeIndex = $state(0);
	let trackEl: HTMLElement | undefined = $state();
	let cardRefs: Array<HTMLElement | undefined> = [];
	let suppressScrollSync = false;
	let suppressTimer: ReturnType<typeof setTimeout> | undefined;

	function selectCard(idx: number) {
		const bounded = Math.min(Math.max(0, idx), Math.max(0, deckCards.length - 1));
		activeIndex = bounded;
		const card = cardRefs[bounded];
		if (!trackEl || !card) return;

		suppressScrollSync = true;
		if (suppressTimer) clearTimeout(suppressTimer);
		suppressTimer = setTimeout(() => {
			suppressScrollSync = false;
		}, 480);

		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const targetLeft = card.offsetLeft - (trackEl.clientWidth - card.clientWidth) / 2;
		trackEl.scrollTo({
			left: Math.max(0, targetLeft),
			behavior: reduced ? 'instant' : 'smooth'
		});
	}

	function syncActiveFromScroll() {
		if (!trackEl || suppressScrollSync || deckCards.length === 0) return;
		const center = trackEl.scrollLeft + trackEl.clientWidth / 2;
		let bestIdx = 0;
		let bestDist = Infinity;

		for (let i = 0; i < deckCards.length; i++) {
			const el = cardRefs[i];
			if (!el) continue;
			const elCenter = el.offsetLeft + el.clientWidth / 2;
			const dist = Math.abs(elCenter - center);
			if (dist < bestDist) {
				bestDist = dist;
				bestIdx = i;
			}
		}

		if (bestIdx !== activeIndex) {
			activeIndex = bestIdx;
		}
	}

	function formatDate(dateStr: string): string {
		const d = new Date(dateStr);
		if (Number.isNaN(d.getTime())) return '';
		return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
	}

	onMount(() => {
		const el = trackEl;
		if (!el) return;
		let rafPending = false;
		const onScroll = () => {
			if (!rafPending) {
				rafPending = true;
				requestAnimationFrame(() => {
					rafPending = false;
					syncActiveFromScroll();
				});
			}
		};
		el.addEventListener('scroll', onScroll, { passive: true });
		return () => {
			el.removeEventListener('scroll', onScroll);
			if (suppressTimer) clearTimeout(suppressTimer);
		};
	});
</script>

<div class="space-y-6">
	<!-- Top Interactive Pill Bar & Step Controls -->
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div
			role="tablist"
			aria-label="Upcoming events deck selector"
			class="flex flex-wrap items-center gap-2"
		>
			{#each deckCards as card, idx (card.id)}
				{@const active = idx === activeIndex}
				<button
					type="button"
					role="tab"
					aria-selected={active}
					onclick={() => selectCard(idx)}
					class={`inline-flex items-center gap-2 border px-3.5 py-2 font-mono text-xs transition-all duration-200 active:scale-95 ${
						active
							? 'border-[var(--ieee-blue)] bg-[var(--ieee-blue)] font-semibold text-white shadow-xs'
							: 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ieee-ink)] hover:border-[var(--ieee-blue)]'
					}`}
				>
					<span class={active ? 'text-sky-100' : 'text-[var(--text-muted)]'}>
						0{idx + 1}
					</span>
					<span class="max-w-[140px] truncate">{card.shortPill}</span>
				</button>
			{/each}
		</div>

		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={() => selectCard(activeIndex - 1)}
				disabled={activeIndex === 0}
				aria-label="Previous event card"
				class="inline-flex h-9 w-9 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ieee-ink)] transition-colors hover:border-[var(--ieee-blue)] disabled:opacity-40"
			>
				<ChevronLeft class="h-4 w-4" aria-hidden="true" />
			</button>
			<button
				type="button"
				onclick={() => selectCard(activeIndex + 1)}
				disabled={activeIndex >= deckCards.length - 1}
				aria-label="Next event card"
				class="inline-flex h-9 w-9 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ieee-ink)] transition-colors hover:border-[var(--ieee-blue)] disabled:opacity-40"
			>
				<ChevronRight class="h-4 w-4" aria-hidden="true" />
			</button>
		</div>
	</div>

	<!-- Synchronized Horizontal Snap-Scroll Deck -->
	<div
		bind:this={trackEl}
		class="-mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pt-1 pb-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
	>
		{#each deckCards as card, idx (card.id)}
			{@const isCentered = idx === activeIndex}
			<article
				bind:this={cardRefs[idx]}
				class={`flex w-[84vw] max-w-[410px] shrink-0 snap-center flex-col justify-between border bg-[var(--bg-canvas)] transition-all duration-300 ease-out sm:w-[390px] ${
					isCentered
						? 'scale-100 border-[var(--ieee-blue)] opacity-100 shadow-lg'
						: 'scale-[0.94] border-[var(--border-hairline)] opacity-75'
				}`}
			>
				<div>
					<a href={card.href} class="block border-b border-[var(--border-hairline)]">
						<BlurImage
							src={card.coverImageUrl}
							blurhash={card.coverBlurhash}
							alt={card.title}
							aspectRatio="16 / 9"
							transitionName={events.length > 0 ? `event-poster-${card.slug}` : ''}
							fallbackLabel={card.societyCode}
						/>
					</a>

					<div class="p-5">
						<div class="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase">
							<div class="flex flex-wrap items-center gap-1.5">
								<span
									class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-semibold"
									style:color={card.societyColor}
								>
									[{card.societyCode}]
								</span>
								<span class="border border-[var(--border-hairline)] px-2 py-0.5 text-[var(--text-muted)]">
									{card.mode}
								</span>
								<span
									class={`px-2 py-0.5 font-semibold ${
										card.feeInr === 0
											? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
											: 'bg-[var(--ieee-blue-soft)] text-[var(--ieee-sky)]'
									}`}
								>
									{card.feeInr === 0 ? 'Free' : `₹${card.feeInr}`}
								</span>
							</div>
							<span class={card.isUpcoming ? 'text-emerald-700 dark:text-emerald-300' : 'text-[var(--text-muted)]'}>
								{card.isUpcoming ? '● UPCOMING' : showingPastHighlight ? '○ HIGHLIGHT' : '○ ARCHIVE'}
							</span>
						</div>

						<h3
							style:view-transition-name={events.length > 0 ? `event-title-${card.slug}` : undefined}
							class="mt-3 font-[var(--font-display)] text-lg font-bold tracking-tight text-[var(--ieee-ink)]"
						>
							<a href={card.href} class="hover:text-[var(--ieee-sky)]">
								{card.title}
							</a>
						</h3>

						<p class="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--text-muted)]">
							{card.summary}
						</p>
					</div>
				</div>

				<div class="flex items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3 text-xs">
					<div class="flex min-w-0 items-center gap-3 font-mono text-[11px] text-[var(--text-muted)]">
						<span class="inline-flex shrink-0 items-center gap-1">
							<Calendar class="h-3.5 w-3.5 text-[var(--ieee-sky)]" aria-hidden="true" />
							{formatDate(card.startDate)}
						</span>
						<span class="inline-flex min-w-0 items-center gap-1 truncate">
							<MapPin class="h-3.5 w-3.5 shrink-0 text-[var(--ieee-sky)]" aria-hidden="true" />
							<span class="truncate">{card.venue}</span>
						</span>
					</div>

					<a
						href={card.href}
						class="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ieee-sky)] hover:underline"
					>
						<span>Details</span>
						<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
					</a>
				</div>
			</article>
		{/each}
	</div>
</div>
