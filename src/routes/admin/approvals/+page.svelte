<script lang="ts">
	import { enhance } from '$app/forms';
	import { CheckCircle2, Layers, ShieldAlert, XCircle } from 'lucide-svelte';
	import DiffViewer from '$lib/components/admin/DiffViewer.svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Faculty Approval Queue — IEEE SB CE KGR</title>
</svelte:head>

<section class="space-y-8">
	<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
		<div class="flex flex-wrap items-start justify-between gap-4">
			<div>
				<p class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
					[ GOVERNANCE // FACULTY APPROVAL QUEUE ]
				</p>
				<h1 class="mt-1 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
					Pending Submissions &amp; Non-Destructive Edits
				</h1>
				<p class="mt-1 text-sm text-[var(--text-muted)]">
					{#if data.canApprove}
						Review submissions below. Approving commits changes atomically, logs an audit entry,
						triggers Vercel ISR revalidation, and notifies the submitter.
					{:else}
						Read-only queue tracker: submissions listed here await Faculty Advisor review.
					{/if}
				</p>
			</div>

			<div class="flex gap-3 font-mono text-xs">
				<div class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
					Batches: <strong>{data.batches.length}</strong>
				</div>
				<div class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
					Items: <strong>{data.items.length}</strong>
				</div>
			</div>
		</div>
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

	{#if data.batches.length === 0 && data.items.length === 0}
		<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
			<CheckCircle2 class="mx-auto h-7 w-7 text-emerald-600" aria-hidden="true" />
			<p class="mt-2 font-[var(--font-display)] text-lg font-bold">Queue Is Clear</p>
			<p class="mt-1 text-sm text-[var(--text-muted)]">
				All submitted events, Execom rosters, achievements, gallery batches, and routes have been reviewed.
			</p>
		</div>
	{/if}

	<!-- 1. One-Tap Batch Approvals -->
	{#if data.batches.length > 0}
		<div class="space-y-4">
			<h2 class="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ieee-blue)]">
				[01] // One-Tap Batch Submissions ({data.batches.length})
			</h2>

			{#each data.batches as batch}
				{@const isOwnSubmission = batch.submittedById === data.user.id}
				<article class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
					<div class="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
						<div>
							<div class="flex flex-wrap items-center gap-2">
								<Layers class="h-4 w-4 text-[var(--ieee-blue)]" aria-hidden="true" />
								<h3 class="font-[var(--font-display)] text-lg font-bold">{batch.title}</h3>
								<span class="border border-[var(--border-hairline)] px-2 py-0.5 font-mono text-[10px] uppercase">
									{batch.entityType} batch ({batch.items.length})
								</span>
							</div>
							<p class="mt-1 font-mono text-xs text-[var(--text-muted)]">
								Submitted by {batch.submitterName}
								{batch.submitterEmail ? `(${batch.submitterEmail})` : ''} •
								{new Date(batch.createdAt).toLocaleString()}
							</p>
						</div>

						{#if isOwnSubmission}
							<span class="inline-flex items-center gap-1 border border-amber-300 bg-amber-50 px-2.5 py-1 font-mono text-[11px] text-amber-900">
								<ShieldAlert class="h-3.5 w-3.5" aria-hidden="true" />
								Own Submission (Self-Approval Blocked)
							</span>
						{/if}
					</div>

					<div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{#each batch.items as item}
							<div class="flex items-center gap-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
								{#if item.imageUrl}
									<div class="w-12 shrink-0">
										<BlurImage src={item.imageUrl} blurhash={item.blurhash} alt={item.title} aspectRatio="1 / 1" />
									</div>
								{/if}
								<div class="min-w-0">
									<p class="truncate text-xs font-semibold">{item.title}</p>
									<p class="truncate font-mono text-[11px] text-[var(--text-muted)]">{item.subtitle}</p>
								</div>
							</div>
						{/each}
					</div>

					{#if data.canApprove}
						<form
							method="POST"
							action="?/reviewBatch"
							use:enhance
							class="mt-5 flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center"
						>
							<input type="hidden" name="batchId" value={batch.id} />
							<input
								name="reviewNote"
								placeholder="Optional note (required if returning batch)..."
								class="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
							/>
							<div class="flex flex-wrap gap-2">
								<button
									type="submit"
									name="decision"
									value="approved"
									disabled={isOwnSubmission}
									class="inline-flex items-center gap-1.5 bg-emerald-700 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
								>
									<CheckCircle2 class="h-3.5 w-3.5" aria-hidden="true" />
									Approve Batch ({batch.items.length})
								</button>
								<button
									type="submit"
									name="decision"
									value="rejected"
									disabled={isOwnSubmission}
									class="inline-flex items-center gap-1.5 border border-red-300 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45"
								>
									<XCircle class="h-3.5 w-3.5" aria-hidden="true" />
									Reject Batch
								</button>
							</div>
						</form>
					{/if}
				</article>
			{/each}
		</div>
	{/if}

	<!-- 2. Individual Submissions & Staged Edits -->
	{#if data.items.length > 0}
		<div class="space-y-4">
			<h2 class="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ieee-blue)]">
				[02] // Individual Items &amp; Staged Edits ({data.items.length})
			</h2>

			{#each data.items as item}
				{@const isOwnSubmission = item.submittedById === data.user.id}
				<article class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
					<div class="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
						<div>
							<div class="flex flex-wrap items-center gap-2">
								<span class="bg-[var(--ieee-blue-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--ieee-blue)]">
									{item.entityType}
								</span>
								{#if item.societyCode}
									<span class="border border-[var(--border-hairline)] px-2 py-0.5 font-mono text-[10px]">
										[{item.societyCode}]
									</span>
								{/if}
								<span
									class={`border px-2 py-0.5 font-mono text-[10px] uppercase ${
										item.kind === 'staged_edit'
											? 'border-amber-300 bg-amber-50 text-amber-900'
											: 'border-[var(--border-hairline)] text-[var(--text-muted)]'
									}`}
								>
									{item.kind === 'staged_edit' ? 'Staged Live Edit (pending_patch)' : 'New / Resubmitted'}
								</span>
							</div>
							<h3 class="mt-2 font-[var(--font-display)] text-lg font-bold">{item.title}</h3>
							<p class="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
								Submitted by {item.submitterName}
								{item.submitterEmail ? `(${item.submitterEmail})` : ''} •
								{new Date(item.updatedAt).toLocaleString()}
							</p>
						</div>

						{#if isOwnSubmission}
							<span class="inline-flex items-center gap-1 border border-amber-300 bg-amber-50 px-2.5 py-1 font-mono text-[11px] text-amber-900">
								<ShieldAlert class="h-3.5 w-3.5" aria-hidden="true" />
								Own Submission (Self-Approval Blocked)
							</span>
						{/if}
					</div>

					<div class="mt-4">
						<DiffViewer kind={item.kind} before={item.before} after={item.after} />
					</div>

					{#if data.canApprove}
						<form
							method="POST"
							action="?/reviewItem"
							use:enhance
							class="mt-5 flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center"
						>
							<input type="hidden" name="entityType" value={item.entityType} />
							<input type="hidden" name="entityId" value={item.entityId} />
							<input
								name="reviewNote"
								placeholder="Optional note (required if returning)..."
								class="flex-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
							/>
							<div class="flex flex-wrap gap-2">
								<button
									type="submit"
									name="decision"
									value="approved"
									disabled={isOwnSubmission}
									class="inline-flex items-center gap-1.5 bg-emerald-700 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
								>
									<CheckCircle2 class="h-3.5 w-3.5" aria-hidden="true" />
									Approve &amp; Publish
								</button>
								<button
									type="submit"
									name="decision"
									value="rejected"
									disabled={isOwnSubmission}
									class="inline-flex items-center gap-1.5 border border-red-300 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45"
								>
									<XCircle class="h-3.5 w-3.5" aria-hidden="true" />
									Reject
								</button>
							</div>
						</form>
					{/if}
				</article>
			{/each}
		</div>
	{/if}
</section>
