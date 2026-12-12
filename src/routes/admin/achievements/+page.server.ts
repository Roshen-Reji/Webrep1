import { fail } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import { requireRole } from '$lib/server/auth';
import {
	assertSocietyOwnership,
	buildPendingPatch,
	CONTENT_EDITOR_ROLES,
	isReadOnlyViewer,
	resolveScopedSocietyId
} from '$lib/server/admin-content';
import { db, hasDatabaseUrl } from '$lib/server/db';
import { achievements } from '$lib/server/db/schema';
import { notifyFacultyOfSubmission } from '$lib/server/approvals';
import { revalidateTargets } from '$lib/server/revalidate';
import { achievementInputSchema } from '$lib/validation/admin';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	if (!hasDatabaseUrl()) {
		return { achievements: [], readOnly: isReadOnlyViewer(user) };
	}

	const rows =
		user.role === 'society_lead' && user.assignedSocietyId
			? await db
					.select()
					.from(achievements)
					.where(eq(achievements.societyId, user.assignedSocietyId))
					.orderBy(desc(achievements.year), desc(achievements.createdAt))
			: await db
					.select()
					.from(achievements)
					.orderBy(desc(achievements.year), desc(achievements.createdAt));

	return {
		achievements: rows,
		readOnly: isReadOnlyViewer(user)
	};
};

export const actions: Actions = {
	save: async ({ locals, request, url }) => {
		const actor = requireRole(locals, CONTENT_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const id = fd.get('id')?.toString().trim() || null;
		const publishDirectly = actor.role === 'super_admin' && fd.get('publishDirectly') === 'on';

		const parsed = achievementInputSchema.safeParse({
			title: fd.get('title'),
			slug: fd.get('slug'),
			year: fd.get('year'),
			summary: fd.get('summary'),
			storyMarkdown: fd.get('storyMarkdown'),
			societyId: fd.get('societyId') ?? '',
			coverImageUrl: fd.get('coverImageUrl') ?? '',
			coverBlurhash: fd.get('coverBlurhash') ?? '',
			isFeatured: fd.get('isFeatured') === 'on',
			showInMemoryLane: fd.get('showInMemoryLane') === 'on'
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid achievement fields.' });
		}

		const scopedSocietyId = resolveScopedSocietyId(actor, parsed.data.societyId);

		try {
			if (id) {
				const existing = (
					await db.select().from(achievements).where(eq(achievements.id, id)).limit(1)
				)[0];
				if (!existing) return fail(404, { error: 'Achievement not found.' });
				assertSocietyOwnership(actor, existing.societyId);

				const proposed = {
					...parsed.data,
					societyId: scopedSocietyId
				};

				if (existing.approvalStatus === 'approved' && !publishDirectly) {
					const patch = buildPendingPatch(existing as unknown as Record<string, unknown>, proposed);
					if (Object.keys(patch).length === 0) return { success: 'No changes detected.' };

					await db
						.update(achievements)
						.set({
							pendingPatch: patch,
							submittedById: actor.id,
							updatedAt: new Date()
						})
						.where(eq(achievements.id, existing.id));

					void notifyFacultyOfSubmission({
						entityType: 'achievement',
						title: parsed.data.title,
						submittedByName: actor.name,
						isPatch: true
					});

					return { success: 'Staged non-destructive achievement edit for Faculty review.' };
				}

				await db
					.update(achievements)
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
					.where(eq(achievements.id, existing.id));

				if (publishDirectly) {
					await revalidateTargets([{ entityType: 'achievement' }], url.origin);
				} else {
					void notifyFacultyOfSubmission({
						entityType: 'achievement',
						title: parsed.data.title,
						submittedByName: actor.name
					});
				}

				return {
					success: publishDirectly
						? 'Achievement updated and published directly.'
						: 'Achievement updated and queued for Faculty approval.'
				};
			}

			await db.insert(achievements).values({
				id: `ach_${crypto.randomUUID().slice(0, 12)}`,
				...parsed.data,
				societyId: scopedSocietyId,
				approvalStatus: publishDirectly ? 'approved' : 'pending_approval',
				submittedById: actor.id,
				reviewedById: publishDirectly ? actor.id : null,
				reviewedAt: publishDirectly ? new Date() : null
			});

			if (publishDirectly) {
				await revalidateTargets([{ entityType: 'achievement' }], url.origin);
			} else {
				void notifyFacultyOfSubmission({
					entityType: 'achievement',
					title: parsed.data.title,
					submittedByName: actor.name
				});
			}

			return {
				success: publishDirectly
					? 'Achievement created and published directly.'
					: 'Achievement submitted to the Faculty Approval Queue.'
			};
		} catch (err) {
			console.error('Achievement save failed:', err);
			return fail(400, { error: 'Could not save achievement (slug may already exist).' });
		}
	},

	delete: async ({ locals, request, url }) => {
		const actor = requireRole(locals, CONTENT_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const id = fd.get('id')?.toString();
		if (!id) return fail(400, { error: 'Missing achievement ID.' });

		const existing = (await db.select().from(achievements).where(eq(achievements.id, id)).limit(1))[0];
		if (!existing) return fail(404, { error: 'Achievement not found.' });
		assertSocietyOwnership(actor, existing.societyId);

		if (existing.approvalStatus === 'approved' && actor.role !== 'super_admin') {
			return fail(403, { error: 'Only super_admin can delete a published achievement.' });
		}

		await db.delete(achievements).where(eq(achievements.id, id));
		if (existing.approvalStatus === 'approved') {
			await revalidateTargets([{ entityType: 'achievement' }], url.origin);
		}
		return { success: 'Achievement deleted.' };
	}
};
