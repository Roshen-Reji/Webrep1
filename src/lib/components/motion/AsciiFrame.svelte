<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		index = '01',
		tag = 'SECTION',
		title,
		subtitle = '',
		status = '',
		headingTag = 'h2',
		variant = 'header',
		children
	}: {
		index?: string;
		tag?: string;
		title: string;
		subtitle?: string;
		status?: string;
		headingTag?: 'h1' | 'h2' | 'h3';
		variant?: 'header' | 'box';
		children?: Snippet;
	} = $props();
</script>

{#if variant === 'box'}
	<div class="relative border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
		<span
			aria-hidden="true"
			class="pointer-events-none absolute -top-2.5 left-4 bg-[var(--bg-canvas)] px-2 font-mono text-[11px] uppercase tracking-wider text-[var(--ieee-blue)]"
		>
			+---[ {index} // {tag} ]---+
		</span>

		<div class="flex flex-wrap items-start justify-between gap-4">
			<div>
				{#if headingTag === 'h1'}
					<h1 class="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ieee-navy)] sm:text-3xl">
						{title}
					</h1>
				{:else if headingTag === 'h3'}
					<h3 class="font-[var(--font-display)] text-xl font-bold tracking-tight text-[var(--ieee-navy)]">
						{title}
					</h3>
				{:else}
					<h2 class="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ieee-navy)] sm:text-3xl">
						{title}
					</h2>
				{/if}
				{#if subtitle}
					<p class="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
						{subtitle}
					</p>
				{/if}
			</div>

			{#if status}
				<span
					aria-hidden="true"
					class="inline-flex items-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-[var(--ieee-cyan)]"
				>
					{status}
				</span>
			{/if}
		</div>

		{#if children}
			<div class="mt-6">
				{@render children()}
			</div>
		{/if}
	</div>
{:else}
	<header class="border-b border-[var(--border-hairline)] pb-5">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<span
				aria-hidden="true"
				class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]"
			>
				+---[ {index} // {tag} ]---+
			</span>
			{#if status}
				<span aria-hidden="true" class="font-mono text-xs text-[var(--ieee-cyan)]">
					{status}
				</span>
			{:else}
				<span aria-hidden="true" class="font-mono text-xs text-[var(--text-muted)]">
					:: · · · ::
				</span>
			{/if}
		</div>

		{#if headingTag === 'h1'}
			<h1 class="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[var(--ieee-navy)] sm:text-4xl">
				{title}
			</h1>
		{:else if headingTag === 'h3'}
			<h3 class="mt-2.5 font-[var(--font-display)] text-xl font-bold tracking-tight text-[var(--ieee-navy)]">
				{title}
			</h3>
		{:else}
			<h2 class="mt-3 font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ieee-navy)] sm:text-3xl">
				{title}
			</h2>
		{/if}

		{#if subtitle}
			<p class="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
				{subtitle}
			</p>
		{/if}
	</header>
{/if}
