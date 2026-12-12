<script lang="ts">
	import { enhance } from '$app/forms';
	import { Edit3, Plus, ShieldAlert, Trash2, UserPlus } from 'lucide-svelte';
	import ImageUploader from '$lib/components/admin/ImageUploader.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let editingId = $state('');
	let name = $state('');
	let role = $state('');
	let department = $state('');
	let email = $state('');
	let message = $state('');
	let imageUrl = $state('');
	let blurhash = $state('');
	let sortOrder = $state(1);
	let isActive = $state(true);

	function resetForm() {
		editingId = '';
		name = '';
		role = '';
		department = '';
		email = '';
		message = '';
		imageUrl = '';
		blurhash = '';
		sortOrder = data.facultyList.length + 1;
		isActive = true;
	}

	function startEdit(fac: (typeof data.facultyList)[number]) {
		editingId = fac.id;
		name = fac.name;
		role = fac.role;
		department = fac.department;
		email = fac.email ?? '';
		message = fac.message ?? '';
		imageUrl = fac.imageUrl ?? '';
		blurhash = fac.blurhash ?? '';
		sortOrder = fac.sortOrder;
		isActive = fac.isActive;
	}
</script>

<svelte:head>
	<title>Faculty Tab Admin — IEEE SB CE KGR</title>
</svelte:head>

<section class="space-y-8">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<p class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
				[ TAB 06 // FACULTY ADVISORS — EXEMPT FROM QUEUE ]
			</p>
			<h1 class="mt-1 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
				Faculty Advisors &amp; Approver Invites
			</h1>
		</div>
		{#if editingId && !data.readOnly}
			<button
				type="button"
				onclick={resetForm}
				class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium"
			>
				<Plus class="h-3.5 w-3.5" aria-hidden="true" />
				New Faculty Profile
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
			<input type="hidden" name="imageUrl" value={imageUrl} />
			<input type="hidden" name="blurhash" value={blurhash} />

			<div class="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
				<h2 class="font-[var(--font-display)] text-lg font-bold">
					{editingId ? 'Edit Faculty Advisor Profile' : 'Add Public Faculty Advisor Profile'}
				</h2>
				<span class="font-mono text-[11px] text-emerald-700">Publishes Immediately</span>
			</div>

			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Faculty Name *</span>
					<input name="name" required bind:value={name} placeholder="Prof. ..." class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Role / Title *</span>
					<input name="role" required bind:value={role} placeholder="Branch Counselor" class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Department *</span>
					<input name="department" required bind:value={department} placeholder="Computer Science & Engineering" class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Email</span>
					<input name="email" type="email" bind:value={email} class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
				<label class="block text-xs">
					<span class="font-mono uppercase text-[var(--text-muted)]">Sort Order</span>
					<input name="sortOrder" type="number" min="0" bind:value={sortOrder} class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				</label>
				<label class="mt-5 inline-flex items-center gap-2 text-xs">
					<input type="checkbox" name="isActive" bind:checked={isActive} />
					<span>Active on Public Execom Directory</span>
				</label>
			</div>

			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Counselor / Advisor Message</span>
				<textarea name="message" rows={3} bind:value={message} class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"></textarea>
			</label>

			<div class="max-w-sm">
				<ImageUploader
					folder="/ieee-cek/faculty"
					label="Faculty Portrait"
					aspectRatio="1 / 1"
					bind:imageUrl
					bind:blurhash
				/>
			</div>

			<button type="submit" class="bg-[var(--ieee-blue)] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white">
				{editingId ? 'Save Faculty Profile' : 'Publish Faculty Profile'}
			</button>
		</form>

		<!-- Invite Faculty Approver Login Account -->
		<form
			method="POST"
			action="?/inviteFaculty"
			use:enhance
			class="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
		>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex items-center gap-2">
					<UserPlus class="h-4 w-4 text-[var(--ieee-blue)]" aria-hidden="true" />
					<h2 class="font-[var(--font-display)] text-lg font-bold">
						Invite New Faculty Approver Account
					</h2>
				</div>
				<span class="inline-flex items-center gap-1 font-mono text-[11px] text-amber-800">
					<ShieldAlert class="h-3.5 w-3.5" aria-hidden="true" />
					Alerts Super-Admin via Resend
				</span>
			</div>

			<div class="grid gap-3 sm:grid-cols-3">
				<input name="name" required placeholder="Faculty Full Name" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				<input name="email" type="email" required placeholder="counselor@ce-kgr.org" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				<input name="password" type="password" required minlength={8} placeholder="Temporary Password" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
			</div>

			<button type="submit" class="border border-[var(--ieee-blue)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--ieee-blue)] hover:bg-[var(--ieee-blue-soft)]">
				Create Faculty Approver
			</button>
		</form>
	{/if}

	<div class="grid gap-6 lg:grid-cols-2">
		<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
			<h2 class="font-[var(--font-display)] text-lg font-bold">
				Public Faculty Profiles ({data.facultyList.length})
			</h2>
			{#if data.facultyList.length === 0}
				<p class="mt-3 text-sm text-[var(--text-muted)]">No faculty profiles added yet.</p>
			{:else}
				<div class="mt-4 divide-y divide-[var(--border-hairline)]">
					{#each data.facultyList as fac}
						<div class="flex items-center justify-between gap-3 py-3">
							<div>
								<p class="font-semibold">
									{fac.name}
									{#if !fac.isActive}
										<span class="ml-1 font-mono text-[10px] text-[var(--text-muted)]">[INACTIVE]</span>
									{/if}
								</p>
								<p class="font-mono text-xs text-[var(--text-muted)]">
									{fac.role} • {fac.department}
								</p>
							</div>
							{#if !data.readOnly}
								<div class="flex items-center gap-2">
									<button
										type="button"
										onclick={() => startEdit(fac)}
										class="inline-flex items-center gap-1 border border-[var(--border-hairline)] px-2.5 py-1 text-xs"
									>
										<Edit3 class="h-3 w-3" aria-hidden="true" />
										Edit
									</button>
									<form method="POST" action="?/delete" use:enhance>
										<input type="hidden" name="id" value={fac.id} />
										<button type="submit" class="inline-flex items-center gap-1 border border-red-300 px-2.5 py-1 text-xs text-red-700">
											<Trash2 class="h-3 w-3" aria-hidden="true" />
										</button>
									</form>
								</div>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
			<h2 class="font-[var(--font-display)] text-lg font-bold">
				Faculty Approver Accounts ({data.facultyAccounts.length})
			</h2>
			{#if data.facultyAccounts.length === 0}
				<p class="mt-3 text-sm text-[var(--text-muted)]">No faculty login accounts invited yet.</p>
			{:else}
				<ul class="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
					{#each data.facultyAccounts as acc}
						<li class="py-2.5">
							<p class="font-medium">{acc.name}</p>
							<p class="font-mono text-xs text-[var(--text-muted)]">{acc.email}</p>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</div>
</section>
