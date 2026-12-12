<script lang="ts">
	import { enhance } from '$app/forms';
	import { Edit3, Trash2 } from 'lucide-svelte';
	import ImageUploader, { type UploadedMediaItem } from '$lib/components/admin/ImageUploader.svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	interface StagedPhoto {
		title: string;
		caption: string;
		imageUrl: string;
		blurhash: string;
	}

	let batchTitle = $state('');
	let batchYear = $state(new Date().getFullYear());
	let batchSocietyId = $state('');
	let batchEventId = $state('');
	let stagedPhotos: StagedPhoto[] = $state([]);

	let editingItem: (typeof data.items)[number] | null = $state(null);
	let editTitle = $state('');
	let editCaption = $state('');
	let editYear = $state(new Date().getFullYear());
	let editSocietyId = $state('');
	let editEventId = $state('');

	$effect(() => {
		if (!batchSocietyId && data.user.assignedSocietyId) {
			batchSocietyId = data.user.assignedSocietyId;
		}
	});

	function handleUploaded(items: UploadedMediaItem[]) {
		const next = items.map((item) => ({
			title: item.filename.replace(/\.webp$/i, '').replace(/[-_]+/g, ' '),
			caption: '',
			imageUrl: item.url,
			blurhash: item.blurhash
		}));
		stagedPhotos = [...stagedPhotos, ...next];
	}

	function removeStaged(idx: number) {
		stagedPhotos = stagedPhotos.filter((_, i) => i !== idx);
	}

	function openEdit(item: (typeof data.items)[number]) {
		editingItem = item;
		editTitle = item.title;
		editCaption = item.caption ?? '';
		editYear = item.year;
		editSocietyId = item.societyId ?? '';
		editEventId = item.eventId ?? '';
	}
</script>

<svelte:head>
	<title>Gallery Admin — IEEE SB CE KGR</title>
</svelte:head>

