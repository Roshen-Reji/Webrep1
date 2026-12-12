import { fail } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import { requireRole } from '$lib/server/auth';
import {
	buildPendingPatch,
	isReadOnlyViewer,
	WEBSITES_EDITOR_ROLES
} from '$lib/server/admin-content';
import { db, hasDatabaseUrl } from '$lib/server/db';
import { websites } from '$lib/server/db/schema';
import { notifyFacultyOfSubmission } from '$lib/server/approvals';
import { revalidateTargets } from '$lib/server/revalidate';
import { validateExternalHttpUrl } from '$lib/server/websites';
import { websiteInputSchema } from '$lib/validation/admin';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, ['super_admin', 'webmaster', 'faculty'], url.pathname);
	if (!hasDatabaseUrl()) {
		return { websites: [], readOnly: isReadOnlyViewer(actor) };
	}

	const rows = await db.select().from(websites).orderBy(desc(websites.createdAt));
	return {
		websites: rows,
		readOnly: isReadOnlyViewer(actor)
	};
};

export const actions: Actions = {
	save: async ({ locals, request, url }) => {
		const actor = requireRole(locals, WEBSITES_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const id = fd.get('id')?.toString().trim() || null;
		const publishDirectly = actor.role === 'super_admin' && fd.get('publishDirectly') === 'on';

		const parsed = websiteInputSchema.safeParse({
			slug: fd.get('slug'),
			title: fd.get('title'),
			targetUrl: fd.get('targetUrl'),
			mode: fd.get('mode') ?? 'redirect',
			isProtectedOrigin: fd.get('isProtectedOrigin') === 'true' || fd.get('isProtectedOrigin') === 'on'
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid website route fields.' });
		}

		try {
			validateExternalHttpUrl(parsed.data.targetUrl);
		} catch (err) {
			return fail(400, {
				error: err instanceof Error ? err.message : 'Invalid external target URL.'
			});
		}

		const safeMode =
			parsed.data.mode === 'rewrite' && parsed.data.isProtectedOrigin
				? 'redirect'
				: parsed.data.mode;

		try {
			if (id) {
				const existing = (await db.select().from(websites).where(eq(websites.id, id)).limit(1))[0];
				if (!existing) return fail(404, { error: 'Website entry not found.' });

				const proposed = {
					slug: parsed.data.slug,
					title: parsed.data.title,
					targetUrl: parsed.data.targetUrl,
					mode: safeMode,
					isProtectedOrigin: parsed.data.isProtectedOrigin
				};

				if (existing.approvalStatus === 'approved' && !publishDirectly) {
					const patch = buildPendingPatch(existing as unknown as Record<string, unknown>, proposed);
					if (Object.keys(patch).length === 0) return { success: 'No changes detected.' };

					await db
						.update(websites)
						.set({
							pendingPatch: patch,
							submittedById: actor.id,
							updatedAt: new Date()
						})
						.where(eq(websites.id, existing.id));

					void notifyFacultyOfSubmission({
						entityType: 'website',
						title: `/${parsed.data.slug}`,
						submittedByName: actor.name,
						isPatch: true
					});

					return { success: 'Staged non-destructive website route edit for Faculty approval.' };
				}

				await db
					.update(websites)
					.set({
						...proposed,
						approvalStatus: publishDirectly ? 'approved' : 'pending_approval',
						pendingPatch: null,
						submittedById: actor.id,
						reviewedById: publishDirectly ? actor.id : null,
						reviewedAt: publishDirectly ? new Date() : null,
						reviewNote: null,
						updatedAt: new Date()
					})
					.where(eq(websites.id, existing.id));

				if (publishDirectly) {
					await revalidateTargets([{ entityType: 'website', slug: parsed.data.slug }], url.origin);
				} else {
					void notifyFacultyOfSubmission({
						entityType: 'website',
						title: `/${parsed.data.slug}`,
						submittedByName: actor.name
					});
				}

				return {
					success: publishDirectly
						? 'Website route updated and published directly.'
						: 'Website route updated and queued for Faculty approval.'
				};
			}

			await db.insert(websites).values({
				id: `web_${crypto.randomUUID().slice(0, 12)}`,
				slug: parsed.data.slug,
				title: parsed.data.title,
				targetUrl: parsed.data.targetUrl,
				mode: safeMode,
				isProtectedOrigin: parsed.data.isProtectedOrigin,
				approvalStatus: publishDirectly ? 'approved' : 'pending_approval',
				submittedById: actor.id,
				reviewedById: publishDirectly ? actor.id : null,
				reviewedAt: publishDirectly ? new Date() : null
			});

			if (publishDirectly) {
				await revalidateTargets([{ entityType: 'website', slug: parsed.data.slug }], url.origin);
			} else {
				void notifyFacultyOfSubmission({
					entityType: 'website',
					title: `/${parsed.data.slug}`,
					submittedByName: actor.name
				});
			}

			return {
				success:
					safeMode !== parsed.data.mode
						? 'Protected origin detected; saved as safe HTTP 307 redirect.'
						: publishDirectly
							? 'Website route created and published directly.'
							: 'Website route submitted to the Faculty Approval Queue.'
			};
		} catch (err) {
			console.error('Website save failed:', err);
			return fail(400, { error: 'Could not save website route (slug may already exist).' });
		}
	},

	delete: async ({ locals, request, url }) => {
		const actor = requireRole(locals, WEBSITES_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const id = fd.get('id')?.toString();
		if (!id) return fail(400, { error: 'Missing website ID.' });

		const existing = (await db.select().from(websites).where(eq(websites.id, id)).limit(1))[0];
		if (!existing) return fail(404, { error: 'Website entry not found.' });

		if (existing.approvalStatus === 'approved' && actor.role !== 'super_admin') {
			return fail(403, { error: 'Only super_admin can delete an approved website route.' });
		}

		await db.delete(websites).where(eq(websites.id, id));
		if (existing.approvalStatus === 'approved') {
			await revalidateTargets([{ entityType: 'website', slug: existing.slug }], url.origin);
		}
		return { success: 'Website route deleted.' };
	}
};
