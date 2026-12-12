<script lang="ts">
	import { enhance } from '$app/forms';
	import { Edit3, ExternalLink, Plus, Trash2 } from 'lucide-svelte';
	import PreflightBadge, { type PreflightReport } from '$lib/components/admin/PreflightBadge.svelte';
	import { RESERVED_SLUGS, slugify } from '$lib/validation/admin';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let editingId = $state('');
	let title = $state('');
	let slug = $state('');
	let targetUrl = $state('');
	let mode = $state<'redirect' | 'rewrite' | 'subdomain'>('redirect');
	let isProtectedOrigin = $state(false);
	let slugTouched = $state(false);

	const isSlugReserved = $derived(RESERVED_SLUGS.has(slug.trim().toLowerCase()));

	function resetForm() {
		editingId = '';
		title = '';
		slug = '';
		targetUrl = '';
		mode = 'redirect';
		isProtectedOrigin = false;
		slugTouched = false;
	}

	function startEdit(w: (typeof data.websites)[number]) {
		editingId = w.id;
		title = w.title;
		slug = w.slug;
		targetUrl = w.targetUrl;
		mode = w.mode;
		isProtectedOrigin = w.isProtectedOrigin;
		slugTouched = true;
	}

	function handlePreflightResult(report: PreflightReport) {
		isProtectedOrigin = report.isProtectedOrigin || !report.compatible;
		if (!report.compatible && mode === 'rewrite') {
			mode = 'redirect';
		}
	}
</script>

<svelte:head>
	<title>Websites Engine Admin — IEEE SB CE KGR</title>
</svelte:head>

<section class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<p class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
				[ TAB 05 // WEBSITES 3-MODE ENGINE ]
			</p>
			<h1 class="mt-1 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
				Custom Slugs, Proxies &amp; Subdomains
			</h1>
		</div>
		{#if editingId && !data.readOnly}
			<button
				type="button"
				onclick={resetForm}
				class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium"
			>
				<Plus class="h-3.5 w-3.5" aria-hidden="true" />
				New Website Route
			</button>
		{/if}
	</div>

	{#if form?.error}
		<div class="border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
			{form.error}
		</div>
	{/if}
	{#if form?.success}
		<div class="border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
			{form.success}
		</div>
	{/if}

	{#if !data.readOnly}
		<form
			method="POST"
			action="?/save"
			use:enhance={() => {
				return async ({ result, update }) => {
					await update();
					if (result.type === 'success') resetForm();
				};
			}}
			class="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
		>
			<input type="hidden" name="id" value={editingId} />
			<input type="hidden" name="isProtectedOrigin" value={String(isProtectedOrigin)} />

			<h2 class="font-[var(--font-display)] text-lg font-bold">
				{editingId ? 'Edit Route' : 'Create Shortlink / Rewrite / Subdomain Entry'}
			</h2>

			<div class="grid gap-4 sm:grid-cols-2">
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Title *</span>
					<input
						name="title"
						required
						bind:value={title}
						oninput={() => {
							if (!slugTouched) slug = slugify(title);
						}}
						placeholder="e.g. HackCEK 2026 Microsite"
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Slug * (Reserved Protected)</span>
					<input
						name="slug"
						required
						bind:value={slug}
						oninput={() => (slugTouched = true)}
						placeholder="hack26"
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm"
					/>
					{#if isSlugReserved}
						<span class="mt-1 block text-xs text-red-700">
							"{slug}" is a reserved core path and will be blocked.
						</span>
					{/if}
				</label>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Target URL *</span>
					<input
						name="targetUrl"
						type="url"
						required
						bind:value={targetUrl}
						placeholder="https://hack26-cek.vercel.app"
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm"
					/>
				</label>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Routing Mode *</span>
					<select
						name="mode"
						bind:value={mode}
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					>
						<option value="redirect">redirect — HTTP 307 (Default &amp; Safe)</option>
						<option value="rewrite">rewrite — Opt-in Subpath Proxy</option>
						<option value="subdomain">subdomain — Catalog DNS CNAME</option>
					</select>
				</label>
			</div>

			<div class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
				<p class="mb-2 font-mono text-[11px] uppercase text-[var(--text-muted)]">
					1-Click Rewrite Pre-Flight Probe
				</p>
				<PreflightBadge {targetUrl} onResult={handlePreflightResult} />
			</div>

			<div class="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-4">
				{#if data.user.role === 'super_admin'}
					<label class="inline-flex items-center gap-2 font-mono text-xs text-[var(--ieee-blue)]">
						<input type="checkbox" name="publishDirectly" />
						<span>Super-Admin Direct Publish</span>
					</label>
				{:else}
					<span></span>
				{/if}

				<button
					type="submit"
					disabled={isSlugReserved}
					class="bg-[var(--ieee-blue)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white disabled:opacity-50"
				>
					{editingId ? 'Submit Route Edit' : 'Submit Route'}
				</button>
			</div>
		</form>
	{/if}

	<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
		<h2 class="font-[var(--font-display)] text-lg font-bold">Configured Routes ({data.websites.length})</h2>
		{#if data.websites.length === 0}
			<p class="mt-3 text-sm text-[var(--text-muted)]">No website routes configured yet.</p>
		{:else}
			<div class="mt-4 divide-y divide-[var(--border-hairline)]">
				{#each data.websites as w}
					<div class="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
						<div class="min-w-0">
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-mono text-sm font-bold text-[var(--ieee-blue)]">/{w.slug}</span>
								<span class="font-semibold">{w.title}</span>
								<span class="border border-[var(--border-hairline)] px-2 py-0.5 font-mono text-[10px] uppercase">
									{w.mode}
								</span>
								<span class="border border-[var(--border-hairline)] px-2 py-0.5 font-mono text-[10px] uppercase">
									{w.approvalStatus}
								</span>
								<span class="font-mono text-xs text-[var(--text-muted)]">
									{w.clicks} clicks
								</span>
							</div>
							<a
								href={w.targetUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="mt-1 inline-flex items-center gap-1 truncate font-mono text-xs text-[var(--text-muted)] hover:text-[var(--ieee-blue)]"
							>
								<span>{w.targetUrl}</span>
								<ExternalLink class="h-3 w-3" aria-hidden="true" />
							</a>
						</div>

						{#if !data.readOnly}
							<div class="flex items-center gap-2">
								<button
									type="button"
									onclick={() => startEdit(w)}
									class="inline-flex items-center gap-1 border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium hover:border-[var(--ieee-blue)]"
								>
									<Edit3 class="h-3.5 w-3.5" aria-hidden="true" />
									Edit
								</button>
								{#if w.approvalStatus !== 'approved' || data.user.role === 'super_admin'}
									<form method="POST" action="?/delete" use:enhance>
										<input type="hidden" name="id" value={w.id} />
										<button
											type="submit"
											class="inline-flex items-center gap-1 border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
										>
											<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
											Delete
										</button>
									</form>
								{/if}
							</div>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	</div>
</section>
