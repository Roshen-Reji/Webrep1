<script lang="ts">
	import { enhance } from '$app/forms';
	import { Edit3, Plus, Trash2, Users } from 'lucide-svelte';
	import ImageUploader from '$lib/components/admin/ImageUploader.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let editingId = $state('');
	let name = $state('');
	let role = $state('');
	let societyId = $state('');
	let termYearId = $state('');
	let imageUrl = $state('');
	let blurhash = $state('');
	let linkedinUrl = $state('');
	let githubUrl = $state('');
	let portfolioUrl = $state('');
	let sortOrder = $state(1);

	interface BulkRow {
		name: string;
		role: string;
		societyId: string;
		sortOrder: number;
		linkedinUrl: string;
		githubUrl: string;
		imageUrl: string;
		blurhash: string;
	}

	let batchTitle = $state('');
	let batchTermYearId = $state('');
	let bulkRows: BulkRow[] = $state([]);

	$effect(() => {
		const defaultYear = data.years.find((y) => y.isCurrent)?.id ?? data.years[0]?.id ?? '';
		const defaultSoc = data.user.assignedSocietyId ?? data.societies[0]?.id ?? '';
		if (!termYearId && defaultYear) termYearId = defaultYear;
		if (!batchTermYearId && defaultYear) batchTermYearId = defaultYear;
		if (!societyId && defaultSoc) societyId = defaultSoc;
		if (bulkRows.length === 0) {
			bulkRows = [
				{
					name: '',
					role: '',
					societyId: defaultSoc,
					sortOrder: 1,
					linkedinUrl: '',
					githubUrl: '',
					imageUrl: '',
					blurhash: ''
				}
			];
		}
	});

	function resetForm() {
		editingId = '';
		name = '';
		role = '';
		societyId = data.user.assignedSocietyId ?? data.societies[0]?.id ?? '';
		termYearId = data.years.find((y) => y.isCurrent)?.id ?? data.years[0]?.id ?? '';
		imageUrl = '';
		blurhash = '';
		linkedinUrl = '';
		githubUrl = '';
		portfolioUrl = '';
		sortOrder = data.members.length + 1;
	}

	function startEdit(m: (typeof data.members)[number]) {
		editingId = m.id;
		name = m.name;
		role = m.role;
		societyId = m.societyId ?? '';
		termYearId = m.termYearId;
		imageUrl = m.imageUrl ?? '';
		blurhash = m.blurhash ?? '';
		linkedinUrl = m.linkedinUrl ?? '';
		githubUrl = m.githubUrl ?? '';
		portfolioUrl = m.portfolioUrl ?? '';
		sortOrder = m.sortOrder;
	}

	function addBulkRow() {
		const defaultSoc = data.user.assignedSocietyId ?? data.societies[0]?.id ?? '';
		bulkRows = [
			...bulkRows,
			{
				name: '',
				role: '',
				societyId: defaultSoc,
				sortOrder: bulkRows.length + 1,
				linkedinUrl: '',
				githubUrl: '',
				imageUrl: '',
				blurhash: ''
			}
		];
	}

	function removeBulkRow(idx: number) {
		if (bulkRows.length <= 1) return;
		bulkRows = bulkRows.filter((_, i) => i !== idx);
	}
</script>

<svelte:head>
	<title>Execom Members Admin — IEEE SB CE KGR</title>
</svelte:head>

