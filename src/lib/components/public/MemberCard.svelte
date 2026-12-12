<script lang="ts">
	import { Globe } from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';

	let {
		name,
		role,
		societyCode = '',
		subtitle = '',
		message = '',
		imageUrl = null,
		blurhash = null,
		linkedinUrl = null,
		githubUrl = null,
		portfolioUrl = null
	}: {
		name: string;
		role: string;
		societyCode?: string;
		subtitle?: string;
		message?: string;
		imageUrl?: string | null;
		blurhash?: string | null;
		linkedinUrl?: string | null;
		githubUrl?: string | null;
		portfolioUrl?: string | null;
	} = $props();
</script>

<article class="flex h-full flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--ieee-blue)]">
	<div>
		<div class="border-b border-[var(--border-hairline)]">
			<BlurImage
				src={imageUrl}
				{blurhash}
				alt={`${name} — ${role}`}
				aspectRatio="1 / 1"
				fallbackLabel={societyCode || 'IEEE CEK'}
			/>
		</div>

		<div class="p-4">
			<div class="flex items-start justify-between gap-2">
				<h3 class="font-[var(--font-display)] text-base font-bold text-[var(--ieee-navy)]">
					{name}
				</h3>
				{#if societyCode}
					<span class="shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--ieee-blue)]">
						[{societyCode}]
					</span>
				{/if}
			</div>

			<p class="mt-0.5 font-mono text-xs text-[var(--ieee-blue)]">{role}</p>

			{#if subtitle}
				<p class="mt-1 text-xs text-[var(--text-muted)]">{subtitle}</p>
			{/if}

			{#if message}
				<p class="mt-2.5 border-l-2 border-[var(--ieee-blue)]/40 pl-2.5 text-xs italic leading-relaxed text-[var(--text-muted)]">
					"{message}"
				</p>
			{/if}
		</div>
	</div>

	{#if linkedinUrl || githubUrl || portfolioUrl}
		<div class="flex items-center gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5">
			{#if linkedinUrl}
				<a
					href={linkedinUrl}
					target="_blank"
					rel="noopener noreferrer"
					aria-label={`${name} on LinkedIn`}
					class="inline-flex h-7 w-7 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
				>
					<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
						<path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
					</svg>
				</a>
			{/if}
			{#if githubUrl}
				<a
					href={githubUrl}
					target="_blank"
					rel="noopener noreferrer"
					aria-label={`${name} on GitHub`}
					class="inline-flex h-7 w-7 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
				>
					<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
						<path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33s1.71.11 2.5.33c1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
					</svg>
				</a>
			{/if}
			{#if portfolioUrl}
				<a
					href={portfolioUrl}
					target="_blank"
					rel="noopener noreferrer"
					aria-label={`${name} portfolio website`}
					class="inline-flex h-7 w-7 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
				>
					<Globe class="h-3.5 w-3.5" aria-hidden="true" />
				</a>
			{/if}
		</div>
	{/if}
</article>
