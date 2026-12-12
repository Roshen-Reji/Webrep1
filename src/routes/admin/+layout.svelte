<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import {
		Award,
		Calendar,
		CheckSquare,
		ExternalLink,
		Globe,
		GraduationCap,
		Image as ImageIcon,
		LayoutDashboard,
		LogOut,
		Settings,
		ShieldCheck,
		Users
	} from 'lucide-svelte';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	const pathname = $derived(page.url.pathname);
	const role = $derived(data.user.role);

	const navItems = $derived.by(() => {
		const items = [
			{ href: '/admin', label: 'Overview', icon: LayoutDashboard, badge: 0, exact: true },
			{
				href: '/admin/approvals',
				label: 'Approvals',
				icon: CheckSquare,
				badge: data.pendingCount,
				exact: false
			},
			{ href: '/admin/events', label: 'Events', icon: Calendar, badge: 0, exact: false },
			{ href: '/admin/members', label: 'Members', icon: Users, badge: 0, exact: false },
			{ href: '/admin/achievements', label: 'Achievements', icon: Award, badge: 0, exact: false },
			{ href: '/admin/gallery', label: 'Gallery', icon: ImageIcon, badge: 0, exact: false }
		];

		if (role === 'super_admin' || role === 'webmaster' || role === 'faculty') {
			items.push(
				{ href: '/admin/websites', label: 'Websites', icon: Globe, badge: 0, exact: false },
				{ href: '/admin/faculty', label: 'Faculty', icon: GraduationCap, badge: 0, exact: false }
			);
		}

		if (role === 'super_admin') {
			items.push({
				href: '/admin/settings',
				label: 'Settings',
				icon: Settings,
				badge: 0,
				exact: false
			});
		}

		return items;
	});

	function isActive(href: string, exact: boolean): boolean {
		return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
	}
</script>

<div class="min-h-screen bg-[var(--bg-canvas)] text-[var(--ieee-navy)]">
	<!-- Top Admin Bar -->
	<header class="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
		<div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
			<div class="flex items-center gap-3">
				<a href="/admin" class="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ieee-blue)]">
					IEEE CEK // ADMIN
				</a>
				<span class="inline-flex items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-xs text-[var(--text-muted)]">
					<ShieldCheck class="h-3.5 w-3.5 text-[var(--ieee-cyan)]" aria-hidden="true" />
					{data.user.role}
				</span>
			</div>

			<div class="flex items-center gap-2.5 sm:gap-4">
				<a
					href="/"
					class="hidden items-center gap-1 border border-[var(--border-hairline)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-muted)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)] sm:inline-flex"
				>
					<span>Public Site</span>
					<ExternalLink class="h-3 w-3" aria-hidden="true" />
				</a>
				<span class="hidden text-xs text-[var(--text-muted)] md:inline">{data.user.email}</span>
				<form method="POST" action="/logout">
					<button
						type="submit"
						class="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--ieee-navy)] transition hover:border-[var(--ieee-blue)]"
					>
						<LogOut class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Sign Out</span>
					</button>
				</form>
			</div>
		</div>

		<!-- Mobile Scrollable Tab Strip -->
		<nav
			aria-label="Admin Navigation Mobile"
			class="flex gap-1 overflow-x-auto border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 lg:hidden"
		>
			{#each navItems as item}
				{@const Icon = item.icon}
				{@const active = isActive(item.href, item.exact)}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class={`inline-flex shrink-0 items-center gap-1.5 border px-3 py-1.5 text-xs font-medium ${
						active
							? 'border-[var(--ieee-blue)] bg-[var(--ieee-blue)] text-white'
							: 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ieee-navy)]'
					}`}
				>
					<Icon class="h-3.5 w-3.5" aria-hidden="true" />
					<span>{item.label}</span>
					{#if item.badge > 0}
						<span class="rounded-full bg-[var(--ieee-cyan)] px-1.5 py-0.2 font-mono text-[10px] text-white">
							{item.badge}
						</span>
					{/if}
				</a>
			{/each}
		</nav>
	</header>

	<div class="mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:py-8">
		<!-- Desktop Sidebar -->
		<aside class="hidden w-56 shrink-0 lg:block">
			<nav aria-label="Admin Navigation" class="sticky top-24 space-y-1">
				{#each navItems as item}
					{@const Icon = item.icon}
					{@const active = isActive(item.href, item.exact)}
					<a
						href={item.href}
						aria-current={active ? 'page' : undefined}
						class={`flex items-center justify-between border px-3.5 py-2.5 text-sm font-medium transition-colors ${
							active
								? 'border-[var(--ieee-blue)] bg-[var(--ieee-blue-soft)] text-[var(--ieee-blue)]'
								: 'border-transparent text-[var(--text-muted)] hover:border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] hover:text-[var(--ieee-navy)]'
						}`}
					>
						<span class="flex items-center gap-2.5">
							<Icon class="h-4 w-4" aria-hidden="true" />
							<span>{item.label}</span>
						</span>
						{#if item.badge > 0}
							<span class="bg-[var(--ieee-blue)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
								{item.badge}
							</span>
						{/if}
					</a>
				{/each}
			</nav>
		</aside>

		<main class="min-w-0 flex-1">
			{#if !data.databaseConfigured}
				<div
					class="mb-6 border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900"
					role="status"
				>
					<strong>Database not connected:</strong> Set <code>DATABASE_URL</code> in <code>.env</code>,
					run <code>npm run db:push</code> and <code>npm run db:seed</code> to enable live CRUD persistence.
				</div>
			{/if}
			{@render children()}
		</main>
	</div>
</div>
