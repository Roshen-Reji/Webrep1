<script lang="ts">
	import { enhance } from '$app/forms';
	import { Lock, LogIn, ShieldAlert } from 'lucide-svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let submitting = $state(false);
</script>

<svelte:head>
	<title>Admin & Faculty Login — IEEE SB CE KGR</title>
</svelte:head>

<main class="min-h-screen flex items-center justify-center px-4 py-12">
	<div class="w-full max-w-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-xs">
		<div class="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
			<span class="font-mono text-xs uppercase tracking-wider text-[var(--ieee-blue)]">
				[ AUTH // INVITE-ONLY ]
			</span>
			<Lock class="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
		</div>

		<h1 class="mt-5 font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ieee-navy)]">
			Governance Portal
		</h1>
		<p class="mt-1.5 text-sm text-[var(--text-muted)]">
			Sign in with your invited Execom, Webmaster, or Faculty Advisor account.
		</p>

		{#if !data.databaseConfigured}
			<div
				class="mt-4 flex items-start gap-2.5 border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
				role="status"
			>
				<ShieldAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
				<span>
					<code>DATABASE_URL</code> is not configured yet. Configure <code>.env</code>, push the schema,
					and run <code>npm run db:seed</code> before signing in.
				</span>
			</div>
		{/if}

		{#if form?.error}
			<div
				class="mt-4 border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
				role="alert"
			>
				{form.error}
			</div>
		{/if}

		<form
			method="POST"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
			class="mt-6 space-y-4"
		>
			<input type="hidden" name="next" value={data.next} />

			<div>
				<label for="email" class="block font-mono text-xs uppercase tracking-wide text-[var(--text-muted)]">
					Email
				</label>
				<input
					id="email"
					name="email"
					type="email"
					required
					autocomplete="email"
					value={form?.email ?? ''}
					placeholder="webmaster@ieee.ce-kgr.org"
					class="mt-1.5 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--ieee-navy)] outline-none transition focus:border-[var(--ieee-blue)]"
				/>
			</div>

			<div>
				<label for="password" class="block font-mono text-xs uppercase tracking-wide text-[var(--text-muted)]">
					Password
				</label>
				<input
					id="password"
					name="password"
					type="password"
					required
					minlength={8}
					autocomplete="current-password"
					class="mt-1.5 w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--ieee-navy)] outline-none transition focus:border-[var(--ieee-blue)]"
				/>
			</div>

			<button
				type="submit"
				disabled={submitting}
				class="inline-flex w-full items-center justify-center gap-2 bg-[var(--ieee-blue)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
			>
				<LogIn class="h-4 w-4" aria-hidden="true" />
				{submitting ? 'Signing in...' : 'Sign In'}
			</button>
		</form>

		<div class="mt-6 border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--text-muted)]">
			<a href="/" class="hover:text-[var(--ieee-blue)]">← Back to IEEE SB CE KGR</a>
		</div>
	</div>
</main>