<section class="space-y-8">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<p class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
				[ TAB 02 // EXECOM MEMBERS ]
			</p>
			<h1 class="mt-1 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
				Executive Committee Directory
			</h1>
		</div>
		{#if editingId && !data.readOnly}
			<button
				type="button"
				onclick={resetForm}
				class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium"
			>
				<Plus class="h-3.5 w-3.5" aria-hidden="true" />
				New Member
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
		<!-- Single Member Form -->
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
			<input type="hidden" name="imageUrl" value={imageUrl} />
			<input type="hidden" name="blurhash" value={blurhash} />

			<h2 class="font-[var(--font-display)] text-lg font-bold">
				{editingId ? 'Edit Member' : 'Add Single Execom Member'}
			</h2>

			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Full Name *</span>
					<input name="name" required bind:value={name} class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Position / Role *</span>
					<input name="role" required bind:value={role} placeholder="Chair / Webmaster" class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Term Year *</span>
					<select name="termYearId" required bind:value={termYearId} class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm">
						{#each data.years as yr}
							<option value={yr.id}>{yr.label}{yr.isCurrent ? ' (Current)' : ''}</option>
						{/each}
					</select>
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Society</span>
					<select name="societyId" bind:value={societyId} class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm">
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
					<span class="font-mono uppercase text-[var(--text-muted)]">Sort Order</span>
					<input name="sortOrder" type="number" min="0" bind:value={sortOrder} class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">LinkedIn URL</span>
					<input name="linkedinUrl" type="url" bind:value={linkedinUrl} class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">GitHub URL</span>
					<input name="githubUrl" type="url" bind:value={githubUrl} class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Portfolio URL</span>
					<input name="portfolioUrl" type="url" bind:value={portfolioUrl} class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
			</div>

			<div class="max-w-sm">
				<ImageUploader
					folder="/ieee-cek/members"
					label="Portrait Photo"
					aspectRatio="1 / 1"
					bind:imageUrl
					bind:blurhash
				/>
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
				<button type="submit" class="bg-[var(--ieee-blue)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white">
					{editingId ? 'Submit Edit' : 'Submit Member'}
				</button>
			</div>
		</form>

		<!-- Bulk Multi-Row Execom Batch Add -->
		<form
			method="POST"
			action="?/bulkCreate"
			use:enhance={() => {
				return async ({ result, update }) => {
					await update();
					if (result.type === 'success') {
						batchTitle = '';
						const defaultSoc = data.user.assignedSocietyId ?? data.societies[0]?.id ?? '';
						bulkRows = [
							{
								name: '',
								role: '',
								societyId: defaultSoc,
								sortOrder: 1,
								linkedinUrl: '',
								githubUrl: '',
								imageUrl: '',
								blurhash: ''
							}
						];
					}
				};
			}}
			class="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
		>
			<input type="hidden" name="rowsJson" value={JSON.stringify(bulkRows)} />

			<div class="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
				<div class="flex items-center gap-2">
					<Users class="h-4 w-4 text-[var(--ieee-blue)]" aria-hidden="true" />
					<h2 class="font-[var(--font-display)] text-lg font-bold">
						Bulk Execom Cohort Upload (One-Tap Approval Batch)
					</h2>
				</div>
				<button
					type="button"
					onclick={addBulkRow}
					class="inline-flex items-center gap-1 border border-[var(--ieee-blue)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--ieee-blue)]"
				>
					<Plus class="h-3.5 w-3.5" aria-hidden="true" />
					Add Row
				</button>
			</div>

			<div class="grid gap-3 sm:grid-cols-2">
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Batch Title *</span>
					<input
						name="batchTitle"
						required
						bind:value={batchTitle}
						placeholder="e.g. 2026-27 Main Execom Roster"
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					/>
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Term Year *</span>
					<select
						name="termYearId"
						required
						bind:value={batchTermYearId}
						class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
					>
						{#each data.years as yr}
							<option value={yr.id}>{yr.label}</option>
						{/each}
					</select>
				</label>
			</div>

			<div class="space-y-2.5">
				{#each bulkRows as row, idx}
					<div class="grid items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 sm:grid-cols-6">
						<input
							placeholder="Name *"
							bind:value={row.name}
							required
							class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
						/>
						<input
							placeholder="Role *"
							bind:value={row.role}
							required
							class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
						/>
						<select
							bind:value={row.societyId}
							class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
						>
							{#if data.user.role !== 'society_lead'}
								<option value="">Main SB</option>
							{/if}
							{#each data.societies as soc}
								{#if data.user.role !== 'society_lead' || soc.id === data.user.assignedSocietyId}
									<option value={soc.id}>{soc.shortCode}</option>
								{/if}
							{/each}
						</select>
						<input
							placeholder="LinkedIn URL"
							bind:value={row.linkedinUrl}
							class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
						/>
						<input
							type="number"
							min="0"
							placeholder="Order"
							bind:value={row.sortOrder}
							class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
						/>
						<button
							type="button"
							onclick={() => removeBulkRow(idx)}
							disabled={bulkRows.length <= 1}
							class="inline-flex items-center justify-center border border-red-300 px-2.5 py-1.5 text-xs text-red-700 disabled:opacity-40"
						>
							Remove
						</button>
					</div>
				{/each}
			</div>

			<button
				type="submit"
				class="bg-[var(--ieee-blue)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
			>
				Submit Batch ({bulkRows.length} Member{bulkRows.length > 1 ? 's' : ''})
			</button>
		</form>
	{/if}

	<!-- Members Table -->
	<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
		<h2 class="font-[var(--font-display)] text-lg font-bold">Execom Records ({data.members.length})</h2>
		{#if data.members.length === 0}
			<p class="mt-3 text-sm text-[var(--text-muted)]">No members added yet.</p>
		{:else}
			<div class="mt-4 divide-y divide-[var(--border-hairline)]">
				{#each data.members as mem}
					<div class="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
						<div>
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-semibold">{mem.name}</span>
								<span class="font-mono text-xs text-[var(--ieee-blue)]">{mem.role}</span>
								<span class="border border-[var(--border-hairline)] px-2 py-0.5 font-mono text-[10px] uppercase">
									{mem.approvalStatus}
								</span>
								{#if mem.pendingPatch}
									<span class="border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] uppercase text-amber-900">
										Staged Edit
									</span>
								{/if}
							</div>
							<p class="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
								Order #{mem.sortOrder} {mem.batchId ? `• Batch ${mem.batchId}` : ''}
							</p>
						</div>

						{#if !data.readOnly}
							<div class="flex items-center gap-2">
								<button
									type="button"
									onclick={() => startEdit(mem)}
									class="inline-flex items-center gap-1 border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium hover:border-[var(--ieee-blue)]"
								>
									<Edit3 class="h-3.5 w-3.5" aria-hidden="true" />
									Edit
								</button>
								{#if mem.approvalStatus !== 'approved' || data.user.role === 'super_admin'}
									<form method="POST" action="?/delete" use:enhance>
										<input type="hidden" name="id" value={mem.id} />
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
