<script lang="ts">
	import { onMount } from 'svelte';
	import type { PublicEvent } from '$lib/server/public-data';
	import { getSocietyGlyph } from '$lib/utils/society-glyphs';

	interface RibbonSlot {
		slotVirtual: number;
		offset: number;
		event: PublicEvent;
	}

	let {
		events,
		virtualIndex,
		dragOffsetX,
		isDragging,
		progress,
		reducedMotion = false,
		onSelectOffset
	}: {
		events: PublicEvent[];
		virtualIndex: number;
		dragOffsetX: number;
		isDragging: boolean;
		progress: number;
		reducedMotion?: boolean;
		onSelectOffset: (offset: number) => void;
	} = $props();

	let isMobile = $state(false);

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
		return [-4, -3, -2, -1, 0, 1, 2, 3, 4];
	});

	const slots: RibbonSlot[] = $derived.by(() => {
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

	const pitch = $derived(isMobile ? 156 : 192);
	const useEdgeMask = $derived(events.length >= 4);

	function getDepthStyles(offset: number): { scale: number; opacity: number; zIndex: number } {
		const abs = Math.abs(offset);
		if (abs === 0) return { scale: 1, opacity: 1, zIndex: 20 };
		if (abs === 1) return { scale: 0.93, opacity: 0.9, zIndex: 10 };
		if (abs === 2) return { scale: 0.87, opacity: 0.58, zIndex: 8 };
		if (abs === 3) return { scale: 0.82, opacity: 0.32, zIndex: 6 };
		return { scale: 0.78, opacity: 0.12, zIndex: 4 };
	}
</script>

{#if events.length > 0}
	<div
		role="tablist"
		aria-label="Featured event selector"
		class="relative h-[76px] w-full overflow-hidden select-none md:h-[84px]"
		style:mask-image={useEdgeMask
			? 'linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)'
			: undefined}
		style:-webkit-mask-image={useEdgeMask
			? 'linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)'
			: undefined}
	>
		{#each slots as slot (slot.slotVirtual)}
			{@const isActive = slot.offset === 0}
			{@const depth = getDepthStyles(slot.offset)}
			{@const extraPush = slot.offset === 0 ? 0 : Math.sign(slot.offset) * 24}
			{@const x = slot.offset * pitch + extraPush + dragOffsetX * 0.42}
			{@const glyph = getSocietyGlyph(slot.event.societyCode)}
			{@const GlyphIcon = glyph.icon}

			<button
				type="button"
				role="tab"
				aria-selected={isActive}
				tabindex={isActive ? 0 : -1}
				onclick={() => {
					if (!isActive) onSelectOffset(slot.offset);
				}}
				style:z-index={depth.zIndex}
				style:opacity={depth.opacity}
				style:transform={`translate3d(calc(-50% + ${x}px), -50%, 0) scale(${depth.scale})`}
				style:transition={isDragging || reducedMotion
					? 'none'
					: 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease'}
				class={`absolute top-1/2 left-1/2 flex items-center justify-center overflow-hidden whitespace-nowrap ${
					isActive
						? 'h-[54px] max-w-[196px] rounded-full border border-slate-200 bg-white px-5 text-[var(--ieee-ink)] shadow-[0_6px_24px_-6px_rgba(11,31,58,0.10),0_1px_3px_rgba(11,31,58,0.06)] md:h-[58px] md:max-w-[230px] dark:border-slate-700 dark:bg-[#0D1B2E]'
						: 'h-[48px] max-w-[180px] cursor-pointer rounded-full px-3.5 text-[var(--text-muted)] hover:text-[var(--ieee-ink)] md:max-w-[205px]'
				}`}
			>
				{#if isActive}
					<span
						aria-hidden="true"
						class="pointer-events-none absolute inset-0 origin-left bg-[#EBF5FB] dark:bg-[#38A3E0]/20"
						style:transform={`scaleX(${progress})`}
					></span>
				{/if}

				<span class="relative z-10 flex items-center gap-2.5">
					<span
						class={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${glyph.badgeClass}`}
					>
						<GlyphIcon class={`h-3.5 w-3.5 ${glyph.iconClass}`} aria-hidden="true" />
					</span>
					<span class="max-w-[125px] truncate text-sm font-medium md:max-w-[150px]">
						{slot.event.title}
					</span>
				</span>
			</button>
		{/each}
	</div>
{/if}
