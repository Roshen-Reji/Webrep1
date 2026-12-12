<script lang="ts">
	import { enhance } from '$app/forms';
	import { Edit3, Plus, Trash2 } from 'lucide-svelte';
	import ImageUploader from '$lib/components/admin/ImageUploader.svelte';
	import { slugify } from '$lib/validation/admin';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let editingId = $state('');
	let title = $state('');
	let slug = $state('');
	let summary = $state('');
	let contentMarkdown = $state('');
	let societyId = $state('');
	let mode = $state<'online' | 'offline' | 'hybrid'>('offline');
	let feeInr = $state(0);
	let startDate = $state('');
	let endDate = $state('');
	let timeLabel = $state('');
	let venue = $state('');
	let registrationUrl = $state('');
	let coverImageUrl = $state('');
	let coverBlurhash = $state('');
	let isFeatured = $state(false);
	let tagsCsv = $state('');
	let slugTouched = $state(false);

	$effect(() => {
		if (!societyId) {
			societyId =
				data.user.assignedSocietyId ?? data.societies[0]?.id ?? '';
		}
	});

	function toLocalDateTimeInput(val: Date | string | null): string {
		if (!val) return '';
		const d = new Date(val);
		if (Number.isNaN(d.getTime())) return '';
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	function resetForm() {
		editingId = '';
		title = '';
		slug = '';
		summary = '';
		contentMarkdown = '';
		societyId = data.user.assignedSocietyId ?? data.societies[0]?.id ?? '';
		mode = 'offline';
		feeInr = 0;
		startDate = '';
		endDate = '';
		timeLabel = '';
		venue = '';
		registrationUrl = '';
		coverImageUrl = '';
		coverBlurhash = '';
		isFeatured = false;
		tagsCsv = '';
		slugTouched = false;
	}

	function startEdit(ev: (typeof data.events)[number]) {
		editingId = ev.id;
		title = ev.title;
		slug = ev.slug;
		summary = ev.summary;
		contentMarkdown = ev.contentMarkdown;
		societyId = ev.societyId;
		mode = ev.mode;
		feeInr = ev.feeInr;
		startDate = toLocalDateTimeInput(ev.startDate);
		endDate = toLocalDateTimeInput(ev.endDate);
		timeLabel = ev.timeLabel ?? '';
		venue = ev.venue;
		registrationUrl = ev.registrationUrl ?? '';
		coverImageUrl = ev.coverImageUrl ?? '';
		coverBlurhash = ev.coverBlurhash ?? '';
		isFeatured = ev.isFeatured;
		tagsCsv = ev.tagsCsv;
		slugTouched = true;
	}
</script>

<svelte:head>
	<title>Events Admin — IEEE SB CE KGR</title>
</svelte:head>

<section class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<p class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
				[ TAB 01 // EVENTS ]
			</p>
			<h1 class="mt-1 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
				Events &amp; Workshops
			</h1>
		</div>
		{#if editingId && !data.readOnly}
			<button
				type="button"
				onclick={resetForm}
				class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium"
			>
				<Plus class="h-3.5 w-3.5" aria-hidden="true" />
				New Event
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
			class="space-y-5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
		>
			<input type="hidden" name="id" value={editingId} />
			<input type="hidden" name="coverImageUrl" value={coverImageUrl} />
			<input type="hidden" name="coverBlurhash" value={coverBlurhash} />

			<div class="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
				<h2 class="font-[var(--font-display)] text-lg font-bold">
					{editingId ? 'Edit Event (Non-Destructive if Live)' : 'Create New Event'}
				</h2>
				<span class="font-mono text-[11px] text-[var(--text-muted)]">
					Submits to Faculty Approval Queue
				</span>
			</div>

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
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Slug *</span>
					<input
						name="slug"
						required
						bind:value={slug}
						oninput={() => (slugTouched = true)}
						placeholder="e.g. cloud-jam-2026"
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm"
					/>
				</label>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Society *</span>
					<select
						name="societyId"
						bind:value={societyId}
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					>
						{#each data.societies as soc}
							{#if data.user.role !== 'society_lead' || soc.id === data.user.assignedSocietyId}
								<option value={soc.id}>[{soc.shortCode}] {soc.name}</option>
							{/if}
						{/each}
					</select>
				</label>

				<div class="grid grid-cols-2 gap-3">
					<label class="block text-xs">
						<span class="font-mono uppercase text-[var(--text-muted)]">Mode *</span>
						<select
							name="mode"
							bind:value={mode}
							class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
						>
							<option value="offline">Offline</option>
							<option value="online">Online</option>
							<option value="hybrid">Hybrid</option>
						</select>
					</label>

					<label class="block text-xs">
						<span class="font-mono uppercase text-[var(--text-muted)]">Fee (INR, 0=Free)</span>
						<input
							name="feeInr"
							type="number"
							min="0"
							bind:value={feeInr}
							class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
						/>
					</label>
				</div>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Start Date &amp; Time *</span>
					<input
						name="startDate"
						type="datetime-local"
						required
						bind:value={startDate}
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">End Date &amp; Time</span>
					<input
						name="endDate"
						type="datetime-local"
						bind:value={endDate}
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Venue *</span>
					<input
						name="venue"
						required
						bind:value={venue}
						placeholder="Seminar Hall, CE Kidangoor"
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Time Label (Optional)</span>
					<input
						name="timeLabel"
						bind:value={timeLabel}
						placeholder="9:30 AM – 4:00 PM IST"
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Registration URL</span>
					<input
						name="registrationUrl"
						type="url"
						bind:value={registrationUrl}
						placeholder="https://..."
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>

				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Tags (Comma-separated)</span>
					<input
						name="tagsCsv"
						bind:value={tagsCsv}
						placeholder="workshop, ai, ieee-cs"
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>
			</div>

			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Short Summary *</span>
				<input
					name="summary"
					required
					bind:value={summary}
					placeholder="Concise 1–2 sentence overview shown on cards..."
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				/>
			</label>

			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Full Details (Markdown) *</span>
				<textarea
					name="contentMarkdown"
					rows={5}
					required
					bind:value={contentMarkdown}
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				></textarea>
			</label>

			<ImageUploader
				folder="/ieee-cek/events"
				label="Event Poster (WebP + BlurHash)"
				aspectRatio="16 / 9"
				bind:imageUrl={coverImageUrl}
				bind:blurhash={coverBlurhash}
			/>

			<div class="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-4">
				<div class="flex flex-wrap items-center gap-5 text-xs">
					<label class="inline-flex items-center gap-2">
						<input type="checkbox" name="isFeatured" bind:checked={isFeatured} />
						<span>Feature on Home Page</span>
					</label>
					{#if data.user.role === 'super_admin'}
						<label class="inline-flex items-center gap-2 font-mono text-[var(--ieee-blue)]">
							<input type="checkbox" name="publishDirectly" />
							<span>Super-Admin Direct Publish</span>
						</label>
					{/if}
				</div>

				<button
					type="submit"
					class="bg-[var(--ieee-blue)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
				>
					{editingId ? 'Submit Edit' : 'Submit Event'}
				</button>
			</div>
		</form>
	{/if}

	<!-- Events List -->
	<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
		<h2 class="font-[var(--font-display)] text-lg font-bold">Existing Events ({data.events.length})</h2>
		{#if data.events.length === 0}
			<p class="mt-3 text-sm text-[var(--text-muted)]">No events recorded yet.</p>
		{:else}
			<div class="mt-4 divide-y divide-[var(--border-hairline)]">
				{#each data.events as ev}
					<div class="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
						<div class="min-w-0">
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-[var(--font-display)] text-base font-bold">{ev.title}</span>
								<span class="border border-[var(--border-hairline)] px-2 py-0.5 font-mono text-[10px] uppercase">
									{ev.approvalStatus}
								</span>
								{#if ev.pendingPatch}
									<span class="border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] uppercase text-amber-900">
										Staged Edit Pending
									</span>
								{/if}
							</div>
							<p class="mt-1 font-mono text-xs text-[var(--text-muted)]">
								/{ev.slug} • {ev.mode} • {ev.feeInr === 0 ? 'Free' : `₹${ev.feeInr}`} • {ev.venue}
							</p>
							{#if ev.reviewNote}
								<p class="mt-1 text-xs text-red-700">Faculty Note: {ev.reviewNote}</p>
							{/if}
						</div>

						{#if !data.readOnly}
							<div class="flex items-center gap-2">
								<button
									type="button"
									onclick={() => startEdit(ev)}
									class="inline-flex items-center gap-1 border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium hover:border-[var(--ieee-blue)]"
								>
									<Edit3 class="h-3.5 w-3.5" aria-hidden="true" />
									Edit
								</button>
								{#if ev.approvalStatus !== 'approved' || data.user.role === 'super_admin'}
									<form method="POST" action="?/delete" use:enhance>
										<input type="hidden" name="id" value={ev.id} />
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
