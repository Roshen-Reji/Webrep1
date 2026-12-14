<script lang="ts">
	import type { Snippet } from 'svelte';
	import {
		ArrowRight,
		ArrowUp,
		ArrowUpRight,
		Check,
		Compass,
		Copy,
		FileCode2,
		Globe,
		Layers,
		Lock,
		Mail,
		MapPin,
		Plus,
		Rss,
		X
	} from 'lucide-svelte';
	import type { PublicSocietySummary } from '$lib/server/public-types';
	import { getSocietyGlyph } from '$lib/utils/society-glyphs';
	import {
		BRANCH_SOCIALS,
		CAMPUS_INFO,
		FALLBACK_SOCIETIES,
		getDesktopTrackVars,
		IEEE_RESOURCES,
		PRIMARY_ROUTES,
		SYSTEM_ROUTES,
		type FooterPanelId
	} from './footer-panels';

	let {
		branchName = 'IEEE SB CE KGR',
		foundingYear = 2015,
		contactEmail = 'sb.cek@ieee.org',
		joinIeeeUrl = 'https://www.ieee.org/membership/join/index.html',
		societies = [],
		instagramUrl = null,
		linkedinUrl = null,
		githubUrl = BRANCH_SOCIALS.githubUrl,
		onOpenJoinModal
	}: {
		branchName?: string;
		foundingYear?: number;
		contactEmail?: string;
		joinIeeeUrl?: string;
		societies?: Array<Pick<PublicSocietySummary, 'id' | 'slug' | 'name' | 'shortCode' | 'accentColor'>>;
		instagramUrl?: string | null;
		linkedinUrl?: string | null;
		githubUrl?: string;
		onOpenJoinModal?: () => void;
	} = $props();

	const currentYear = new Date().getFullYear();

	let activePanel = $state<FooterPanelId | null>(null);
	let copiedEmail = $state(false);
	let footerEl: HTMLElement | undefined = $state();

	const triggerEls: Partial<Record<FooterPanelId, HTMLButtonElement | undefined>> = {};
	let copyResetTimer: ReturnType<typeof setTimeout> | undefined;

	const hasActive = $derived(activePanel !== null);
	const desktopTracks = $derived(getDesktopTrackVars(activePanel));
	const displaySocieties = $derived(societies.length > 0 ? societies : FALLBACK_SOCIETIES);

	$effect(() => {
		return () => {
			if (copyResetTimer) clearTimeout(copyResetTimer);
		};
	});

	function togglePanel(id: FooterPanelId) {
		activePanel = activePanel === id ? null : id;
	}

	function handleWindowKeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape' || !activePanel) return;
		if (typeof document !== 'undefined' && document.querySelector('dialog[open]')) return;

		const closingId = activePanel;
		activePanel = null;

		const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
		if (activeEl && footerEl?.contains(activeEl)) {
			triggerEls[closingId]?.focus();
		}
	}

	function fallbackCopyText(text: string) {
		if (typeof document === 'undefined') return;
		const textarea = document.createElement('textarea');
		textarea.value = text;
		textarea.setAttribute('readonly', '');
		textarea.style.position = 'fixed';
		textarea.style.opacity = '0';
		document.body.appendChild(textarea);
		textarea.select();
		try {
			document.execCommand('copy');
		} catch {
			// Ignore unsupported execCommand in restricted environments
		} finally {
			document.body.removeChild(textarea);
		}
	}

	async function copyEmail(email: string) {
		if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
			try {
				await navigator.clipboard.writeText(email);
			} catch {
				fallbackCopyText(email);
			}
		} else {
			fallbackCopyText(email);
		}

		copiedEmail = true;
		if (copyResetTimer) clearTimeout(copyResetTimer);
		copyResetTimer = setTimeout(() => {
			copiedEmail = false;
		}, 2000);
	}

	function scrollToTop() {
		if (typeof window === 'undefined') return;
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
		activePanel = null;
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#snippet bentoPanel(opts: {
	id: FooterPanelId;
	eyebrow: string;
	title: string;
	shortTitle: string;
	variant: 'surface' | 'muted' | 'accent' | 'ink';
	preview: Snippet;
	expanded: Snippet;
})}
	{@const isActive = activePanel === opts.id}
	{@const isCompressed = hasActive && !isActive}
	<section
		class="bento-panel"
		data-panel={opts.id}
		data-variant={opts.variant}
		data-active={isActive ? 'true' : 'false'}
		data-compressed={isCompressed ? 'true' : 'false'}
		aria-label={`${opts.id} ${opts.title}`}
	>
		<button
			bind:this={triggerEls[opts.id]}
			type="button"
			class="panel-trigger"
			aria-expanded={isActive}
			aria-controls={`footer-panel-drawer-${opts.id}`}
			onclick={() => togglePanel(opts.id)}
		>
			<span class="panel-topbar">
				<span class="panel-index-group">
					<span class="panel-index">{opts.id} / 06</span>
					{#if !isCompressed}
						<span class="panel-eyebrow">// {opts.eyebrow}</span>
					{/if}
				</span>
				<span class="panel-state-badge" aria-hidden="true">
					{#if isActive}
						<X class="h-3.5 w-3.5" />
					{:else if opts.id === '04'}
						<ArrowRight class="panel-arrow-icon h-3.5 w-3.5" />
					{:else if opts.id === '06'}
						<ArrowUp class="panel-up-icon h-3.5 w-3.5" />
					{:else}
						<Plus class="panel-plus-icon h-3.5 w-3.5" />
					{/if}
				</span>
			</span>
			<span class="sr-only">{isActive ? 'Collapse section' : 'Expand section'}</span>

			<span class="panel-headline-wrap">
				<span class="panel-title">
					{isCompressed ? opts.shortTitle : opts.title}
				</span>
				{#if !isActive && !isCompressed}
					<span class="panel-preview">
						{@render opts.preview()}
					</span>
				{/if}
			</span>
		</button>

		<div
			id={`footer-panel-drawer-${opts.id}`}
			class="panel-drawer"
			aria-hidden={!isActive}
			inert={!isActive}
		>
			<div class="panel-drawer-inner">
				{@render opts.expanded()}
			</div>
		</div>
	</section>
{/snippet}

<footer bind:this={footerEl} aria-label="Site Footer" class="bento-footer">
	<div class="bento-shell">
		<div
			class="bento-grid"
			data-has-active={hasActive ? 'true' : 'false'}
			style:--bento-cols={desktopTracks.cols}
			style:--bento-rows={desktopTracks.rows}
		>
			<!-- PANEL 01: IDENTITY -->
			{#snippet preview01()}
				<span class="inline-flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--bento-muted)]">
					<span class="inline-flex h-5 w-5 items-center justify-center bg-[var(--ieee-blue)] text-white" aria-hidden="true">
						<svg viewBox="0 0 24 24" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2.2">
							<path d="M12 2L20 12L12 22L4 12Z" />
							<circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
						</svg>
					</span>
					<span class="font-semibold text-[var(--ieee-sky)]">EST. {foundingYear}</span>
					<span aria-hidden="true">•</span>
					<span>[ {CAMPUS_INFO.coordinates} ]</span>
				</span>
			{/snippet}

			{#snippet expanded01()}
				<div class="space-y-3.5 pt-2">
					<p class="text-xs leading-relaxed text-[var(--bento-muted)] sm:text-sm">
						Official IEEE Student Branch of {CAMPUS_INFO.college}. Advancing Technology for Humanity
						through hands-on workshops, societies, and student leadership since {foundingYear}.
					</p>

					<div class="flex items-start gap-2 border border-[var(--bento-border)] bg-[var(--bg-canvas)] p-2.5 text-xs text-[var(--bento-muted)]">
						<MapPin class="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ieee-blue)]" aria-hidden="true" />
						<address class="not-italic leading-snug">
							<strong class="font-semibold text-[var(--bento-ink)]">{CAMPUS_INFO.college}</strong><br />
							{CAMPUS_INFO.addressLine1}, {CAMPUS_INFO.addressLine2}
						</address>
					</div>

					<div class="flex flex-wrap items-center gap-2">
						<a
							href="/about"
							class="inline-flex items-center gap-1.5 bg-[var(--ieee-blue)] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-white transition-opacity hover:opacity-95"
						>
							<span>About &amp; Memory Lane</span>
							<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
						</a>
						<a
							href={CAMPUS_INFO.mapsUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-1 border border-[var(--bento-border)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--bento-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-sky)]"
						>
							<span>Open Campus Map</span>
							<ArrowUpRight class="h-3.5 w-3.5" aria-hidden="true" />
						</a>
					</div>
				</div>
			{/snippet}

			{@render bentoPanel({
				id: '01',
				eyebrow: 'IDENTITY',
				title: branchName,
				shortTitle: branchName,
				variant: 'surface',
				preview: preview01,
				expanded: expanded01
			})}

			<!-- PANEL 02: EXPLORE / NAVIGATION -->
			{#snippet preview02()}
				<span class="inline-flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--bento-muted)]">
					<span class="border border-[var(--bento-border)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-semibold text-[var(--ieee-sky)]">
						0{PRIMARY_ROUTES.length} ROUTES
					</span>
					<span>Events · Execom · Gallery · About</span>
				</span>
			{/snippet}

			{#snippet expanded02()}
				<div class="space-y-3 pt-2">
					<nav aria-label="Footer Site Navigation" class="grid grid-cols-2 gap-1.5">
						{#each PRIMARY_ROUTES as route (route.href)}
							<a
								href={route.href}
								class="group/link flex items-center justify-between gap-2 border border-[var(--bento-border)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--bento-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-sky)]"
							>
								<span class="flex min-w-0 items-center gap-2">
									<span class="font-mono text-[10px] text-[var(--bento-muted)]">{route.code}</span>
									<span class="truncate">{route.label}</span>
								</span>
								<ArrowRight
									class="h-3 w-3 shrink-0 opacity-45 transition-transform group-hover/link:translate-x-0.5 group-hover/link:opacity-100"
									aria-hidden="true"
								/>
							</a>
						{/each}
					</nav>
				</div>
			{/snippet}

			{@render bentoPanel({
				id: '02',
				eyebrow: 'NAVIGATION',
				title: 'Explore',
				shortTitle: 'Explore',
				variant: 'surface',
				preview: preview02,
				expanded: expanded02
			})}

			<!-- PANEL 03: SOCIETIES & CHAPTERS -->
			{#snippet preview03()}
				<span class="inline-flex flex-wrap items-center gap-1.5">
					{#each displaySocieties.slice(0, 5) as soc (soc.id)}
						{@const glyph = getSocietyGlyph(soc.shortCode)}
						{@const Icon = glyph.icon}
						<span
							class={`inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${glyph.badgeClass} ${glyph.iconClass}`}
						>
							<Icon class="h-3 w-3" aria-hidden="true" />
							<span>{soc.shortCode}</span>
						</span>
					{/each}
				</span>
			{/snippet}

			{#snippet expanded03()}
				<div class="space-y-3 pt-2">
					<div class="grid gap-1.5 sm:grid-cols-2">
						{#each displaySocieties as soc (soc.id)}
							{@const glyph = getSocietyGlyph(soc.shortCode)}
							{@const Icon = glyph.icon}
							<a
								href={`/societies#society-${soc.slug}`}
								class="group/soc flex items-center gap-2 border border-[var(--bento-border)] bg-[var(--bg-surface)] px-2.5 py-1.5 transition-colors hover:border-[var(--ieee-blue)]"
							>
								<span
									class={`inline-flex h-6 w-6 shrink-0 items-center justify-center border ${glyph.badgeClass} ${glyph.iconClass}`}
								>
									<Icon class="h-3.5 w-3.5" aria-hidden="true" />
								</span>
								<span class="min-w-0 flex-1">
									<span class="block font-mono text-[10px] font-bold uppercase text-[var(--ieee-sky)]">
										[{soc.shortCode}]
									</span>
									<span class="block truncate text-xs font-medium text-[var(--bento-ink)]">
										{soc.name}
									</span>
								</span>
							</a>
						{/each}
					</div>

					<a
						href="/societies"
						class="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ieee-sky)] hover:underline"
					>
						<Layers class="h-3.5 w-3.5" aria-hidden="true" />
						<span>View Inverted Pyramid &amp; Chapters</span>
						<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
					</a>
				</div>
			{/snippet}

			{@render bentoPanel({
				id: '03',
				eyebrow: 'CHAPTERS',
				title: 'Societies',
				shortTitle: 'Societies',
				variant: 'muted',
				preview: preview03,
				expanded: expanded03
			})}

			<!-- PANEL 04: JOIN IEEE (ACCENT COLOR-BLOCK) -->
			{#snippet preview04()}
				<span class="inline-flex flex-wrap items-center gap-2 font-mono text-[11px] text-white/90">
					<span class="border border-white/35 bg-white/10 px-1.5 py-0.5 font-semibold uppercase">
						OPEN MEMBERSHIP
					</span>
					<span>Become a Student Member →</span>
				</span>
			{/snippet}

			{#snippet expanded04()}
				<div class="space-y-3.5 pt-2 text-white">
					<p class="text-xs leading-relaxed text-white/90 sm:text-sm">
						Unlock IEEE Xplore, global technical standards, student travel grants, an @ieee.org alias,
						and CS, WIE, PES &amp; RAS chapters at CE Kidangoor.
					</p>

					<div class="flex flex-wrap items-center gap-2">
						{#if onOpenJoinModal}
							<button
								type="button"
								onclick={onOpenJoinModal}
								class="inline-flex items-center gap-1.5 bg-white px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#00629B] transition-colors hover:bg-sky-50"
							>
								<span>Quick Join Modal</span>
								<ArrowUpRight class="h-3.5 w-3.5" aria-hidden="true" />
							</button>
						{:else}
							<a
								href={joinIeeeUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="inline-flex items-center gap-1.5 bg-white px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#00629B] transition-colors hover:bg-sky-50"
							>
								<span>Join IEEE Portal</span>
								<ArrowUpRight class="h-3.5 w-3.5" aria-hidden="true" />
							</a>
						{/if}

						<a
							href="/join"
							class="inline-flex items-center gap-1.5 border border-white/40 bg-white/10 px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-white transition-colors hover:bg-white/20"
						>
							<span>Onboarding Guide</span>
							<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
						</a>

						{#if onOpenJoinModal}
							<a
								href={joinIeeeUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="inline-flex items-center gap-1 px-2 py-1.5 font-mono text-[11px] text-white/90 underline-offset-4 hover:text-white hover:underline"
							>
								<span>IEEE.org</span>
								<ArrowUpRight class="h-3 w-3" aria-hidden="true" />
							</a>
						{/if}
					</div>
				</div>
			{/snippet}

			{@render bentoPanel({
				id: '04',
				eyebrow: 'MEMBERSHIP',
				title: 'Join IEEE',
				shortTitle: 'Join IEEE',
				variant: 'accent',
				preview: preview04,
				expanded: expanded04
			})}

			<!-- PANEL 05: CONNECT & SOCIALS -->
			{#snippet preview05()}
				<span class="inline-flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--bento-muted)]">
					<span class="inline-flex items-center gap-1 font-medium text-[var(--bento-ink)]">
						<Mail class="h-3.5 w-3.5 text-[var(--ieee-blue)]" aria-hidden="true" />
						<span>{contactEmail}</span>
					</span>
					<span aria-hidden="true">•</span>
					<span>GitHub · RSS</span>
				</span>
			{/snippet}

			{#snippet expanded05()}
				<div class="space-y-3 pt-2">
					<div class="flex flex-wrap items-center justify-between gap-2 border border-[var(--bento-border)] bg-[var(--bg-canvas)] p-2.5">
						<a
							href={`mailto:${contactEmail}`}
							class="inline-flex min-w-0 items-center gap-2 font-mono text-xs font-semibold text-[var(--bento-ink)] hover:text-[var(--ieee-sky)]"
						>
							<Mail class="h-3.5 w-3.5 shrink-0 text-[var(--ieee-blue)]" aria-hidden="true" />
							<span class="truncate">{contactEmail}</span>
						</a>

						<button
							type="button"
							onclick={() => copyEmail(contactEmail)}
							class="inline-flex shrink-0 items-center gap-1.5 border border-[var(--bento-border)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--bento-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-sky)]"
						>
							{#if copiedEmail}
								<Check class="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
								<span class="text-emerald-700 dark:text-emerald-300">Copied!</span>
							{:else}
								<Copy class="h-3 w-3" aria-hidden="true" />
								<span>Copy</span>
							{/if}
						</button>
					</div>

					<span class="sr-only" role="status" aria-live="polite">
						{copiedEmail ? `Copied ${contactEmail} to clipboard` : ''}
					</span>

					<div class="grid grid-cols-2 gap-1.5">
						<a
							href={githubUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="flex items-center justify-between border border-[var(--bento-border)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--bento-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-sky)]"
						>
							<span class="inline-flex items-center gap-1.5">
								<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33s1.71.11 2.5.33c1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
								</svg>
								<span>GitHub</span>
							</span>
							<ArrowUpRight class="h-3 w-3 opacity-60" aria-hidden="true" />
						</a>

						<a
							href={BRANCH_SOCIALS.collabratecUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="flex items-center justify-between border border-[var(--bento-border)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--bento-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-sky)]"
						>
							<span class="inline-flex items-center gap-1.5">
								<Globe class="h-3.5 w-3.5 text-[var(--ieee-cyan)]" aria-hidden="true" />
								<span>Collabratec</span>
							</span>
							<ArrowUpRight class="h-3 w-3 opacity-60" aria-hidden="true" />
						</a>

						<a
							href="/rss.xml"
							class="flex items-center justify-between border border-[var(--bento-border)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--bento-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-sky)]"
						>
							<span class="inline-flex items-center gap-1.5">
								<Rss class="h-3.5 w-3.5 text-[var(--ieee-blue)]" aria-hidden="true" />
								<span>RSS Feed</span>
							</span>
							<ArrowRight class="h-3 w-3 opacity-60" aria-hidden="true" />
						</a>

						<a
							href={CAMPUS_INFO.mapsUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="flex items-center justify-between border border-[var(--bento-border)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--bento-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-sky)]"
						>
							<span class="inline-flex items-center gap-1.5">
								<Compass class="h-3.5 w-3.5 text-[var(--ieee-blue)]" aria-hidden="true" />
								<span>Campus Map</span>
							</span>
							<ArrowUpRight class="h-3 w-3 opacity-60" aria-hidden="true" />
						</a>

						{#if linkedinUrl}
							<a
								href={linkedinUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-center justify-between border border-[var(--bento-border)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--bento-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-sky)]"
							>
								<span>LinkedIn</span>
								<ArrowUpRight class="h-3 w-3 opacity-60" aria-hidden="true" />
							</a>
						{/if}

						{#if instagramUrl}
							<a
								href={instagramUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-center justify-between border border-[var(--bento-border)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--bento-ink)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-sky)]"
							>
								<span>Instagram</span>
								<ArrowUpRight class="h-3 w-3 opacity-60" aria-hidden="true" />
							</a>
						{/if}
					</div>
				</div>
			{/snippet}

			{@render bentoPanel({
				id: '05',
				eyebrow: 'NETWORK',
				title: 'Connect',
				shortTitle: 'Connect',
				variant: 'surface',
				preview: preview05,
				expanded: expanded05
			})}

			<!-- PANEL 06: BACK TO TOP / STATUS -->
			{#snippet preview06()}
				<span class="inline-flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-300">
					<span class="inline-flex items-center gap-1.5 text-sky-300">
						<span class="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden="true"></span>
						<span>{currentYear}</span>
					</span>
					<span aria-hidden="true">•</span>
					<span>R10 KERALA • ↑ TOP</span>
				</span>
			{/snippet}

			{#snippet expanded06()}
				<div class="space-y-3 pt-2 text-slate-100">
					<button
						type="button"
						onclick={scrollToTop}
						class="flex w-full items-center justify-between border border-sky-400/50 bg-sky-500/15 px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-sky-200 transition-colors hover:bg-sky-500/25 hover:text-white"
					>
						<span>Scroll Back to Top</span>
						<ArrowUp class="h-4 w-4" aria-hidden="true" />
					</button>

					<div class="grid gap-1.5 sm:grid-cols-2">
						{#each SYSTEM_ROUTES as sys (sys.href)}
							<a
								href={sys.href}
								class="flex items-center justify-between border border-slate-700/80 bg-slate-900/50 px-2.5 py-1.5 font-mono text-[11px] text-slate-200 transition-colors hover:border-sky-400 hover:text-white"
							>
								<span class="inline-flex items-center gap-1.5">
									{#if sys.tag === 'AUTH'}
										<Lock class="h-3 w-3 text-sky-300" aria-hidden="true" />
									{:else if sys.tag === 'RSS'}
										<Rss class="h-3 w-3 text-sky-300" aria-hidden="true" />
									{:else}
										<FileCode2 class="h-3 w-3 text-sky-300" aria-hidden="true" />
									{/if}
									<span>{sys.label}</span>
								</span>
								<span class="text-[10px] text-slate-400">{sys.tag}</span>
							</a>
						{/each}
					</div>

					<p class="font-mono text-[10px] uppercase tracking-wider text-slate-400">
						EST. {foundingYear} — {currentYear} // IEEE REGION 10 KERALA SECTION
					</p>
				</div>
			{/snippet}

			{@render bentoPanel({
				id: '06',
				eyebrow: 'TELEMETRY',
				title: '↑ Top & Status',
				shortTitle: '↑ Top',
				variant: 'ink',
				preview: preview06,
				expanded: expanded06
			})}
		</div>

		<!-- Official IEEE Resources & Colophon Bar -->
		<div class="border-t border-[var(--bento-border)] bg-[var(--bg-canvas)] px-4 py-4 sm:px-6">
			<div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
				<nav
					aria-label="Official IEEE Resources"
					class="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px]"
				>
					<span class="font-semibold uppercase tracking-wider text-[var(--ieee-ink)]">
						IEEE Network //
					</span>
					{#each IEEE_RESOURCES as resource (resource.href)}
						<a
							href={resource.href}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-0.5 text-[var(--text-muted)] transition-colors hover:text-[var(--ieee-sky)]"
						>
							<span>{resource.label}</span>
							<ArrowUpRight class="h-3 w-3 opacity-60" aria-hidden="true" />
						</a>
					{/each}
				</nav>

				<div
					class="flex flex-wrap items-center gap-x-4 gap-y-1 pb-12 font-mono text-[11px] text-[var(--text-muted)] md:pb-0"
				>
					<span>© {currentYear} {branchName} • Est. {foundingYear}</span>
					<span aria-hidden="true" class="hidden sm:inline">•</span>
					<span>IEEE Region 10 • IEEE Kerala Section</span>
				</div>
			</div>
		</div>
	</div>
</footer>

<style>
	.bento-footer {
		--bento-bg: var(--bg-canvas);
		--bento-border: var(--border-hairline);
		--bento-surface: var(--bg-surface);
		--bento-surface-alt: var(--bg-surface-muted);
		--bento-hover-bg: var(--bg-surface-muted);
		--bento-ink: var(--ieee-ink);
		--bento-muted: var(--text-muted);
		--bento-accent: var(--ieee-blue);
		--bento-ink-block: #0b1f3a;
		--bento-ink-block-hover: #10294c;

		position: relative;
		width: 100%;
		border-top: 1px solid var(--bento-border);
		background-color: var(--bento-bg);
	}

	:global(:root.dark) .bento-footer {
		--bento-ink-block: #050c17;
		--bento-ink-block-hover: #0d1a2e;
	}

	/* Reserve right channel on >=768px for fixed YutoriScrollbar rail */
	@media (min-width: 768px) {
		.bento-shell {
			padding-right: 3rem;
		}
	}

	.bento-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1px;
		background-color: var(--bento-border);
		border-bottom: 1px solid var(--bento-border);
	}

	@media (min-width: 768px) {
		.bento-grid {
			border-right: 1px solid var(--bento-border);
		}
	}

	@media (min-width: 768px) and (max-width: 1023px) {
		.bento-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			grid-auto-flow: dense;
		}

		.bento-panel[data-active='true'] {
			grid-column: 1 / -1;
		}

		/* Ensure the remaining odd sibling on Tablet spans full width cleanly with zero grid holes */
		.bento-grid[data-has-active='true'] .bento-panel[data-panel='06']:not([data-active='true']),
		.bento-grid[data-has-active='true']:has(.bento-panel[data-panel='06'][data-active='true'])
			.bento-panel[data-panel='05'] {
			grid-column: 1 / -1;
			min-height: 7.5rem;
		}
	}

	@media (min-width: 1024px) {
		.bento-grid {
			grid-template-columns: var(--bento-cols, 1fr 1fr 1fr);
			grid-template-rows: var(--bento-rows, 13.75rem 13.75rem);
			transition:
				grid-template-columns 460ms cubic-bezier(0.22, 1, 0.36, 1),
				grid-template-rows 460ms cubic-bezier(0.22, 1, 0.36, 1);
		}
	}

	.bento-panel {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 8.75rem;
		background-color: var(--bento-surface);
		color: var(--bento-ink);
		transition:
			background-color 220ms ease,
			opacity 220ms ease,
			box-shadow 220ms ease;
	}

	@media (min-width: 768px) {
		.bento-panel {
			min-height: 11.5rem;
		}
	}

	@media (min-width: 1024px) {
		.bento-panel {
			min-height: 0;
		}
	}

	.bento-panel[data-variant='muted'] {
		background-color: var(--bento-surface-alt);
		background-image:
			linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
			linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
		background-size: 28px 28px;
	}

	.bento-panel[data-variant='accent'] {
		background-color: var(--bento-accent);
		color: #ffffff;
	}

	.bento-panel[data-variant='accent']::after {
		content: '';
		position: absolute;
		inset: 0;
		background-image: radial-gradient(circle, rgba(255, 255, 255, 0.24) 1px, transparent 1px);
		background-size: 8px 8px;
		opacity: 0;
		transition: opacity 220ms ease;
		pointer-events: none;
	}

	.bento-panel[data-variant='ink'] {
		background-color: var(--bento-ink-block);
		color: #f8fafc;
	}

	.bento-panel[data-active='true'][data-variant='surface'],
	.bento-panel[data-active='true'][data-variant='muted'] {
		box-shadow: inset 0 3px 0 var(--ieee-blue);
	}

	.bento-panel[data-active='true'][data-variant='muted'] {
		background-color: var(--bento-surface);
	}

	@media (hover: hover) {
		.bento-panel[data-variant='surface']:hover,
		.bento-panel[data-variant='muted']:hover {
			background-color: var(--bento-hover-bg);
		}

		.bento-panel[data-variant='accent']:hover::after {
			opacity: 0.4;
		}

		.bento-panel[data-variant='ink']:hover {
			background-color: var(--bento-ink-block-hover);
		}

		.bento-grid[data-has-active='false']:has(.bento-panel:hover) .bento-panel:not(:hover) {
			opacity: 0.88;
		}

		.panel-trigger:hover .panel-plus-icon {
			transform: rotate(90deg);
		}

		.panel-trigger:hover .panel-arrow-icon {
			transform: translate3d(3px, 0, 0);
		}

		.panel-trigger:hover .panel-up-icon {
			transform: translate3d(0, -3px, 0);
		}

		.panel-trigger:hover .panel-title {
			transform: translate3d(0, -2px, 0);
		}
	}

	.panel-trigger {
		position: relative;
		z-index: 1;
		display: flex;
		flex: 1 1 auto;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.75rem;
		width: 100%;
		padding: clamp(1rem, 2vw, 1.5rem);
		text-align: left;
		cursor: pointer;
		background: transparent;
		border: 0;
		color: inherit;
	}

	.bento-panel[data-active='true'] .panel-trigger {
		padding-bottom: 0.5rem;
	}

	.panel-trigger:focus-visible {
		outline: 2px solid var(--ieee-blue);
		outline-offset: -3px;
	}

	.bento-panel[data-variant='accent'] .panel-trigger:focus-visible,
	.bento-panel[data-variant='ink'] .panel-trigger:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: -3px;
	}

	.panel-topbar {
		display: flex;
		width: 100%;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.panel-index-group {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		font-family: var(--font-mono);
		font-size: 0.6875rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.panel-index {
		font-weight: 700;
		color: var(--ieee-sky);
	}

	.panel-eyebrow {
		color: var(--bento-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.bento-panel[data-variant='accent'] .panel-index,
	.bento-panel[data-variant='accent'] .panel-eyebrow {
		color: rgba(255, 255, 255, 0.9);
	}

	.bento-panel[data-variant='ink'] .panel-index {
		color: #38bdf8;
	}

	.bento-panel[data-variant='ink'] .panel-eyebrow {
		color: #94a3b8;
	}

	.panel-state-badge {
		display: inline-flex;
		height: 1.75rem;
		width: 1.75rem;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		border: 1px solid var(--bento-border);
		background-color: var(--bg-canvas);
		color: var(--bento-ink);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}

	.bento-panel[data-active='true'] .panel-state-badge {
		border-color: var(--ieee-blue);
		background-color: var(--ieee-blue);
		color: #ffffff;
	}

	.bento-panel[data-variant='accent'] .panel-state-badge {
		border-color: rgba(255, 255, 255, 0.35);
		background-color: rgba(255, 255, 255, 0.12);
		color: #ffffff;
	}

	.bento-panel[data-active='true'][data-variant='accent'] .panel-state-badge {
		border-color: #ffffff;
		background-color: #ffffff;
		color: #00629b;
	}

	.bento-panel[data-variant='ink'] .panel-state-badge {
		border-color: rgba(148, 163, 184, 0.3);
		background-color: rgba(255, 255, 255, 0.06);
		color: #f8fafc;
	}

	.bento-panel[data-active='true'][data-variant='ink'] .panel-state-badge {
		border-color: #38bdf8;
		background-color: #38bdf8;
		color: #0b1f3a;
	}

	.panel-plus-icon,
	.panel-arrow-icon,
	.panel-up-icon {
		transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	.panel-headline-wrap {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.45rem;
		min-width: 0;
		width: 100%;
	}

	.panel-title {
		display: block;
		max-width: 100%;
		font-family: var(--font-display);
		font-size: clamp(1.25rem, 2.2vw, 2rem);
		font-weight: 700;
		line-height: 1.08;
		letter-spacing: -0.03em;
		transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	.bento-panel[data-compressed='true'] .panel-title {
		font-size: clamp(1rem, 1.35vw, 1.35rem);
	}

	.panel-preview {
		display: block;
		max-width: 100%;
	}

	/* Drawer Expansion (0fr -> 1fr) + Delayed Cross-Fade */
	.panel-drawer {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-rows: 0fr;
		transition: grid-template-rows 400ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	.bento-panel[data-active='true'] .panel-drawer {
		grid-template-rows: 1fr;
	}

	.panel-drawer-inner {
		overflow: hidden;
		min-height: 0;
		padding: 0 clamp(1rem, 2vw, 1.5rem);
		visibility: hidden;
		opacity: 0;
		transform: translate3d(0, 8px, 0);
		transition:
			opacity 150ms ease,
			transform 150ms ease,
			padding-bottom 360ms cubic-bezier(0.22, 1, 0.36, 1),
			visibility 0s linear 150ms;
	}

	.bento-panel[data-active='true'] .panel-drawer-inner {
		padding-bottom: clamp(1rem, 2vw, 1.5rem);
		visibility: visible;
		opacity: 1;
		transform: translate3d(0, 0, 0);
		transition:
			opacity 240ms cubic-bezier(0.22, 1, 0.36, 1) 140ms,
			transform 260ms cubic-bezier(0.22, 1, 0.36, 1) 140ms,
			padding-bottom 360ms cubic-bezier(0.22, 1, 0.36, 1),
			visibility 0s linear 0s;
	}

	@media (max-width: 767px) {
		.bento-panel[data-active='true'] .panel-drawer-inner {
			transition-delay: 50ms, 50ms, 0ms, 0ms;
		}
	}

	@media (min-width: 1024px) {
		.bento-panel[data-active='true'] .panel-drawer-inner {
			padding-bottom: 1.5rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bento-grid,
		.bento-panel,
		.bento-panel[data-variant='accent']::after,
		.panel-state-badge,
		.panel-plus-icon,
		.panel-arrow-icon,
		.panel-up-icon,
		.panel-title,
		.panel-drawer,
		.panel-drawer-inner {
			transition: none !important;
			transform: none !important;
		}
	}
</style>
