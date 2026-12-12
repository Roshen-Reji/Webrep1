<script lang="ts">
	export interface FilterOption {
		value: string;
		label: string;
		count?: number;
	}

	let {
		options,
		selected,
		onSelect,
		ariaLabel = 'Filter options'
	}: {
		options: FilterOption[];
		selected: string;
		onSelect: (value: string) => void;
		ariaLabel?: string;
	} = $props();
</script>

<div role="group" aria-label={ariaLabel} class="flex flex-wrap items-center gap-2">
	{#each options as option (option.value)}
		{@const active = selected === option.value}
		<button
			type="button"
			aria-pressed={active}
			onclick={() => onSelect(option.value)}
			class={`inline-flex items-center gap-1.5 border px-3.5 py-2 font-mono text-xs transition-all active:scale-95 ${
				active
					? 'border-[var(--ieee-blue)] bg-[var(--ieee-blue)] font-semibold text-white'
					: 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ieee-navy)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]'
			}`}
		>
			<span>{option.label}</span>
			{#if option.count !== undefined}
				<span
					class={`px-1.5 py-0.2 text-[10px] ${
						active
							? 'bg-white/20 text-white'
							: 'bg-[var(--bg-canvas)] text-[var(--text-muted)]'
					}`}
				>
					{option.count}
				</span>
			{/if}
		</button>
	{/each}
</div>