<section class="space-y-8">
	<div>
		<p class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
			[ TAB 04 // GALLERY ]
		</p>
		<h1 class="mt-1 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
			Event Photo Highlights (Batch WebP Upload)
		</h1>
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
			action="?/batchUpload"
			use:enhance={() => {
				return async ({ result, update }) => {
					await update();
					if (result.type === 'success') {
						stagedPhotos = [];
						batchTitle = '';
					}
				};
			}}
			class="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
		>
			<input type="hidden" name="itemsJson" value={JSON.stringify(stagedPhotos)} />

			<h2 class="font-[var(--font-display)] text-lg font-bold">
				Upload Multi-Photo Batch (Direct Signed ImageKit)
			</h2>

			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Batch Title *</span>
					<input
						name="batchTitle"
						required
						bind:value={batchTitle}
						placeholder="e.g. TechSprint 2026 Photos"
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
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
						bind:value={batchYear}
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Society</span>
					<select
						name="societyId"
						bind:value={batchSocietyId}
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					>
						{#if data.user.role !== 'society_lead'}
							<option value="">Main Student Branch</option>
						{/if}
						{#each data.societies as soc}
							{#if data.user.role !== 'society_lead' || soc.id === data.user.assignedSocietyId}
								<option value={soc.id}>[{soc.shortCode}] {soc.name}</option>
							{/if}
						{/each}
					</select>
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Link Event (Optional)</span>
					<select
						name="eventId"
						bind:value={batchEventId}
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					>
						<option value="">None</option>
						{#each data.events as ev}
							<option value={ev.id}>{ev.title}</option>
						{/each}
					</select>
				</label>
			</div>

			<ImageUploader
				folder="/ieee-cek/gallery"
				label="Select Highlight Photos (Multiple Allowed)"
				multiple={true}
				onUploaded={handleUploaded}
			/>

			{#if stagedPhotos.length > 0}
				<div class="grid gap-4 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-2 lg:grid-cols-3">
					{#each stagedPhotos as photo, idx}
						<div class="space-y-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
							<BlurImage src={photo.imageUrl} blurhash={photo.blurhash} alt={photo.title} aspectRatio="4 / 3" />
							<input
								bind:value={photo.title}
								placeholder="Photo title *"
								required
								class="w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
							/>
							<input
								bind:value={photo.caption}
								placeholder="Optional caption"
								class="w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
							/>
							<button
								type="button"
								onclick={() => removeStaged(idx)}
								class="text-xs font-medium text-red-700 hover:underline"
							>
								Remove from batch
							</button>
						</div>
					{/each}
				</div>

				<button
					type="submit"
					class="bg-[var(--ieee-blue)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
				>
					Submit Batch ({stagedPhotos.length} Photo{stagedPhotos.length > 1 ? 's' : ''})
				</button>
			{/if}
		</form>
	{/if}

	{#if editingItem && !data.readOnly}
		<form
			method="POST"
			action="?/update"
			use:enhance={() => {
				return async ({ result, update }) => {
					await update();
					if (result.type === 'success') editingItem = null;
				};
			}}
			class="space-y-3 border border-[var(--ieee-blue)] bg-[var(--bg-surface)] p-5"
		>
			<input type="hidden" name="id" value={editingItem.id} />
			<div class="flex items-center justify-between">
				<h2 class="font-[var(--font-display)] text-base font-bold">
					Edit Photo ({editingItem.approvalStatus === 'approved' ? 'Non-Destructive Patch' : 'Direct Update'})
				</h2>
				<button type="button" onclick={() => (editingItem = null)} class="text-xs text-[var(--text-muted)]">
					Cancel
				</button>
			</div>
			<div class="grid gap-3 sm:grid-cols-3">
				<input name="title" required bind:value={editTitle} class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				<input name="caption" bind:value={editCaption} placeholder="Caption" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				<input name="year" type="number" required bind:value={editYear} class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				<input type="hidden" name="societyId" value={editSocietyId} />
				<input type="hidden" name="eventId" value={editEventId} />
			</div>
			<button type="submit" class="bg-[var(--ieee-blue)] px-4 py-2 text-xs font-semibold text-white">
				Save Photo Edit
			</button>
		</form>
	{/if}

	<!-- Existing Photos -->
	<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
		<h2 class="font-[var(--font-display)] text-lg font-bold">Gallery Items ({data.items.length})</h2>
		{#if data.items.length === 0}
			<p class="mt-3 text-sm text-[var(--text-muted)]">No gallery photos uploaded yet.</p>
		{:else}
			<div class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each data.items as item}
					<article class="flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
						<div>
							<BlurImage src={item.imageUrl} blurhash={item.blurhash} alt={item.title} aspectRatio="4 / 3" />
							<div class="mt-2.5 flex items-center justify-between gap-2">
								<span class="truncate text-sm font-semibold">{item.title}</span>
								<span class="border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono text-[10px] uppercase">
									{item.approvalStatus}
								</span>
							</div>
							{#if item.caption}
								<p class="mt-1 text-xs text-[var(--text-muted)]">{item.caption}</p>
							{/if}
						</div>

						{#if !data.readOnly}
							<div class="mt-3 flex items-center gap-2 border-t border-[var(--border-hairline)] pt-2.5">
								<button
									type="button"
									onclick={() => openEdit(item)}
									class="inline-flex items-center gap-1 border border-[var(--border-hairline)] px-2.5 py-1 text-xs hover:border-[var(--ieee-blue)]"
								>
									<Edit3 class="h-3 w-3" aria-hidden="true" />
									Edit
								</button>
								{#if item.approvalStatus !== 'approved' || data.user.role === 'super_admin'}
									<form method="POST" action="?/delete" use:enhance>
										<input type="hidden" name="id" value={item.id} />
										<button
											type="submit"
											class="inline-flex items-center gap-1 border border-red-300 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
										>
											<Trash2 class="h-3 w-3" aria-hidden="true" />
											Delete
										</button>
									</form>
								{/if}
							</div>
						{/if}
					</article>
				{/each}
			</div>
		{/if}
	</div>
</section>
