<script lang="ts">
	import { onMount } from 'svelte';

	interface Cluster {
		id: number;
		text: string;
		glyph: string;
		domain: string;
	}

	const CLUSTERS: Cluster[] = [
		{ id: 0, text: 'En', glyph: '⚡', domain: 'Power & Energy' },
		{ id: 1, text: 'gi', glyph: '🤖', domain: 'Robotics & Automation' },
		{ id: 2, text: 'ne', glyph: '💻', domain: 'Computer Science' },
		{ id: 3, text: 'er', glyph: '📡', domain: 'Signals & Comms' },
		{ id: 4, text: 'in', glyph: '⚙️', domain: 'Embedded Systems' },
		{ id: 5, text: 'g', glyph: '🛰️', domain: 'Aerospace & Research' }
	];

	let activeId = $state<number | null>(null);
	let wordEl: HTMLElement | undefined = $state();
	let reducedMotion = $state(false);
	let isTouching = false;

	function activateClusterAtPoint(clientX: number, clientY: number) {
		if (typeof document === 'undefined') return;
		const hit = document.elementFromPoint(clientX, clientY);
		const tile = hit?.closest<HTMLElement>('[data-morph-id]');
		if (tile && tile.dataset.morphId !== undefined) {
			activeId = Number(tile.dataset.morphId);
		}
	}

	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		reducedMotion = mq.matches;
		const onChange = () => (reducedMotion = mq.matches);
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	});
</script>

<h1 class="mt-6 font-[var(--font-display)] text-4xl font-bold tracking-tight text-[var(--ieee-ink)] sm:text-5xl lg:text-6xl">
	<span>Advancing </span>
	<span class="sr-only">Engineering</span>
	<span
		bind:this={wordEl}
		aria-hidden="true"
		class="inline-flex flex-nowrap items-baseline whitespace-nowrap text-[var(--ieee-sky)] select-none touch-pan-y"
		onpointerdown={(e) => {
			isTouching = true;
			activateClusterAtPoint(e.clientX, e.clientY);
		}}
		onpointermove={(e) => {
			if (isTouching) {
				activateClusterAtPoint(e.clientX, e.clientY);
			}
		}}
		onpointerup={() => {
			isTouching = false;
		}}
		onpointercancel={() => {
			isTouching = false;
			activeId = null;
		}}
		onpointerleave={() => {
			if (!isTouching) activeId = null;
		}}
	>
		{#each CLUSTERS as cluster (cluster.id)}
			{@const isMorphed = activeId === cluster.id}
			<span
				data-morph-id={cluster.id}
				title={cluster.domain}
				role="presentation"
				onpointerenter={() => {
					activeId = cluster.id;
				}}
				onclick={() => {
					activeId = activeId === cluster.id ? null : cluster.id;
				}}
				class="relative inline-grid cursor-pointer place-items-center"
			>
				<!-- Locked bounding width/height from original letter cluster for 0.00 layout jitter -->
				<span class="invisible px-[0.5px] [grid-area:1/1]">{cluster.text}</span>

				<!-- Visible Letter Pair -->
				<span
					class="inline-block [grid-area:1/1] transition-all duration-200 ease-out"
					style:opacity={isMorphed ? 0 : 1}
					style:transform={isMorphed
						? reducedMotion
							? 'scale(0.9)'
							: 'scale(0.65) translateY(4px)'
						: 'scale(1)'}
				>
					{cluster.text}
				</span>

				<!-- Popping Engineering Glyph -->
				<span
					class="inline-flex items-center justify-center text-[0.78em] leading-none [grid-area:1/1] transition-all duration-200 ease-[cubic-bezier(0.22,1.35,0.36,1)]"
					style:opacity={isMorphed ? 1 : 0}
					style:transform={isMorphed
						? reducedMotion
							? 'scale(1)'
							: 'scale(1.12) rotate(-4deg)'
						: 'scale(0.55) rotate(8deg)'}
				>
					{cluster.glyph}
				</span>
			</span>
		{/each}
	</span>
	<span> for Humanity.</span>
</h1>
