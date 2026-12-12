<script lang="ts">
	import { ArrowDown, ArrowRight, Layers, Sparkles } from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import DotMatrixCanvas from '$lib/components/tactile/DotMatrixCanvas.svelte';
	import type { SocietyShowcaseItem } from '$lib/server/public-data';

	let {
		societies = [],
		termLabel = null
	}: {
		societies: SocietyShowcaseItem[];
		termLabel?: string | null;
	} = $props();

	const TIER_META: Record<number, { label: string; desktopWidth: string; mobileWidth: string }> = {
		1: { label: 'FOUNDATIONAL CORE // TIER 01', desktopWidth: 'md:max-w-6xl', mobileWidth: 'w-full' },
		2: { label: 'TECHNICAL TRACKS // TIER 02', desktopWidth: 'md:max-w-4xl', mobileWidth: 'w-[94%]' },
		3: { label: 'SPECIALIZED UNITS // TIER 03', desktopWidth: 'md:max-w-2xl', mobileWidth: 'w-[88%]' }
	};

	const groupedTiers = $derived.by(() => {
		const map = new Map<number, SocietyShowcaseItem[]>();
		for (const soc of societies) {
			const t = Math.min(3, Math.max(1, soc.pyramidTier || 1));
			const list = map.get(t) ?? [];
			list.push(soc);
			map.set(t, list);
		}
		return [1, 2, 3]
			.filter((tier) => (map.get(tier)?.length ?? 0) > 0)
			.map((tier) => ({
				tier,
				meta: TIER_META[tier] ?? TIER_META[1],
				items: map.get(tier) ?? []
			}));
	});

	function scrollToSociety(slug: string) {
		const el = document.getElementById(`society-${slug}`);
		if (!el) return;
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		el.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
	}
</script>

<!-- Top Interactive Inverted Pyramid Header -->
<section
	data-section-label="Ecosystem Pyramid"
	class="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-12 sm:py-16"
