<script lang="ts">
	import BlurImage from '$lib/components/layout/BlurImage.svelte';

	let {
		kind,
		before,
		after
	}: {
		kind: 'new_or_resubmitted' | 'staged_edit';
		before: Record<string, unknown>;
		after: Record<string, unknown>;
	} = $props();

	const DISPLAY_LABELS: Record<string, string> = {
		title: 'Title',
		name: 'Name',
		slug: 'Slug',
		role: 'Role / Position',
		summary: 'Summary',
		contentMarkdown: 'Event Details (Markdown)',
		storyMarkdown: 'Full Story (Markdown)',
		societyId: 'Society ID',
		termYearId: 'Term Year ID',
		mode: 'Mode',
		feeInr: 'Fee (INR)',
		startDate: 'Start Date',
		endDate: 'End Date',
		timeLabel: 'Time Label',
		venue: 'Venue',
		registrationUrl: 'Registration URL',
		coverImageUrl: 'Cover Image',
		imageUrl: 'Image',
		isFeatured: 'Featured',
		showInMemoryLane: 'Memory Lane',
		year: 'Year',
		caption: 'Caption',
		targetUrl: 'Target URL',
		isProtectedOrigin: 'Protected Origin',
		linkedinUrl: 'LinkedIn',
		githubUrl: 'GitHub',
		portfolioUrl: 'Portfolio',
		sortOrder: 'Sort Order',
		tagsCsv: 'Tags'
	};

	const HIDDEN_KEYS = new Set(['id', 'approvalStatus', 'blurhash', 'coverBlurhash']);

	const entries = $derived(
		Object.entries(after).filter(([key]) => !HIDDEN_KEYS.has(key))
	);

	function formatValue(key: string, val: unknown): string {
		if (val === null || val === undefined || val === '') return '—';
		if (typeof val === 'boolean') return val ? 'Yes' : 'No';
		if (key === 'feeInr' && typeof val === 'number') return val === 0 ? 'Free (₹0)' : `₹${val}`;
		if ((key === 'startDate' || key === 'endDate') && typeof val === 'string') {
			const d = new Date(val);
			return Number.isNaN(d.getTime()) ? val : d.toLocaleString();
		}
		return String(val);
	}

	function isImageKey(key: string): boolean {
		return key === 'coverImageUrl' || key === 'imageUrl';
	}
</script>

{#if entries.length === 0}
	<p class="font-mono text-xs text-[var(--text-muted)]">No field differences found.</p>
{:else if kind === 'staged_edit'}
	<div class="space-y-3">
		{#each entries as [key, nextVal]}
			{@const prevVal = before[key]}
			<div class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
				<div class="border-b border-[var(--border-hairline)] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase text-[var(--ieee-blue)]">
					{DISPLAY_LABELS[key] ?? key}
				</div>
				<div class="grid divide-y divide-[var(--border-hairline)] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
					<div class="bg-red-50/60 p-3 dark:bg-red-950/20">
						<span class="font-mono text-[10px] font-semibold uppercase text-red-700 dark:text-red-300">
							- Live (Before)
						</span>
						{#if isImageKey(key) && typeof prevVal === 'string' && prevVal}
							<div class="mt-2 max-w-44">
								<BlurImage src={prevVal} alt="Previous asset" aspectRatio="16 / 9" />
							</div>
						{/if}
						<p class="mt-1 break-words whitespace-pre-wrap text-xs text-[var(--ieee-navy)]">
							{formatValue(key, prevVal)}
						</p>
					</div>

					<div class="bg-emerald-50/70 p-3 dark:bg-emerald-950/20">
						<span class="font-mono text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
							+ Proposed (After)
						</span>
						{#if isImageKey(key) && typeof nextVal === 'string' && nextVal}
							<div class="mt-2 max-w-44">
								<BlurImage src={nextVal} alt="Proposed asset" aspectRatio="16 / 9" />
							</div>
						{/if}
						<p class="mt-1 break-words whitespace-pre-wrap text-xs text-[var(--ieee-navy)]">
							{formatValue(key, nextVal)}
						</p>
					</div>
				</div>
			</div>
		{/each}
	</div>
{:else}
	<dl class="grid gap-3 sm:grid-cols-2">
		{#each entries as [key, val]}
			{#if val !== null && val !== undefined && val !== ''}
				<div class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
					<dt class="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
						{DISPLAY_LABELS[key] ?? key}
					</dt>
					{#if isImageKey(key) && typeof val === 'string'}
						<dd class="mt-2 max-w-52">
							<BlurImage src={val} alt="Submitted preview" aspectRatio="16 / 9" />
						</dd>
					{:else}
						<dd class="mt-1 break-words whitespace-pre-wrap text-xs text-[var(--ieee-navy)]">
							{formatValue(key, val)}
						</dd>
					{/if}
				</div>
			{/if}
		{/each}
	</dl>
{/if}
