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
	let year = $state(new Date().getFullYear());
	let societyId = $state('');
	let summary = $state('');
	let storyMarkdown = $state('');
	let coverImageUrl = $state('');
	let coverBlurhash = $state('');
	let isFeatured = $state(false);
	let showInMemoryLane = $state(true);
	let slugTouched = $state(false);

	$effect(() => {
		if (!societyId && data.user.assignedSocietyId) {
			societyId = data.user.assignedSocietyId;
		}
	});

	function resetForm() {
		editingId = '';
		title = '';
		slug = '';
		year = new Date().getFullYear();
		societyId = data.user.assignedSocietyId ?? '';
		summary = '';
		storyMarkdown = '';
		coverImageUrl = '';
		coverBlurhash = '';
		isFeatured = false;
		showInMemoryLane = true;
		slugTouched = false;
	}

	function startEdit(ach: (typeof data.achievements)[number]) {
		editingId = ach.id;
		title = ach.title;
		slug = ach.slug;
		year = ach.year;
		societyId = ach.societyId ?? '';
		summary = ach.summary;
		storyMarkdown = ach.storyMarkdown;
		coverImageUrl = ach.coverImageUrl ?? '';
		coverBlurhash = ach.coverBlurhash ?? '';
		isFeatured = ach.isFeatured;
		showInMemoryLane = ach.showInMemoryLane;
		slugTouched = true;
	}
</script>

<svelte:head>
	<title>Achievements Admin — IEEE SB CE KGR</title>
</svelte:head>

<section class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<p class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
				[ TAB 03 // ACHIEVEMENTS ]
			</p>
			<h1 class="mt-1 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
				Branch Awards &amp; Memory Lane
			</h1>
		</div>
		{#if editingId && !data.readOnly}
			<button
				type="button"
				onclick={resetForm}
				class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium"
			>
				<Plus class="h-3.5 w-3.5" aria-hidden="true" />
				New Achievement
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
			<input type="hidden" name="coverImageUrl" value={coverImageUrl} />
			<input type="hidden" name="coverBlurhash" value={coverBlurhash} />

			<h2 class="font-[var(--font-display)] text-lg font-bold">
				{editingId ? 'Edit Achievement' : 'Add Achievement'}
			</h2>

			<div class="grid gap-4 sm:grid-cols-2">
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Award Title *</span>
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
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm"
					/>
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Year *</span>
					<input
						name="year"
						type="number"
						min="2015"
						max="2100"
						required
						bind:value={year}
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Society</span>
					<select
						name="societyId"
						bind:value={societyId}
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					>
						{#if data.user.role !== 'society_lead'}
							<option value="">Student Branch (Overall)</option>
						{/if}
						{#each data.societies as soc}
							{#if data.user.role !== 'society_lead' || soc.id === data.user.assignedSocietyId}
								<option value={soc.id}>[{soc.shortCode}] {soc.name}</option>
							{/if}
						{/each}
					</select>
				</label>
			</div>

			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Summary *</span>
				<input
					name="summary"
					required
					bind:value={summary}
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				/>
			</label>

			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Full Story (Markdown) *</span>
				<textarea
					name="storyMarkdown"
					rows={5}
					required
					bind:value={storyMarkdown}
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				></textarea>
			</label>

			<ImageUploader
				folder="/ieee-cek/achievements"
				label="Cover Photo"
				aspectRatio="16 / 9"
				bind:imageUrl={coverImageUrl}
				bind:blurhash={coverBlurhash}
			/>

			<div class="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-4">
				<div class="flex flex-wrap items-center gap-5 text-xs">
					<label class="inline-flex items-center gap-2">
						<input type="checkbox" name="isFeatured" bind:checked={isFeatured} />
						<span>Featured on Home</span>
					</label>
					<label class="inline-flex items-center gap-2">
						<input type="checkbox" name="showInMemoryLane" bind:checked={showInMemoryLane} />
						<span>Show in Memory Lane (/about)</span>
					</label>
					{#if data.user.role === 'super_admin'}
						<label class="inline-flex items-center gap-2 font-mono text-[var(--ieee-blue)]">
							<input type="checkbox" name="publishDirectly" />
							<span>Super-Admin Direct Publish</span>
						</label>
					{/if}
				</div>

				<button type="submit" class="bg-[var(--ieee-blue)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white">
					{editingId ? 'Submit Edit' : 'Submit Achievement'}
				</button>
			</div>
		</form>
	{/if}

	<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
		<h2 class="font-[var(--font-display)] text-lg font-bold">
			Achievements ({data.achievements.length})
		</h2>
		{#if data.achievements.length === 0}
			<p class="mt-3 text-sm text-[var(--text-muted)]">No achievements added yet.</p>
		{:else}
			<div class="mt-4 divide-y divide-[var(--border-hairline)]">
				{#each data.achievements as ach}
					<div class="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
						<div>
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-mono text-xs text-[var(--ieee-blue)]">[{ach.year}]</span>
								<span class="font-semibold">{ach.title}</span>
								<span class="border border-[var(--border-hairline)] px-2 py-0.5 font-mono text-[10px] uppercase">
									{ach.approvalStatus}
								</span>
								{#if ach.pendingPatch}
									<span class="border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] uppercase text-amber-900">
										Staged Edit
									</span>
								{/if}
							</div>
							<p class="mt-1 text-xs text-[var(--text-muted)]">{ach.summary}</p>
						</div>

						{#if !data.readOnly}
							<div class="flex items-center gap-2">
								<button
									type="button"
									onclick={() => startEdit(ach)}
									class="inline-flex items-center gap-1 border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium hover:border-[var(--ieee-blue)]"
								>
									<Edit3 class="h-3.5 w-3.5" aria-hidden="true" />
									Edit
								</button>
								{#if ach.approvalStatus !== 'approved' || data.user.role === 'super_admin'}
									<form method="POST" action="?/delete" use:enhance>
										<input type="hidden" name="id" value={ach.id} />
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
