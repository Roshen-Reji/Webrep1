<script lang="ts">
	import { ArrowUpRight, Award, BookOpen, Globe, Mail, X } from 'lucide-svelte';

	let {
		open = $bindable(false),
		branchName = 'IEEE SB CE KGR',
		joinIeeeUrl = 'https://www.ieee.org/membership/join/index.html',
		contactEmail = 'sb.cek@ieee.org'
	}: {
		open: boolean;
		branchName?: string;
		joinIeeeUrl?: string;
		contactEmail?: string;
	} = $props();

	let dialogEl: HTMLDialogElement | undefined = $state();

	$effect(() => {
		const el = dialogEl;
		if (!el) return;
		if (open && !el.open) {
			el.showModal();
		} else if (!open && el.open) {
			el.close();
		}
	});

	function close() {
		open = false;
	}
</script>

<dialog
	bind:this={dialogEl}
	onclose={() => {
		open = false;
	}}
	onclick={(e) => {
		if (e.target === dialogEl) close();
	}}
	aria-labelledby="join-ieee-modal-title"
	class="m-auto w-[min(100%-2rem,36rem)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0 text-[var(--ieee-navy)] shadow-2xl"
>
	<div class="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-6 py-4">
		<div class="flex items-center justify-between gap-3">
			<span class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
				&gt;&gt;&gt; JOIN IEEE // STUDENT MEMBERSHIP
			</span>
			<button
				type="button"
				onclick={close}
				aria-label="Close Join IEEE dialog"
				class="inline-flex h-8 w-8 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ieee-navy)] hover:border-[var(--ieee-blue)]"
			>
				<X class="h-4 w-4" aria-hidden="true" />
			</button>
		</div>
		<h2
			id="join-ieee-modal-title"
			class="mt-2 font-[var(--font-display)] text-2xl font-bold tracking-tight"
		>
			Become an IEEE Member at CE Kidangoor
		</h2>
	</div>

	<div class="space-y-5 p-6">
		<div class="grid gap-3 sm:grid-cols-3">
			<div class="border border-[var(--border-hairline)] p-3">
				<BookOpen class="h-4 w-4 text-[var(--ieee-blue)]" aria-hidden="true" />
				<p class="mt-2 text-xs font-semibold">IEEE Xplore &amp; eLearning</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">Access research &amp; technical courses.</p>
			</div>
			<div class="border border-[var(--border-hairline)] p-3">
				<Award class="h-4 w-4 text-[var(--ieee-cyan)]" aria-hidden="true" />
				<p class="mt-2 text-xs font-semibold">Grants &amp; Scholarships</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">Student travel &amp; project funding.</p>
			</div>
			<div class="border border-[var(--border-hairline)] p-3">
				<Globe class="h-4 w-4 text-[var(--ieee-blue)]" aria-hidden="true" />
				<p class="mt-2 text-xs font-semibold">@ieee.org Alias</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">Official global member identity.</p>
			</div>
		</div>

		<ol class="space-y-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-sm">
			<li class="flex gap-3">
				<span class="font-mono text-xs font-semibold text-[var(--ieee-blue)]">01</span>
				<span>Create an IEEE Student account on the official membership portal.</span>
			</li>
			<li class="flex gap-3">
				<span class="font-mono text-xs font-semibold text-[var(--ieee-blue)]">02</span>
				<span>Select <strong>College of Engineering Kidangoor</strong> as your Student Branch.</span>
			</li>
			<li class="flex gap-3">
				<span class="font-mono text-xs font-semibold text-[var(--ieee-blue)]">03</span>
				<span>Add optional CS / WIE chapters &amp; reach out to {branchName} for onboarding.</span>
			</li>
		</ol>

		<div class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
			<a
				href={joinIeeeUrl}
				target="_blank"
				rel="noopener noreferrer"
				class="btn-join-shimmer inline-flex items-center justify-center gap-2 bg-[var(--ieee-blue)] px-5 py-2.5 text-sm font-semibold text-white"
			>
				<span>Proceed to IEEE Portal</span>
				<ArrowUpRight class="h-4 w-4" aria-hidden="true" />
			</a>

			<div class="flex items-center gap-3 text-xs">
				<a
					href="/join"
					onclick={close}
					class="font-medium text-[var(--ieee-blue)] hover:underline"
				>
					Full Membership Guide
				</a>
				<span aria-hidden="true" class="text-[var(--border-hairline)]">|</span>
				<a
					href={`mailto:${contactEmail}`}
					class="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--ieee-navy)]"
				>
					<Mail class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Ask {contactEmail}</span>
				</a>
			</div>
		</div>
	</div>
</dialog>
