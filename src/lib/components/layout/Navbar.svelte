<script lang="ts">
	import { onMount } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { page } from '$app/state';
	import { ArrowUpRight, Menu, Moon, Sun, X } from 'lucide-svelte';

	let {
		branchName = 'IEEE SB CE KGR',
		foundingYear = 2015,
		onOpenJoinModal
	}: {
		branchName?: string;
		foundingYear?: number;
		onOpenJoinModal?: () => void;
	} = $props();

	const NAV_LINKS = [
		{ href: '/events', label: 'Events' },
		{ href: '/societies', label: 'Societies' },
		{ href: '/execom', label: 'Execom' },
		{ href: '/achievements', label: 'Achievements' },
		{ href: '/gallery', label: 'Gallery' },
		{ href: '/about', label: 'About' }
	] as const;

	const IEEE_UTILITY_LINKS = [
		{ href: 'https://www.ieee.org/', label: 'IEEE.org' },
		{ href: 'https://ieeexplore.ieee.org/', label: 'IEEE Xplore' },
		{ href: 'https://standards.ieee.org/', label: 'IEEE Standards' },
		{ href: 'https://spectrum.ieee.org/', label: 'IEEE Spectrum' },
		{ href: 'https://ieeekerala.org/', label: 'IEEE Kerala Section' },
		{ href: 'https://www.ieeer10.org/', label: 'IEEE Region 10' }
	] as const;

	let isDark = $state(false);
	let mobileOpen = $state(false);

	const joinScale = new Spring(1, { stiffness: 0.3, damping: 0.6 });
	const drawerOffset = new Spring(100, { stiffness: 0.22, damping: 0.85 });

	const currentPath = $derived(page.url.pathname);

	function isActiveRoute(href: string): boolean {
		return currentPath === href || currentPath.startsWith(`${href}/`);
	}

	function toggleTheme() {
		const nextDark = !isDark;
		isDark = nextDark;
		document.documentElement.classList.toggle('dark', nextDark);
		try {
			localStorage.setItem('ieee-cek-theme', nextDark ? 'dark' : 'light');
		} catch {
			// ignore storage failure
		}
	}

	function openDrawer() {
		mobileOpen = true;
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		drawerOffset.set(0, reduced ? { instant: true } : undefined);
	}

	function closeDrawer() {
		mobileOpen = false;
		const reduced =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		drawerOffset.set(100, reduced ? { instant: true } : undefined);
	}

	function handleJoinClick() {
		closeDrawer();
		if (onOpenJoinModal) {
			onOpenJoinModal();
		}
	}

	onMount(() => {
		isDark = document.documentElement.classList.contains('dark');
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && mobileOpen) {
				closeDrawer();
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	$effect(() => {
		currentPath;
		if (mobileOpen) {
			closeDrawer();
		}
	});
</script>

<!-- Top IEEE Global Utility Strip (Desktop) -->
<div class="hidden border-b border-slate-800 bg-[#0B1F3A] text-slate-200 md:block">
	<div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 sm:px-6">
		<nav aria-label="IEEE Global Resources" class="flex flex-wrap items-center gap-x-4 gap-y-1">
			{#each IEEE_UTILITY_LINKS as item, idx}
				{#if idx > 0}
					<span aria-hidden="true" class="text-slate-600">|</span>
				{/if}
				<a
					href={item.href}
					target="_blank"
					rel="noopener noreferrer"
					class="font-mono text-[11px] tracking-wide text-slate-300 transition-colors hover:text-white"
				>
					{item.label}
				</a>
			{/each}
		</nav>
		<span aria-hidden="true" class="font-mono text-[11px] text-sky-300">
			EST. {foundingYear} • CE KIDANGOOR
		</span>
	</div>
</div>

<!-- Sticky Glass Navbar -->
<header
	class="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--glass-bg)] backdrop-blur-md"
>
	<div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
		<!-- Brand -->
		<a
			href="/"
			class="group flex items-center gap-3 text-[var(--ieee-navy)]"
			aria-label="{branchName} Home"
		>
			<span
				class="flex h-9 w-9 shrink-0 items-center justify-center border border-[var(--ieee-blue)] bg-[var(--ieee-blue)] text-white transition-transform duration-200 group-hover:scale-105"
			>
				<svg
					viewBox="0 0 24 24"
					class="h-5 w-5"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					aria-hidden="true"
				>
					<path d="M12 2L20 12L12 22L4 12Z" />
					<circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
				</svg>
			</span>
			<span class="flex flex-col leading-none">
				<span class="font-[var(--font-display)] text-base font-bold tracking-tight sm:text-lg">
					{branchName}
				</span>
				<span class="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
					Est. {foundingYear} // R10 Kerala
				</span>
			</span>
		</a>

		<!-- Desktop Navigation -->
		<nav aria-label="Main Navigation" class="hidden items-center gap-1 lg:flex">
			{#each NAV_LINKS as item}
				{@const active = isActiveRoute(item.href)}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class={`relative px-3.5 py-2 text-sm font-medium transition-colors ${
						active
							? 'text-[var(--ieee-blue)]'
							: 'text-[var(--text-muted)] hover:text-[var(--ieee-navy)]'
					}`}
				>
					{item.label}
					{#if active}
						<span
							aria-hidden="true"
							class="absolute right-3.5 bottom-0 left-3.5 h-0.5 bg-[var(--ieee-blue)]"
						></span>
					{/if}
				</a>
			{/each}
		</nav>

		<!-- Actions -->
		<div class="flex items-center gap-2 sm:gap-3">
			<button
				type="button"
				onclick={toggleTheme}
				aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
				class="inline-flex h-9 w-9 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ieee-navy)] transition-colors hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
			>
				{#if isDark}
					<Sun class="h-4 w-4" aria-hidden="true" />
				{:else}
					<Moon class="h-4 w-4" aria-hidden="true" />
				{/if}
			</button>

			{#if onOpenJoinModal}
				<button
					type="button"
					onclick={handleJoinClick}
					onpointerdown={() => joinScale.set(0.96)}
					onpointerup={() => joinScale.set(1)}
					onpointerleave={() => joinScale.set(1)}
					style:transform={`scale(${joinScale.current})`}
					class="btn-join-shimmer hidden items-center gap-1.5 bg-[var(--ieee-blue)] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-95 sm:inline-flex"
				>
					<span>Join IEEE</span>
					<ArrowUpRight class="h-4 w-4" aria-hidden="true" />
				</button>
			{:else}
				<a
					href="/join"
					class="btn-join-shimmer hidden items-center gap-1.5 bg-[var(--ieee-blue)] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-95 sm:inline-flex"
				>
					<span>Join IEEE</span>
					<ArrowUpRight class="h-4 w-4" aria-hidden="true" />
				</a>
			{/if}

			<button
				type="button"
				onclick={() => (mobileOpen ? closeDrawer() : openDrawer())}
				aria-label={mobileOpen ? 'Close menu' : 'Open navigation menu'}
				aria-expanded={mobileOpen}
				aria-controls="mobile-nav-drawer"
				class="inline-flex h-9 w-9 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ieee-navy)] transition-colors hover:border-[var(--ieee-blue)] lg:hidden"
			>
				{#if mobileOpen}
					<X class="h-4 w-4" aria-hidden="true" />
				{:else}
					<Menu class="h-4 w-4" aria-hidden="true" />
				{/if}
			</button>
		</div>
	</div>
</header>

<!-- Mobile Slide-Over Sheet -->
{#if mobileOpen || drawerOffset.current < 99.5}
	<div
		class={`fixed inset-0 z-50 lg:hidden ${mobileOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
		role="dialog"
		aria-modal="true"
		aria-label="Mobile Navigation"
	>
		<!-- Backdrop -->
		<button
			type="button"
			aria-label="Close navigation menu"
			onclick={closeDrawer}
			style:opacity={Math.max(0, (100 - drawerOffset.current) / 100)}
			class="fixed inset-0 bg-[#0B1F3A]/55 backdrop-blur-xs"
		></button>

		<!-- Drawer -->
		<aside
			id="mobile-nav-drawer"
			style:transform={`translate3d(${drawerOffset.current}%, 0, 0)`}
			class="fixed top-0 right-0 bottom-0 flex w-full max-w-xs flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl"
		>
			<div class="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-4">
				<div>
					<p class="font-[var(--font-display)] text-sm font-bold text-[var(--ieee-navy)]">
						{branchName}
					</p>
					<p class="font-mono text-[10px] uppercase tracking-wider text-[var(--ieee-blue)]">
						[ EST. {foundingYear} // NAVIGATION ]
					</p>
				</div>
				<button
					type="button"
					onclick={closeDrawer}
					aria-label="Close menu"
					class="inline-flex h-9 w-9 items-center justify-center border border-[var(--border-hairline)] text-[var(--ieee-navy)]"
				>
					<X class="h-4 w-4" aria-hidden="true" />
				</button>
			</div>

			<nav aria-label="Mobile Menu" class="flex-1 space-y-1 overflow-y-auto px-4 py-5">
				<a
					href="/"
					aria-current={currentPath === '/' ? 'page' : undefined}
					class={`flex items-center justify-between border px-3.5 py-3 text-sm font-medium ${
						currentPath === '/'
							? 'border-[var(--ieee-blue)] bg-[var(--ieee-blue-soft)] text-[var(--ieee-blue)]'
							: 'border-transparent text-[var(--ieee-navy)] hover:bg-[var(--bg-canvas)]'
					}`}
				>
					<span>Home</span>
					<span aria-hidden="true" class="font-mono text-xs text-[var(--text-muted)]">00</span>
				</a>

				{#each NAV_LINKS as item, idx}
					{@const active = isActiveRoute(item.href)}
					<a
						href={item.href}
						aria-current={active ? 'page' : undefined}
						class={`flex items-center justify-between border px-3.5 py-3 text-sm font-medium ${
							active
								? 'border-[var(--ieee-blue)] bg-[var(--ieee-blue-soft)] text-[var(--ieee-blue)]'
								: 'border-transparent text-[var(--ieee-navy)] hover:bg-[var(--bg-canvas)]'
						}`}
					>
						<span>{item.label}</span>
						<span aria-hidden="true" class="font-mono text-xs text-[var(--text-muted)]">
							0{idx + 1}
						</span>
					</a>
				{/each}

				<div class="mt-4 border-t border-[var(--border-hairline)] pt-4">
					<p class="px-1 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
						IEEE Global Network
					</p>
					<div class="mt-2 grid grid-cols-2 gap-1.5">
						{#each IEEE_UTILITY_LINKS as link}
							<a
								href={link.href}
								target="_blank"
								rel="noopener noreferrer"
								class="border border-[var(--border-hairline)] px-2.5 py-2 font-mono text-[11px] text-[var(--text-muted)] hover:border-[var(--ieee-blue)] hover:text-[var(--ieee-blue)]"
							>
								{link.label}
							</a>
						{/each}
					</div>
				</div>
			</nav>

			<!-- Sticky Bottom Join IEEE CTA in Mobile Drawer -->
			<div class="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
				{#if onOpenJoinModal}
					<button
						type="button"
						onclick={handleJoinClick}
						class="btn-join-shimmer flex w-full items-center justify-center gap-2 bg-[var(--ieee-blue)] px-4 py-3 text-sm font-semibold text-white"
					>
						<span>Join IEEE</span>
						<ArrowUpRight class="h-4 w-4" aria-hidden="true" />
					</button>
				{:else}
					<a
						href="/join"
						class="btn-join-shimmer flex w-full items-center justify-center gap-2 bg-[var(--ieee-blue)] px-4 py-3 text-sm font-semibold text-white"
					>
						<span>Join IEEE</span>
						<ArrowUpRight class="h-4 w-4" aria-hidden="true" />
					</a>
				{/if}
			</div>
		</aside>
	</div>
{/if}
