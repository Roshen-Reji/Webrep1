import { fail } from '@sveltejs/kit';
import { asc, desc, eq } from 'drizzle-orm';
import { requireRole } from '$lib/server/auth';
import {
	assertSocietyOwnership,
	buildPendingPatch,
	CONTENT_EDITOR_ROLES,
	isReadOnlyViewer,
	resolveScopedSocietyId
} from '$lib/server/admin-content';
import { db, hasDatabaseUrl } from '$lib/server/db';
import { approvalBatches, committeeYears, members } from '$lib/server/db/schema';
import { notifyFacultyOfSubmission } from '$lib/server/approvals';
import { revalidateTargets } from '$lib/server/revalidate';
import { bulkMembersSchema, memberInputSchema } from '$lib/validation/admin';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	if (!hasDatabaseUrl()) {
		return { members: [], years: [], readOnly: isReadOnlyViewer(user) };
	}

	const [years, rows] = await Promise.all([
		db.select().from(committeeYears).orderBy(asc(committeeYears.sortOrder)),
		user.role === 'society_lead' && user.assignedSocietyId
			? db
					.select()
					.from(members)
					.where(eq(members.societyId, user.assignedSocietyId))
					.orderBy(asc(members.sortOrder), desc(members.createdAt))
			: db.select().from(members).orderBy(asc(members.sortOrder), desc(members.createdAt))
	]);

	return {
		members: rows,
		years,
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

		const parsed = memberInputSchema.safeParse({
			name: fd.get('name'),
			role: fd.get('role'),
			societyId: fd.get('societyId') ?? '',
			termYearId: fd.get('termYearId'),
			imageUrl: fd.get('imageUrl') ?? '',
			blurhash: fd.get('blurhash') ?? '',
			linkedinUrl: fd.get('linkedinUrl') ?? '',
			githubUrl: fd.get('githubUrl') ?? '',
			portfolioUrl: fd.get('portfolioUrl') ?? '',
			sortOrder: fd.get('sortOrder') ?? 0
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid member fields.' });
		}

		const scopedSocietyId = resolveScopedSocietyId(actor, parsed.data.societyId);

		if (id) {
			const existing = (await db.select().from(members).where(eq(members.id, id)).limit(1))[0];
			if (!existing) return fail(404, { error: 'Member not found.' });
			assertSocietyOwnership(actor, existing.societyId);

			const proposed = {
				...parsed.data,
				societyId: scopedSocietyId
			};

			if (existing.approvalStatus === 'approved' && !publishDirectly) {
				const patch = buildPendingPatch(existing as unknown as Record<string, unknown>, proposed);
				if (Object.keys(patch).length === 0) return { success: 'No changes detected.' };

				await db
					.update(members)
					.set({
						pendingPatch: patch,
						submittedById: actor.id,
						updatedAt: new Date()
					})
					.where(eq(members.id, existing.id));

				void notifyFacultyOfSubmission({
					entityType: 'member',
					title: parsed.data.name,
					submittedByName: actor.name,
					isPatch: true
				});

				return { success: 'Staged non-destructive member edit for Faculty approval.' };
			}

			await db
				.update(members)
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
				.where(eq(members.id, existing.id));

			if (publishDirectly) {
				await revalidateTargets([{ entityType: 'member' }], url.origin);
			} else {
				void notifyFacultyOfSubmission({
					entityType: 'member',
					title: parsed.data.name,
					submittedByName: actor.name
				});
			}

			return {
				success: publishDirectly
					? 'Member updated and published directly.'
					: 'Member updated and queued for Faculty approval.'
			};
		}

		await db.insert(members).values({
			id: `mem_${crypto.randomUUID().slice(0, 12)}`,
			...parsed.data,
			societyId: scopedSocietyId,
			approvalStatus: publishDirectly ? 'approved' : 'pending_approval',
			submittedById: actor.id,
			reviewedById: publishDirectly ? actor.id : null,
			reviewedAt: publishDirectly ? new Date() : null
		});

		if (publishDirectly) {
			await revalidateTargets([{ entityType: 'member' }], url.origin);
		} else {
			void notifyFacultyOfSubmission({
				entityType: 'member',
				title: parsed.data.name,
				submittedByName: actor.name
			});
		}

		return {
			success: publishDirectly
				? 'Member created and published directly.'
				: 'Member submitted to the Faculty Approval Queue.'
		};
	},

	bulkCreate: async ({ locals, request, url }) => {
		const actor = requireRole(locals, CONTENT_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		let rawRows: unknown;
		try {
			rawRows = JSON.parse(fd.get('rowsJson')?.toString() || '[]');
		} catch {
			return fail(400, { error: 'Invalid bulk roster JSON.' });
		}

		const parsed = bulkMembersSchema.safeParse({
			batchTitle: fd.get('batchTitle'),
			termYearId: fd.get('termYearId'),
			members: rawRows
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid bulk Execom rows.' });
		}

		const batchId = `batch_${crypto.randomUUID().slice(0, 12)}`;

		await db.transaction(async (tx) => {
			await tx.insert(approvalBatches).values({
				id: batchId,
				title: parsed.data.batchTitle,
				entityType: 'member',
				status: 'pending_approval',
				submittedById: actor.id
			});

			for (const row of parsed.data.members) {
				const scopedSocietyId = resolveScopedSocietyId(actor, row.societyId);
				await tx.insert(members).values({
					id: `mem_${crypto.randomUUID().slice(0, 12)}`,
					name: row.name,
					role: row.role,
					societyId: scopedSocietyId,
					termYearId: parsed.data.termYearId,
					imageUrl: row.imageUrl,
					blurhash: row.blurhash,
					linkedinUrl: row.linkedinUrl,
					githubUrl: row.githubUrl,
					portfolioUrl: row.portfolioUrl,
					sortOrder: row.sortOrder,
					approvalStatus: 'pending_approval',
					batchId,
					submittedById: actor.id
				});
			}
		});

		void notifyFacultyOfSubmission({
			entityType: 'member',
			title: parsed.data.batchTitle,
			submittedByName: actor.name,
			isBatch: true,
			itemCount: parsed.data.members.length
		});

		return {
			success: `Submitted ${parsed.data.members.length} Execom members as 1 approval batch (${parsed.data.batchTitle}).`
		};
	},

	delete: async ({ locals, request, url }) => {
		const actor = requireRole(locals, CONTENT_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const id = fd.get('id')?.toString();
		if (!id) return fail(400, { error: 'Missing member ID.' });

		const existing = (await db.select().from(members).where(eq(members.id, id)).limit(1))[0];
		if (!existing) return fail(404, { error: 'Member not found.' });
		assertSocietyOwnership(actor, existing.societyId);

		if (existing.approvalStatus === 'approved' && actor.role !== 'super_admin') {
			return fail(403, { error: 'Only super_admin can delete an approved member.' });
		}

		await db.delete(members).where(eq(members.id, id));
		if (existing.approvalStatus === 'approved') {
			await revalidateTargets([{ entityType: 'member' }], url.origin);
		}
		return { success: 'Member removed.' };
	}
};
