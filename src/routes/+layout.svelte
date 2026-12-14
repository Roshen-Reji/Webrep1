<script lang="ts">
	import '../app.css';
	import { setContext, type Snippet } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import Footer from '$lib/components/layout/Footer.svelte';
	import JoinIeeeModal from '$lib/components/layout/JoinIeeeModal.svelte';
	import Navbar from '$lib/components/layout/Navbar.svelte';
	import YutoriScrollbar from '$lib/components/tactile/YutoriScrollbar.svelte';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	let joinModalOpen = $state(false);

	function openJoinModal() {
		joinModalOpen = true;
	}

	setContext('join-ieee-modal', { open: openJoinModal });

	const isWorkspaceShell = $derived(
		page.url.pathname === '/login' || page.url.pathname.startsWith('/admin')
	);

	onNavigate((navigation) => {
		if (
			typeof document === 'undefined' ||
			!document.startViewTransition ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
			navigation.from?.url.href === navigation.to?.url.href
		) {
			return;
		}

		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

{#if isWorkspaceShell}
	{@render children()}
{:else}
	<div class="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ieee-navy)]">
		<a
			href="#main-content"
			class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-[var(--ieee-blue)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
		>
			Skip to main content
		</a>

		<YutoriScrollbar />

		<Navbar
			branchName={data.siteSettings.branchName}
			foundingYear={data.siteSettings.foundingYear}
			onOpenJoinModal={openJoinModal}
		/>

		<main id="main-content" class="flex-1">
			{@render children()}
		</main>

		<Footer
			branchName={data.siteSettings.branchName}
			foundingYear={data.siteSettings.foundingYear}
			contactEmail={data.siteSettings.contactEmail}
			joinIeeeUrl={data.siteSettings.joinIeeeUrl}
			societies={data.societies}
			onOpenJoinModal={openJoinModal}
		/>

		<JoinIeeeModal
			bind:open={joinModalOpen}
			branchName={data.siteSettings.branchName}
			joinIeeeUrl={data.siteSettings.joinIeeeUrl}
			contactEmail={data.siteSettings.contactEmail}
		/>
	</div>
{/if}
