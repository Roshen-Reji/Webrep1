<script lang="ts">
	import { Activity, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-svelte';

	export interface PreflightReport {
		compatible: boolean;
		recommendedMode: 'rewrite' | 'redirect';
		isProtectedOrigin: boolean;
		statusCode: number | null;
		reasons: string[];
	}

	let {
		targetUrl,
		onResult
	}: {
		targetUrl: string;
		onResult?: (report: PreflightReport) => void;
	} = $props();

	let testing = $state(false);
	let errorMessage = $state('');
	let report: PreflightReport | null = $state(null);

	async function runPreflight() {
		if (!targetUrl.trim()) {
			errorMessage = 'Enter a target URL first.';
			return;
		}
		testing = true;
		errorMessage = '';
		report = null;

		try {
			const res = await fetch('/api/admin/websites/preflight', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ targetUrl: targetUrl.trim() })
			});
			const data = await res.json();
			if (!res.ok) {
				errorMessage = data.error || 'Pre-flight check failed.';
				return;
			}
			report = data as PreflightReport;
			onResult?.(report);
		} catch {
			errorMessage = 'Network error while running pre-flight probe.';
		} finally {
			testing = false;
		}
	}
</script>

<div class="space-y-2">
	<div class="flex flex-wrap items-center gap-2.5">
		<button
			type="button"
			onclick={runPreflight}
			disabled={testing || !targetUrl.trim()}
			class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--ieee-navy)] transition hover:border-[var(--ieee-blue)] disabled:cursor-not-allowed disabled:opacity-50"
		>
			{#if testing}
				<Loader2 class="h-3.5 w-3.5 animate-spin text-[var(--ieee-blue)]" aria-hidden="true" />
				<span>Probing Origin...</span>
			{:else}
				<Activity class="h-3.5 w-3.5 text-[var(--ieee-blue)]" aria-hidden="true" />
				<span>Test Compatibility</span>
			{/if}
		</button>

		{#if report}
			{#if report.compatible}
				<span class="inline-flex items-center gap-1 border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-mono text-xs text-emerald-800">
					<CheckCircle2 class="h-3.5 w-3.5" aria-hidden="true" />
					Rewrite Compatible (HTTP {report.statusCode ?? '200'})
				</span>
			{:else}
				<span class="inline-flex items-center gap-1 border border-amber-300 bg-amber-50 px-2.5 py-1 font-mono text-xs text-amber-900">
					<AlertTriangle class="h-3.5 w-3.5" aria-hidden="true" />
					Recommend: {report.recommendedMode.toUpperCase()}
				</span>
			{/if}
		{/if}
	</div>

	{#if errorMessage}
		<p class="text-xs text-red-700" role="alert">{errorMessage}</p>
	{/if}

	{#if report && report.reasons.length > 0}
		<ul class="space-y-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-muted)]">
			{#each report.reasons as reason}
				<li>• {reason}</li>
			{/each}
		</ul>
	{/if}
</div>
