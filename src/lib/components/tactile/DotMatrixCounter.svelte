<script lang="ts">
	import { onMount } from 'svelte';

	const DIGIT_MATRIX: Record<string, string[]> = {
		'0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
		'1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
		'2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
		'3': ['01110', '10001', '00001', '00110', '00001', '10001', '01110'],
		'4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
		'5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
		'6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
		'7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
		'8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
		'9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
		'+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000']
	};

	let {
		value,
		label,
		suffix = '+',
		index = '01',
		note = '',
		duration = 1050
	}: {
		value: number;
		label: string;
		suffix?: string;
		index?: string;
		note?: string;
		duration?: number;
	} = $props();

	let cardEl: HTMLElement | undefined = $state();
	let displayValue = $state(0);
	let hasAnimated = false;

	const safeTarget = $derived(Math.max(1, Math.round(value)));
	const targetDigits = $derived(String(safeTarget));
	const slotCount = $derived(targetDigits.length + (suffix ? suffix.length : 0));

	const renderedChars = $derived.by(() => {
		const numStr = String(hasAnimated ? displayValue : safeTarget).padStart(targetDigits.length, ' ');
		return `${numStr}${suffix}`.split('');
	});

	const cellStep = 5.2;
	const glyphGap = 7;
	const glyphWidth = 5 * cellStep;
	const svgWidth = $derived(slotCount * glyphWidth + Math.max(0, slotCount - 1) * glyphGap);
	const svgHeight = 7 * cellStep;

	onMount(() => {
		const node = cardEl;
		if (!node) return;

		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reduced) {
			hasAnimated = true;
			displayValue = safeTarget;
			return;
		}

		let rafId = 0;
		const observer = new IntersectionObserver(
			(entries) => {
				if (!entries.some((entry) => entry.isIntersecting) || hasAnimated) return;
				hasAnimated = true;
				displayValue = 0;
				observer.disconnect();

				const start = performance.now();
				const tick = (now: number) => {
					const progress = Math.min(1, (now - start) / duration);
					const eased = 1 - Math.pow(1 - progress, 3);
					displayValue = Math.max(1, Math.round(eased * safeTarget));
					if (progress < 1) {
						rafId = requestAnimationFrame(tick);
					} else {
						displayValue = safeTarget;
					}
				};
				rafId = requestAnimationFrame(tick);
			},
			{ threshold: 0.2 }
		);

		observer.observe(node);

		return () => {
			observer.disconnect();
			if (rafId) cancelAnimationFrame(rafId);
		};
	});
</script>

<article
	bind:this={cardEl}
	class="group relative flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--ieee-blue)] sm:p-6"
>
	<div class="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
		<span class="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
			[{index}] // METRIC
		</span>
		<span
			aria-hidden="true"
			class="h-2 w-2 rounded-full bg-[var(--ieee-cyan)] transition-transform duration-300 group-hover:scale-125"
		></span>
	</div>

	<div class="my-5">
		<span class="sr-only">{safeTarget}{suffix} {label}</span>
		<svg
			aria-hidden="true"
			viewBox={`0 0 ${svgWidth} ${svgHeight}`}
			class="h-9 w-auto max-w-full overflow-visible"
			role="presentation"
		>
			{#each renderedChars as char, charIdx}
				{@const matrix = DIGIT_MATRIX[char]}
				{@const ox = charIdx * (glyphWidth + glyphGap)}
				{@const isSuffix = charIdx >= targetDigits.length}
				{#if matrix}
					{#each matrix as rowBits, r}
						{#each rowBits.split('') as bit, c}
							{@const cx = ox + c * cellStep + cellStep * 0.5}
							{@const cy = r * cellStep + cellStep * 0.5}
							{#if bit === '1'}
								<circle
									{cx}
									{cy}
									r="1.95"
									fill={isSuffix ? 'var(--ieee-sky)' : 'var(--ieee-navy)'}
								/>
							{:else}
								<circle cx={cx} cy={cy} r="1.15" fill="var(--border-hairline)" opacity="0.55" />
							{/if}
						{/each}
					{/each}
				{/if}
			{/each}
		</svg>
	</div>

	<div>
		<h3 class="font-[var(--font-display)] text-base font-bold tracking-tight text-[var(--ieee-navy)]">
			{label}
		</h3>
		{#if note}
			<p class="mt-0.5 font-mono text-xs text-[var(--text-muted)]">{note}</p>
		{/if}
	</div>
</article>
