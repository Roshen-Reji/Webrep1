import { fail, isHttpError } from '@sveltejs/kit';
import { z } from 'zod';
import { canApproveContent, requireAuth, requireRole } from '$lib/server/auth';
import {
	getPendingApprovalQueue,
	reviewApprovalBatch,
	reviewSingleEntity
} from '$lib/server/approvals';
import { hasDatabaseUrl } from '$lib/server/db';
import type { Actions, PageServerLoad } from './$types';

const reviewItemSchema = z.object({
	entityType: z.enum(['event', 'member', 'achievement', 'gallery', 'website']),
	entityId: z.string().trim().min(1),
	decision: z.enum(['approved', 'rejected']),
	reviewNote: z.string().trim().max(500).optional()
});

const reviewBatchSchema = z.object({
	batchId: z.string().trim().min(1),
	decision: z.enum(['approved', 'rejected']),
	reviewNote: z.string().trim().max(500).optional()
});

export const load: PageServerLoad = async ({ locals, url }) => {
	const currentUser = requireAuth(locals, url.pathname);
	if (!hasDatabaseUrl()) {
		return {
			batches: [],
			items: [],
			canApprove: canApproveContent(currentUser)
		};
	}

	const queue = await getPendingApprovalQueue();
	return {
		batches: queue.batches,
		items: queue.items,
		canApprove: canApproveContent(currentUser)
	};
};

export const actions: Actions = {
	reviewItem: async ({ locals, request, url }) => {
		const reviewer = requireRole(locals, ['faculty', 'super_admin'], url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const parsed = reviewItemSchema.safeParse({
			entityType: fd.get('entityType'),
			entityId: fd.get('entityId'),
			decision: fd.get('decision'),
			reviewNote: fd.get('reviewNote')?.toString() || undefined
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid review payload.' });
		}

		try {
			const res = await reviewSingleEntity({
				...parsed.data,
				reviewer,
				origin: url.origin
			});
			return {
				success:
					parsed.data.decision === 'approved'
						? `Approved & published "${res.itemTitle}" (${res.revalidated.length} routes revalidated).`
						: `Returned "${res.itemTitle}" with feedback (live content untouched).`
			};
		} catch (err) {
			if (isHttpError(err)) {
				return fail(err.status, { error: err.body.message });
			}
			console.error('Review item error:', err);
			return fail(500, { error: 'Failed to process review decision.' });
		}
	},

	reviewBatch: async ({ locals, request, url }) => {
		const reviewer = requireRole(locals, ['faculty', 'super_admin'], url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const parsed = reviewBatchSchema.safeParse({
			batchId: fd.get('batchId'),
			decision: fd.get('decision'),
			reviewNote: fd.get('reviewNote')?.toString() || undefined
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid batch review payload.' });
		}

		try {
			const res = await reviewApprovalBatch({
				...parsed.data,
				reviewer,
				origin: url.origin
			});
			return {
				success:
					parsed.data.decision === 'approved'
						? `Approved batch "${res.batchTitle}" (${res.count} items published, ${res.revalidated.length} routes revalidated).`
						: `Returned batch "${res.batchTitle}" (${res.count} items) with feedback.`
			};
		} catch (err) {
			if (isHttpError(err)) {
				return fail(err.status, { error: err.body.message });
			}
			console.error('Review batch error:', err);
			return fail(500, { error: 'Failed to process batch review decision.' });
		}
	}
};
