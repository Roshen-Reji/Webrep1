<script lang="ts">
	import {
		Award,
		Calendar,
		CheckCircle2,
		CheckSquare,
		Globe,
		GraduationCap,
		Image as ImageIcon,
		Settings,
		Users,
		XCircle
	} from 'lucide-svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const modules = $derived([
		{
			href: '/admin/events',
			title: 'Events',
			count: data.counts.events,
			desc: 'Create & manage workshops, competitions, modes, fees, and posters.',
			icon: Calendar
		},
		{
			href: '/admin/members',
			title: 'Execom Members',
			count: data.counts.members,
			desc: 'Single member edits and bulk multi-row Execom roster creation.',
			icon: Users
		},
		{
			href: '/admin/achievements',
			title: 'Achievements',
			count: data.counts.achievements,
			desc: 'Branch and student awards powering /achievements and Memory Lane.',
			icon: Award
		},
		{
			href: '/admin/gallery',
			title: 'Gallery',
			count: data.counts.gallery,
			desc: 'Multi-photo WebP batch uploads with automatic client BlurHash.',
			icon: ImageIcon
		},
		{
			href: '/admin/websites',
			title: 'Websites Engine',
			count: data.counts.websites,
			desc: '3-mode router (redirect, opt-in rewrite proxy, subdomain) + preflight.',
			icon: Globe
		},
		{
			href: '/admin/faculty',
			title: 'Faculty Tab (Exempt)',
			count: data.counts.faculty,
			desc: 'Branch Counselor & Faculty Advisors + approver invites.',
			icon: GraduationCap
		}
	]);
</script>

<svelte:head>
	<title>Admin Overview — IEEE SB CE KGR</title>
</svelte:head>

<section class="space-y-6">
	<div class="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
		<div class="flex flex-wrap items-start justify-between gap-4">
			<div>
				<p class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
					[ 00 // GOVERNANCE OVERVIEW ]
				</p>
				<h1 class="mt-2 font-[var(--font-display)] text-2xl font-bold text-[var(--ieee-navy)]">
					Welcome, {data.user.name}
				</h1>
				<p class="mt-1 text-sm text-[var(--text-muted)]">
					Role: <code class="font-mono text-[var(--ieee-navy)]">{data.user.role}</code>
					{#if data.user.role === 'faculty'}
						— Full Approval Queue access and read-only oversight across tabs.
					{:else if data.user.role === 'super_admin'}
						— Full system control, Faculty management, and Settings governance.
					{:else}
						— All content submissions route through the Faculty Approval Queue.
					{/if}
				</p>
			</div>

			<div class="flex flex-wrap gap-2">
				<a
					href="/admin/approvals"
					class="inline-flex items-center gap-2 bg-[var(--ieee-blue)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white"
				>
					<CheckSquare class="h-4 w-4" aria-hidden="true" />
					<span>Approval Queue ({data.pendingCount})</span>
				</a>
				{#if data.capabilities.canEditSiteSettings}
					<a
						href="/admin/settings"
						class="inline-flex items-center gap-2 border border-[var(--border-hairline)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--ieee-navy)] hover:border-[var(--ieee-blue)]"
					>
						<Settings class="h-4 w-4" aria-hidden="true" />
						<span>Settings</span>
					</a>
				{/if}
			</div>
		</div>

		<!-- Service Health Indicators -->
		<div class="mt-6 grid gap-3 border-t border-[var(--border-hairline)] pt-5 sm:grid-cols-3">
			{#each [
				{ label: 'Neon Postgres', ok: data.services.database },
				{ label: 'ImageKit Signed Upload', ok: data.services.imagekit },
				{ label: 'Resend Alerts', ok: data.services.resend }
			] as svc}
				<div class="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
					<span class="font-mono text-xs text-[var(--ieee-navy)]">{svc.label}</span>
					{#if svc.ok}
						<span class="inline-flex items-center gap-1 font-mono text-xs text-emerald-700">
							<CheckCircle2 class="h-3.5 w-3.5" aria-hidden="true" />
							Ready
						</span>
					{:else}
						<span class="inline-flex items-center gap-1 font-mono text-xs text-amber-700">
							<XCircle class="h-3.5 w-3.5" aria-hidden="true" />
							Env Needed
						</span>
					{/if}
				</div>
			{/each}
		</div>
	</div>

	<!-- 6 Admin Tabs Grid -->
	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
		{#each modules as mod}
			{@const Icon = mod.icon}
			<a
				href={mod.href}
				class="group flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--ieee-blue)]"
			>
				<div>
					<div class="flex items-center justify-between">
						<Icon class="h-5 w-5 text-[var(--ieee-blue)]" aria-hidden="true" />
						<span class="font-mono text-xs text-[var(--text-muted)]">
							{mod.count} records
						</span>
					</div>
					<h2 class="mt-4 font-[var(--font-display)] text-lg font-bold text-[var(--ieee-navy)] group-hover:text-[var(--ieee-blue)]">
						{mod.title}
					</h2>
					<p class="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">{mod.desc}</p>
				</div>
				<span class="mt-4 font-mono text-[11px] uppercase tracking-wider text-[var(--ieee-blue)]">
					Open Tab →
				</span>
			</a>
		{/each}
	</div>
</section>
