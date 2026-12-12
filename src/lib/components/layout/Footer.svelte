<script lang="ts">
	import { ArrowUpRight, Mail, MapPin } from 'lucide-svelte';

	let {
		branchName = 'IEEE SB CE KGR',
		foundingYear = 2015,
		contactEmail = 'sb.cek@ieee.org',
		joinIeeeUrl = 'https://www.ieee.org/membership/join/index.html',
		onOpenJoinModal
	}: {
		branchName?: string;
		foundingYear?: number;
		contactEmail?: string;
		joinIeeeUrl?: string;
		onOpenJoinModal?: () => void;
	} = $props();

	const currentYear = new Date().getFullYear();

	const QUICK_LINKS = [
		{ href: '/', label: 'Home' },
		{ href: '/events', label: 'Events' },
		{ href: '/societies', label: 'Societies' },
		{ href: '/execom', label: 'Execom' },
		{ href: '/achievements', label: 'Achievements' },
		{ href: '/gallery', label: 'Gallery' },
		{ href: '/about', label: 'About & Memory Lane' },
		{ href: '/join', label: 'Join IEEE Guide' },
		{ href: '/login', label: 'Governance Login' }
	] as const;

	const IEEE_RESOURCES = [
		{ href: 'https://www.ieee.org/', label: 'IEEE.org' },
		{ href: 'https://ieeexplore.ieee.org/', label: 'IEEE Xplore' },
		{ href: 'https://standards.ieee.org/', label: 'IEEE Standards' },
		{ href: 'https://spectrum.ieee.org/', label: 'IEEE Spectrum' },
		{ href: 'https://ieeekerala.org/', label: 'IEEE Kerala Section' },
		{ href: 'https://www.ieeer10.org/', label: 'IEEE Region 10' },
		{ href: 'https://students.ieee.org/benefits/', label: 'Student Benefits' }
	] as const;
</script>

<footer class="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
	<div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
		<div class="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
			<!-- Col 1: Brand & Mission -->
			<div class="space-y-4">
				<div class="flex items-center gap-2.5">
					<span
						class="flex h-8 w-8 items-center justify-center bg-[var(--ieee-blue)] text-white"
						aria-hidden="true"
					>
						<svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2">
							<path d="M12 2L20 12L12 22L4 12Z" />
							<circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
						</svg>
					</span>
					<div>
						<p class="font-[var(--font-display)] text-base font-bold text-[var(--ieee-navy)]">
							{branchName}
						</p>
						<p class="font-mono text-[10px] uppercase tracking-wider text-[var(--ieee-blue)]">
							Est. {foundingYear}
						</p>
					</div>
				</div>

				<p class="text-sm leading-relaxed text-[var(--text-muted)]">
					Official IEEE Student Branch of College of Engineering Kidangoor. Advancing Technology
					for Humanity through hands-on workshops, societies, and student leadership.
				</p>

				<p aria-hidden="true" class="font-mono text-[11px] text-[var(--text-muted)]">
					[ 09.6833° N, 76.6167° E ]
				</p>

				{#if onOpenJoinModal}
					<button
						type="button"
						onclick={onOpenJoinModal}
						class="btn-join-shimmer inline-flex items-center gap-1.5 bg-[var(--ieee-blue)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white"
					>
						<span>Join IEEE</span>
						<ArrowUpRight class="h-3.5 w-3.5" aria-hidden="true" />
					</button>
				{:else}
					<a
						href={joinIeeeUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="btn-join-shimmer inline-flex items-center gap-1.5 bg-[var(--ieee-blue)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white"
					>
						<span>Join IEEE</span>
						<ArrowUpRight class="h-3.5 w-3.5" aria-hidden="true" />
					</a>
				{/if}
			</div>

			<!-- Col 2: Quick Links -->
			<div>
				<h2 class="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ieee-navy)]">
					[01] // Quick Links
				</h2>
				<ul class="mt-4 space-y-2.5 text-sm">
					{#each QUICK_LINKS as item}
						<li>
							<a
								href={item.href}
								class="text-[var(--text-muted)] transition-colors hover:text-[var(--ieee-blue)]"
							>
								{item.label}
							</a>
						</li>
					{/each}
				</ul>
			</div>

			<!-- Col 3: Official IEEE Resources -->
			<div>
				<h2 class="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ieee-navy)]">
					[02] // IEEE Resources
				</h2>
				<ul class="mt-4 space-y-2.5 text-sm">
					{#each IEEE_RESOURCES as resource}
						<li>
							<a
								href={resource.href}
								target="_blank"
								rel="noopener noreferrer"
								class="inline-flex items-center gap-1 text-[var(--text-muted)] transition-colors hover:text-[var(--ieee-blue)]"
							>
								<span>{resource.label}</span>
								<ArrowUpRight class="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</div>

			<!-- Col 4: Campus & Contact -->
			<div>
				<h2 class="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ieee-navy)]">
					[03] // Find Us
				</h2>
				<div class="mt-4 space-y-3 text-sm text-[var(--text-muted)]">
					<div class="flex items-start gap-2.5">
						<MapPin class="mt-1 h-4 w-4 shrink-0 text-[var(--ieee-blue)]" aria-hidden="true" />
						<address class="not-italic leading-relaxed">
							College of Engineering Kidangoor<br />
							Kidangoor South P.O., Kottayam - 686583<br />
							Kerala, India
						</address>
					</div>

					<div class="flex items-center gap-2.5">
						<Mail class="h-4 w-4 shrink-0 text-[var(--ieee-blue)]" aria-hidden="true" />
						<a
							href={`mailto:${contactEmail}`}
							class="font-mono text-xs font-medium text-[var(--ieee-navy)] hover:text-[var(--ieee-blue)]"
						>
							{contactEmail}
						</a>
					</div>

					<a
						href="https://maps.google.com/?q=College+of+Engineering+Kidangoor"
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-1 border border-[var(--border-hairline)] px-3 py-1.5 font-mono text-xs text-[var(--ieee-navy)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
					>
						<span>Open Campus Map</span>
						<ArrowUpRight class="h-3.5 w-3.5" aria-hidden="true" />
					</a>
				</div>
			</div>
		</div>

		<div
			class="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--border-hairline)] pt-6 font-mono text-xs text-[var(--text-muted)] sm:flex-row sm:items-center"
		>
			<p>© {currentYear} {branchName} • Est. {foundingYear}</p>
			<p>IEEE Region 10 • IEEE Kerala Section</p>
		</div>
	</div>
</footer>
