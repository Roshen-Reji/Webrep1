<script lang="ts">
	import { page } from '$app/state';
	import { ArrowLeft, Compass } from 'lucide-svelte';
</script>

<svelte:head>
	<title>{page.status} — IEEE SB CE KGR</title>
</svelte:head>

<section class="mx-auto max-w-3xl px-4 py-20 sm:px-6">
	<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
		<div class="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
			<span class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
				+---[ HTTP // {page.status} ]---+
			</span>
			<Compass class="h-4 w-4 text-[var(--ieee-cyan)]" aria-hidden="true" />
		</div>

		<h1 class="mt-6 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[var(--ieee-navy)]">
			{page.status === 404 ? 'Page Not Found' : 'Something Went Wrong'}
		</h1>
		<p class="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
			{#if page.status === 404}
				The path <code class="font-mono text-[var(--ieee-navy)]">{page.url.pathname}</code> could
				not be matched to any active public page, event, or approved branch microsite.
			{:else}
				{page.error?.message ?? 'An unexpected error occurred while rendering this page.'}
			{/if}
		</p>

		<div class="mt-6 flex flex-wrap gap-3">
			<a
				href="/"
				class="inline-flex items-center gap-2 bg-[var(--ieee-blue)] px-5 py-2.5 text-sm font-semibold text-white"
			>
				<ArrowLeft class="h-4 w-4" aria-hidden="true" />
				<span>Return Home</span>
			</a>
			<a
				href="/login"
				class="inline-flex items-center border border-[var(--border-hairline)] px-4 py-2.5 text-sm font-medium text-[var(--ieee-navy)] hover:border-[var(--ieee-blue)]"
			>
				Governance Login
			</a>
		</div>
	</div>
</section>