>
	<div class="mx-auto max-w-7xl px-4 sm:px-6">
		<div class="mx-auto max-w-3xl text-center">
			<div class="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs text-[var(--ieee-sky)]">
				<Layers class="h-3.5 w-3.5" aria-hidden="true" />
				<span>THE INVERTED ECOSYSTEM // {societies.length} UNITS</span>
			</div>
			<h1 class="mt-4 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[var(--ieee-ink)] sm:text-5xl">
				Societies &amp; Affinity Architecture
			</h1>
			<p class="mt-3 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
				Starting wide from foundational Student Branch governance down into specialized engineering
				tracks. Select any pyramid block to explore its dedicated workshop feed and leadership.
			</p>
		</div>

		<!-- Inverted Pyramid Geometry -->
		<div class="mt-10 space-y-3">
			{#each groupedTiers as tierGroup (tierGroup.tier)}
				<div class={`mx-auto ${tierGroup.meta.mobileWidth} ${tierGroup.meta.desktopWidth}`}>
					<p class="mb-1.5 text-center font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
						{tierGroup.meta.label}
					</p>
					<div
						class="grid gap-2.5"
						style:grid-template-columns={`repeat(${Math.min(tierGroup.items.length, 3)}, minmax(0, 1fr))`}
					>
						{#each tierGroup.items as soc (soc.id)}
							<button
								type="button"
								onclick={() => scrollToSociety(soc.slug)}
								class="group flex flex-col items-start justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--ieee-blue)] hover:shadow-md sm:p-5"
							>
								<div class="flex w-full items-center justify-between gap-2">
									<span
										class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-xs font-bold uppercase"
										style:color={soc.accentColor}
									>
										[{soc.shortCode}]
									</span>
									<ArrowDown
										class="h-3.5 w-3.5 text-[var(--text-muted)] transition-transform group-hover:translate-y-0.5 group-hover:text-[var(--ieee-sky)]"
										aria-hidden="true"
									/>
								</div>
								<span class="mt-3 font-[var(--font-display)] text-sm font-bold text-[var(--ieee-ink)] sm:text-base">
									{soc.name}
								</span>
								<span class="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
									{soc.eventCount} {soc.eventCount === 1 ? 'Event' : 'Events'}
								</span>
							</button>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</div>
</section>

<!-- Per-Society Custom Background Bands -->
{#each societies as soc, idx (soc.id)}
	<section
		id={`society-${soc.slug}`}
		data-section-label={soc.shortCode}
		class="relative overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] py-14 sm:py-20"
	>
		<!-- Dynamic Per-Society Background Layer -->
		{#if soc.bgStyle === 'image' && soc.bgImageUrl}
			<div class="pointer-events-none absolute inset-0 opacity-20">
				<img
					src={soc.bgImageUrl}
					alt=""
					aria-hidden="true"
					loading="lazy"
					class="h-full w-full object-cover"
				/>
			</div>
			<div
				aria-hidden="true"
				class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[var(--bg-canvas)]/95 via-[var(--bg-canvas)]/88 to-[var(--bg-canvas)]/75"
			></div>
		{:else if soc.bgStyle === 'svg_blueprint'}
			<div
				aria-hidden="true"
				class="pointer-events-none absolute inset-0 opacity-25"
				style:color={soc.accentColor}
			>
				<svg class="h-full w-full" xmlns="http://www.w3.org/2000/svg">
					<defs>
						<pattern
							id={`bp-${soc.slug}`}
							width="48"
							height="48"
							patternUnits="userSpaceOnUse"
						>
							<path d="M 48 0 L 0 0 0 48" fill="none" stroke="currentColor" stroke-width="0.6" opacity="0.45" />
							<circle cx="24" cy="24" r="1.5" fill="currentColor" opacity="0.55" />
							<path d="M 0 24 H 16 M 32 24 H 48" fill="none" stroke="currentColor" stroke-width="0.6" opacity="0.3" />
						</pattern>
					</defs>
					<rect width="100%" height="100%" fill={`url(#bp-${soc.slug})`} />
				</svg>
			</div>
		{:else}
			<div class="pointer-events-none absolute inset-0 opacity-85">
				<DotMatrixCanvas accentHex={soc.accentColor} showWatermark={false} interactive={false} />
			</div>
		{/if}

		<!-- Foreground Editorial Content -->
		<div class="relative mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:items-center">
			<div class="space-y-5 lg:col-span-8">
				<div class="flex flex-wrap items-center gap-2 font-mono text-xs">
					<span
						class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 font-bold uppercase"
						style:color={soc.accentColor}
					>
						[{soc.shortCode}]
					</span>
					<span class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 uppercase text-[var(--text-muted)]">
						TIER 0{soc.pyramidTier} // {soc.bgStyle.replace('_', ' ')}
					</span>
					<span class="inline-flex items-center gap-1 bg-[var(--ieee-blue-soft)] px-2.5 py-0.5 font-semibold text-[var(--ieee-sky)]">
						<Sparkles class="h-3 w-3" aria-hidden="true" />
						<span>{soc.eventCount} Published {soc.eventCount === 1 ? 'Event' : 'Events'}</span>
					</span>
				</div>

				<h2 class="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ieee-ink)] sm:text-4xl">
					{soc.name}
				</h2>

				<p class="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
					{soc.description ??
						`Dedicated IEEE student society delivering hands-on technical workshops and student leadership at College of Engineering Kidangoor.`}
				</p>

				<div class="flex flex-wrap items-center gap-3 pt-2">
					<a
						href={`/events?society=${encodeURIComponent(soc.slug)}`}
						class="inline-flex items-center gap-2 bg-[var(--ieee-blue)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95"
					>
						<span>Explore [{soc.shortCode}] Events</span>
						<ArrowRight class="h-4 w-4" aria-hidden="true" />
					</a>
					<a
						href="/execom"
						class="inline-flex items-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 font-mono text-xs font-semibold text-[var(--ieee-ink)] hover:border-[var(--ieee-blue)]"
					>
						View Chapter Leadership
					</a>
				</div>
			</div>

			<!-- Chapter Lead Editorial Card -->
			<div class="lg:col-span-4">
				{#if soc.lead}
					<article class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 p-4 backdrop-blur-sm">
						<div class="flex items-center gap-4">
							<div class="w-20 shrink-0 overflow-hidden border border-[var(--border-hairline)]">
								<BlurImage
									src={soc.lead.imageUrl}
									blurhash={soc.lead.blurhash}
									alt={`${soc.lead.name} — ${soc.lead.role}`}
									aspectRatio="1 / 1"
									fallbackLabel={soc.shortCode}
								/>
							</div>
							<div class="min-w-0">
								<p class="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
									CHAPTER LEAD {termLabel ? `// ${termLabel}` : ''}
								</p>
								<h3 class="mt-1 truncate font-[var(--font-display)] text-base font-bold text-[var(--ieee-ink)]">
									{soc.lead.name}
								</h3>
								<p class="truncate font-mono text-xs text-[var(--ieee-sky)]">{soc.lead.role}</p>
							</div>
						</div>
					</article>
				{:else}
					<div class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 p-5 backdrop-blur-sm">
						<p class="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
							BAND 0{idx + 1} // {soc.shortCode}
						</p>
						<p class="mt-2 text-sm font-semibold text-[var(--ieee-ink)]">
							Student Chapter Open to All IEEE CEK Members
						</p>
						<p class="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
							Assign a {soc.shortCode} Chair or Society Lead under <code>/admin/members</code> to
							feature their portrait directly inside this showcase band.
						</p>
					</div>
				{/if}
			</div>
		</div>
	</section>
{/each}
