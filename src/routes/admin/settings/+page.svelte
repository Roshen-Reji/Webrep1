<script lang="ts">
	import { enhance } from '$app/forms';
	import ImageUploader from '$lib/components/admin/ImageUploader.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let newSocietyBgUrl = $state('');
	let societyBgOverrides = $state<Record<string, string>>({});
</script>

<svelte:head>
	<title>Super-Admin Settings — IEEE SB CE KGR</title>
</svelte:head>

<section class="space-y-8">
	<div>
		<p class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
			[ SETTINGS // SUPER-ADMIN ONLY ]
		</p>
		<h1 class="mt-1 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
			Site Settings, Users &amp; Audit Logs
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

	<!-- 1. Site Settings & Baselines -->
	<form
		method="POST"
		action="?/updateSettings"
		use:enhance
		class="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
	>
		<h2 class="font-[var(--font-display)] text-lg font-bold">Branch Identity &amp; Counter Baselines</h2>
		<div class="grid gap-4 sm:grid-cols-2">
			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Branch Name</span>
				<input
					name="branchName"
					required
					value={data.settings?.branchName ?? 'IEEE SB CE KGR'}
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				/>
			</label>
			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Founding Year</span>
				<input
					name="foundingYear"
					type="number"
					required
					value={data.settings?.foundingYear ?? 2015}
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				/>
			</label>
			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Join IEEE Portal URL</span>
				<input
					name="joinIeeeUrl"
					type="url"
					required
					value={data.settings?.joinIeeeUrl ?? 'https://www.ieee.org/membership/join/index.html'}
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				/>
			</label>
			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Contact Email</span>
				<input
					name="contactEmail"
					type="email"
					required
					value={data.settings?.contactEmail ?? 'sb.cek@ieee.org'}
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				/>
			</label>
			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Baseline Members</span>
				<input
					name="baselineMembers"
					type="number"
					min="0"
					required
					value={data.settings?.baselineMembers ?? 200}
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				/>
			</label>
			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Baseline Events</span>
				<input
					name="baselineEvents"
					type="number"
					min="0"
					required
					value={data.settings?.baselineEvents ?? 50}
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				/>
			</label>
			<label class="block text-xs">
				<span class="font-mono uppercase text-[var(--text-muted)]">Baseline Awards</span>
				<input
					name="baselineAwards"
					type="number"
					min="0"
					required
					value={data.settings?.baselineAwards ?? 15}
					class="mt-1 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
				/>
			</label>
		</div>
		<button
			type="submit"
			class="bg-[var(--ieee-blue)] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white"
		>
			Save Settings
		</button>
	</form>

	<!-- 2. Societies & Committee Years -->
	<div class="grid gap-6 lg:grid-cols-2">
		<form
			method="POST"
			action="?/createSociety"
			use:enhance
			class="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
		>
			<h2 class="font-[var(--font-display)] text-base font-bold">Add Society / Affinity Group</h2>
			<div class="grid gap-3 sm:grid-cols-2">
				<input name="name" required placeholder="IEEE PES SBC CEK" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				<input name="slug" required placeholder="pes" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				<input name="shortCode" required placeholder="PES" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				<input name="accentColor" required value="#00629B" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
				<select name="pyramidTier" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm">
					<option value="1">Tier 1 — Foundational Wide</option>
					<option value="2">Tier 2 — Technical Track</option>
					<option value="3">Tier 3 — Specialized Base</option>
				</select>
				<select name="bgStyle" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm">
					<option value="dot_matrix">BG: Dot-Matrix Canvas</option>
					<option value="svg_blueprint">BG: Engineering SVG Blueprint</option>
					<option value="image">BG: ImageKit Cover Photo</option>
				</select>
			</div>
			<input type="hidden" name="bgImageUrl" value={newSocietyBgUrl} />
			<ImageUploader
				folder="/ieee-cek/societies"
				label="Optional Society Band Cover Image (for Image BG mode)"
				bind:imageUrl={newSocietyBgUrl}
			/>
			<textarea name="description" rows={2} placeholder="Chapter summary..." class="w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"></textarea>
			<button type="submit" class="border border-[var(--ieee-blue)] px-4 py-2 text-xs font-semibold text-[var(--ieee-blue)]">
				Add Society
			</button>
		</form>

		<div class="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
			<form method="POST" action="?/createYear" use:enhance class="space-y-3">
				<h2 class="font-[var(--font-display)] text-base font-bold">Execom Term Years</h2>
				<div class="flex flex-wrap gap-2">
					<input name="label" required placeholder="2027-28" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
					<label class="inline-flex items-center gap-1.5 text-xs">
						<input type="checkbox" name="isCurrent" /> Set Current
					</label>
					<button type="submit" class="border border-[var(--ieee-blue)] px-4 py-2 text-xs font-semibold text-[var(--ieee-blue)]">
						Add Term
					</button>
				</div>
			</form>

			<div class="flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-3">
				{#each data.years as yr}
					<form method="POST" action="?/setCurrentYear" use:enhance>
						<input type="hidden" name="yearId" value={yr.id} />
						<button
							type="submit"
							class={`border px-3 py-1 font-mono text-xs ${
								yr.isCurrent
									? 'border-[var(--ieee-blue)] bg-[var(--ieee-blue)] text-white'
									: 'border-[var(--border-hairline)] text-[var(--ieee-navy)]'
							}`}
						>
							{yr.label} {yr.isCurrent ? '● CURRENT' : ''}
						</button>
					</form>
				{/each}
			</div>
		</div>
	</div>

	<!-- 2b. Existing Societies Pyramid & Background Editor -->
	{#if data.societies.length > 0}
		<div class="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
			<h2 class="font-[var(--font-display)] text-lg font-bold">
				Societies Pyramid &amp; Band Backgrounds (/societies)
			</h2>
			<div class="grid gap-4 lg:grid-cols-2">
				{#each data.societies as soc (soc.id)}
					{@const resolvedBg = societyBgOverrides[soc.id] ?? soc.bgImageUrl ?? ''}
					<form
						method="POST"
						action="?/updateSociety"
						use:enhance
						class="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
					>
						<input type="hidden" name="id" value={soc.id} />
						<input type="hidden" name="slug" value={soc.slug} />
						<input type="hidden" name="bgImageUrl" value={resolvedBg} />
						<div class="grid gap-2 sm:grid-cols-3">
							<input name="name" value={soc.name} required class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs sm:col-span-2" />
							<input name="shortCode" value={soc.shortCode} required class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs" />
							<input name="accentColor" value={soc.accentColor} required class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs" />
							<select name="pyramidTier" value={String(soc.pyramidTier)} class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs">
								<option value="1">Tier 1 (Wide)</option>
								<option value="2">Tier 2 (Mid)</option>
								<option value="3">Tier 3 (Apex)</option>
							</select>
							<select name="bgStyle" value={soc.bgStyle} class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs">
								<option value="dot_matrix">Dot-Matrix</option>
								<option value="svg_blueprint">SVG Blueprint</option>
								<option value="image">ImageKit Photo</option>
							</select>
						</div>
						<input name="sortOrder" type="hidden" value={soc.sortOrder} />
						<textarea name="description" rows={2} value={soc.description ?? ''} class="w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"></textarea>
						<ImageUploader
							folder="/ieee-cek/societies"
							label={`Upload ${soc.shortCode} Cover Photo`}
							imageUrl={resolvedBg}
							onUploaded={(items) => {
								if (items[0]) societyBgOverrides[soc.id] = items[0].url;
							}}
						/>
						<button type="submit" class="bg-[var(--ieee-blue)] px-3.5 py-1.5 text-xs font-semibold text-white">
							Save {soc.shortCode} Band
						</button>
					</form>
				{/each}
			</div>
		</div>
	{/if}

	<!-- 3. Invite User Accounts -->
	<div class="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
		<h2 class="font-[var(--font-display)] text-lg font-bold">Invite Staff &amp; Role Management</h2>
		<form method="POST" action="?/createUser" use:enhance class="grid gap-3 sm:grid-cols-5">
			<input name="name" required placeholder="Full Name" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
			<input name="email" type="email" required placeholder="email@ieee.org" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
			<input name="password" type="password" required minlength={8} placeholder="Temp Password" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm" />
			<select name="role" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm">
				<option value="webmaster">webmaster</option>
				<option value="chair">chair</option>
				<option value="society_lead">society_lead</option>
				<option value="faculty">faculty</option>
				<option value="super_admin">super_admin</option>
			</select>
			<select name="assignedSocietyId" class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm">
				<option value="">No scoped society</option>
				{#each data.societies as soc}
					<option value={soc.id}>{soc.shortCode} — {soc.name}</option>
				{/each}
			</select>
			<div class="sm:col-span-5">
				<button type="submit" class="bg-[var(--ieee-blue)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white">
					Create Invited Account
				</button>
			</div>
		</form>

		<div class="overflow-x-auto border-t border-[var(--border-hairline)] pt-4">
			<table class="w-full text-left text-xs">
				<thead>
					<tr class="border-b border-[var(--border-hairline)] font-mono uppercase text-[var(--text-muted)]">
						<th class="py-2 pr-4">Name</th>
						<th class="py-2 pr-4">Email</th>
						<th class="py-2 pr-4">Role &amp; Scope</th>
						<th class="py-2">Update</th>
					</tr>
				</thead>
				<tbody>
					{#each data.users as u}
						<tr class="border-b border-[var(--border-hairline)]">
							<td class="py-2.5 pr-4 font-medium">{u.name}</td>
							<td class="py-2.5 pr-4 font-mono">{u.email}</td>
							<td class="py-2.5 pr-4" colspan="2">
								<form method="POST" action="?/updateUserRole" use:enhance class="flex flex-wrap items-center gap-2">
									<input type="hidden" name="userId" value={u.id} />
									<select name="role" value={u.role} class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-xs">
										<option value="super_admin">super_admin</option>
										<option value="faculty">faculty</option>
										<option value="webmaster">webmaster</option>
										<option value="chair">chair</option>
										<option value="society_lead">society_lead</option>
									</select>
									<select name="assignedSocietyId" value={u.assignedSocietyId ?? ''} class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-xs">
										<option value="">All / None</option>
										{#each data.societies as soc}
											<option value={soc.id}>{soc.shortCode}</option>
										{/each}
									</select>
									<button type="submit" class="border border-[var(--border-hairline)] px-2.5 py-1 font-mono text-[11px] hover:border-[var(--ieee-blue)]">
										Save
									</button>
								</form>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>

	<!-- 2b. Existing Societies Pyramid & Background Editor -->
	{#if data.societies.length > 0}
		<div class="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
			<h2 class="font-[var(--font-display)] text-lg font-bold">
				Societies Pyramid &amp; Band Backgrounds (/societies)
			</h2>
			<div class="grid gap-4 lg:grid-cols-2">
				{#each data.societies as soc (soc.id)}
					{@const resolvedBg = societyBgOverrides[soc.id] ?? soc.bgImageUrl ?? ''}
					<form
						method="POST"
						action="?/updateSociety"
						use:enhance
						class="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
					>
						<input type="hidden" name="id" value={soc.id} />
						<input type="hidden" name="slug" value={soc.slug} />
						<input type="hidden" name="bgImageUrl" value={resolvedBg} />
						<div class="grid gap-2 sm:grid-cols-3">
							<input name="name" value={soc.name} required class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs sm:col-span-2" />
							<input name="shortCode" value={soc.shortCode} required class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs" />
							<input name="accentColor" value={soc.accentColor} required class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs" />
							<select name="pyramidTier" value={String(soc.pyramidTier)} class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs">
								<option value="1">Tier 1 (Wide)</option>
								<option value="2">Tier 2 (Mid)</option>
								<option value="3">Tier 3 (Apex)</option>
							</select>
							<select name="bgStyle" value={soc.bgStyle} class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs">
								<option value="dot_matrix">Dot-Matrix</option>
								<option value="svg_blueprint">SVG Blueprint</option>
								<option value="image">ImageKit Photo</option>
							</select>
						</div>
						<input name="sortOrder" type="hidden" value={soc.sortOrder} />
						<textarea name="description" rows={2} value={soc.description ?? ''} class="w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"></textarea>
						<ImageUploader
							folder="/ieee-cek/societies"
							label={`Upload ${soc.shortCode} Cover Photo`}
							imageUrl={resolvedBg}
							onUploaded={(items) => {
								if (items[0]) societyBgOverrides[soc.id] = items[0].url;
							}}
						/>
						<button type="submit" class="bg-[var(--ieee-blue)] px-3.5 py-1.5 text-xs font-semibold text-white">
							Save {soc.shortCode} Band
						</button>
					</form>
				{/each}
			</div>
		</div>
	{/if}

	<!-- 4. Recent Audit Logs -->
	<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
		<h2 class="font-[var(--font-display)] text-lg font-bold">Immutable Approval Audit Logs</h2>
		{#if data.logs.length === 0}
			<p class="mt-2 text-xs text-[var(--text-muted)]">No approval audit events recorded yet.</p>
		{:else}
			<div class="mt-3 overflow-x-auto">
				<table class="w-full text-left text-xs">
					<thead>
						<tr class="border-b border-[var(--border-hairline)] font-mono uppercase text-[var(--text-muted)]">
							<th class="py-2 pr-4">When</th>
							<th class="py-2 pr-4">Entity</th>
							<th class="py-2 pr-4">Action</th>
							<th class="py-2">Note</th>
						</tr>
					</thead>
					<tbody>
						{#each data.logs as entry}
							<tr class="border-b border-[var(--border-hairline)]">
								<td class="py-2 pr-4 font-mono">{new Date(entry.createdAt).toLocaleString()}</td>
								<td class="py-2 pr-4 font-mono">{entry.entityType}:{entry.entityId}</td>
								<td class="py-2 pr-4 font-mono uppercase">{entry.action}</td>
								<td class="py-2">{entry.note ?? '—'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</div>
</section>
