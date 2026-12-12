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
import { approvalBatches, events, gallery } from '$lib/server/db/schema';
import { notifyFacultyOfSubmission } from '$lib/server/approvals';
import { revalidateTargets } from '$lib/server/revalidate';
import { galleryBatchInputSchema, galleryItemInputSchema } from '$lib/validation/admin';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	if (!hasDatabaseUrl()) {
		return { items: [], events: [], readOnly: isReadOnlyViewer(user) };
	}

	const [items, eventRows] = await Promise.all([
		user.role === 'society_lead' && user.assignedSocietyId
			? db
					.select()
					.from(gallery)
					.where(eq(gallery.societyId, user.assignedSocietyId))
					.orderBy(desc(gallery.year), desc(gallery.createdAt))
			: db.select().from(gallery).orderBy(desc(gallery.year), desc(gallery.createdAt)),
		db
			.select({ id: events.id, title: events.title, societyId: events.societyId })
			.from(events)
			.orderBy(desc(events.startDate))
			.limit(80)
	]);

	return {
		items,
		events: eventRows,
		readOnly: isReadOnlyViewer(user)
	};
};

export const actions: Actions = {
	batchUpload: async ({ locals, request, url }) => {
		const actor = requireRole(locals, CONTENT_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		let parsedItems: unknown;
		try {
			parsedItems = JSON.parse(fd.get('itemsJson')?.toString() || '[]');
		} catch {
			return fail(400, { error: 'Invalid gallery batch payload.' });
		}

		const parsed = galleryBatchInputSchema.safeParse({
			batchTitle: fd.get('batchTitle'),
			eventId: fd.get('eventId') ?? '',
			societyId: fd.get('societyId') ?? '',
			year: fd.get('year'),
			items: parsedItems
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid gallery upload batch.' });
		}

		const scopedSocietyId = resolveScopedSocietyId(actor, parsed.data.societyId);
		const batchId = `batch_${crypto.randomUUID().slice(0, 12)}`;

		await db.transaction(async (tx) => {
			await tx.insert(approvalBatches).values({
				id: batchId,
				title: parsed.data.batchTitle,
				entityType: 'gallery',
				status: 'pending_approval',
				submittedById: actor.id
			});

			for (const photo of parsed.data.items) {
				await tx.insert(gallery).values({
					id: `gal_${crypto.randomUUID().slice(0, 12)}`,
					title: photo.title,
					caption: photo.caption,
					eventId: parsed.data.eventId,
					societyId: scopedSocietyId,
					year: parsed.data.year,
					imageUrl: photo.imageUrl,
					blurhash: photo.blurhash,
					approvalStatus: 'pending_approval',
					batchId,
					submittedById: actor.id
				});
			}
		});

		void notifyFacultyOfSubmission({
			entityType: 'gallery',
			title: parsed.data.batchTitle,
			submittedByName: actor.name,
			isBatch: true,
			itemCount: parsed.data.items.length
		});

		return {
			success: `Submitted ${parsed.data.items.length} photos as 1 approval batch (${parsed.data.batchTitle}).`
		};
	},

	update: async ({ locals, request, url }) => {
		const actor = requireRole(locals, CONTENT_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const id = fd.get('id')?.toString();
		if (!id) return fail(400, { error: 'Missing gallery item ID.' });

		const existing = (await db.select().from(gallery).where(eq(gallery.id, id)).limit(1))[0];
		if (!existing) return fail(404, { error: 'Gallery item not found.' });
		assertSocietyOwnership(actor, existing.societyId);

		const parsed = galleryItemInputSchema.safeParse({
			title: fd.get('title'),
			caption: fd.get('caption') ?? '',
			eventId: fd.get('eventId') ?? '',
			societyId: fd.get('societyId') ?? '',
			year: fd.get('year'),
			imageUrl: existing.imageUrl,
			blurhash: existing.blurhash ?? ''
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid photo fields.' });
		}

		const scopedSocietyId = resolveScopedSocietyId(actor, parsed.data.societyId);
		const proposed = {
			...parsed.data,
			societyId: scopedSocietyId
		};

		if (existing.approvalStatus === 'approved') {
			const patch = buildPendingPatch(existing as unknown as Record<string, unknown>, proposed);
			if (Object.keys(patch).length === 0) return { success: 'No changes detected.' };

			await db
				.update(gallery)
				.set({
					pendingPatch: patch,
					submittedById: actor.id
				})
				.where(eq(gallery.id, id));

			void notifyFacultyOfSubmission({
				entityType: 'gallery',
				title: parsed.data.title,
				submittedByName: actor.name,
				isPatch: true
			});

			return { success: 'Staged non-destructive gallery edit for Faculty approval.' };
		}

		await db
			.update(gallery)
			.set({
				...proposed,
				approvalStatus: 'pending_approval',
				pendingPatch: null,
				submittedById: actor.id,
				reviewedById: null,
				reviewedAt: null,
				reviewNote: null
			})
			.where(eq(gallery.id, id));

		void notifyFacultyOfSubmission({
			entityType: 'gallery',
			title: parsed.data.title,
			submittedByName: actor.name
		});

		return { success: 'Updated gallery photo and queued for Faculty approval.' };
	},

	delete: async ({ locals, request, url }) => {
		const actor = requireRole(locals, CONTENT_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const id = fd.get('id')?.toString();
		if (!id) return fail(400, { error: 'Missing gallery item ID.' });

		const existing = (await db.select().from(gallery).where(eq(gallery.id, id)).limit(1))[0];
		if (!existing) return fail(404, { error: 'Gallery item not found.' });
		assertSocietyOwnership(actor, existing.societyId);

		if (existing.approvalStatus === 'approved' && actor.role !== 'super_admin') {
			return fail(403, { error: 'Only super_admin can delete a published photo.' });
		}

		await db.delete(gallery).where(eq(gallery.id, id));
		if (existing.approvalStatus === 'approved') {
			await revalidateTargets([{ entityType: 'gallery' }], url.origin);
		}
		return { success: 'Gallery photo deleted.' };
	}
};
