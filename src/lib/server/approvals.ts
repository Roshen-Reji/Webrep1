import { error } from '@sveltejs/kit';
import { desc, eq, inArray, isNotNull, or } from 'drizzle-orm';
import { assertNotSelfApproval, canApproveContent, type AuthUser } from '$lib/server/auth';
import { db } from '$lib/server/db';
import {
	achievements,
	approvalBatches,
	approvalLogs,
	committeeYears,
	events,
	eventTags,
	gallery,
	members,
	societies,
	tags,
	user,
	websites
} from '$lib/server/db/schema';
import {
	notifyAdminReviewOutcome,
	notifyFacultyPendingReview
} from '$lib/server/email';
import { revalidateTargets, type RevalidateTarget } from '$lib/server/revalidate';
import { sanitizePendingPatch, type ApprovalEntityType } from '$lib/utils/diff';
import { slugify } from '$lib/validation/admin';

export interface PendingBatchItem {
	id: string;
	title: string;
	subtitle: string;
	imageUrl: string | null;
	blurhash: string | null;
}

export interface PendingBatchView {
	id: string;
	title: string;
	entityType: ApprovalEntityType;
	submittedById: string | null;
	submitterName: string;
	submitterEmail: string;
	createdAt: string;
	items: PendingBatchItem[];
}

export interface PendingEntityView {
	entityType: ApprovalEntityType;
	entityId: string;
	title: string;
	kind: 'new_or_resubmitted' | 'staged_edit';
	submittedById: string | null;
	submitterName: string;
	submitterEmail: string;
	societyCode: string | null;
	updatedAt: string;
	before: Record<string, unknown>;
	after: Record<string, unknown>;
}

const ENTITY_TABLE_MAP = {
	event: events,
	member: members,
	achievement: achievements,
	gallery,
	website: websites
} as const;

const HAS_UPDATED_AT = new Set<ApprovalEntityType>([
	'event',
	'member',
	'achievement',
	'website'
]);

function serializeRecord(record: Record<string, unknown>): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [key, val] of Object.entries(record)) {
		if (
			key === 'pendingPatch' ||
			key === 'submittedById' ||
			key === 'reviewedById' ||
			key === 'reviewedAt' ||
			key === 'reviewNote' ||
			key === 'batchId' ||
			key === 'createdAt' ||
			key === 'updatedAt'
		) {
			continue;
		}
		out[key] = val instanceof Date ? val.toISOString() : (val ?? null);
	}
	return out;
}

function buildDiffViews(
	row: Record<string, unknown>,
	extraCurrent: Record<string, unknown> = {}
): { kind: 'new_or_resubmitted' | 'staged_edit'; before: Record<string, unknown>; after: Record<string, unknown> } {
	const base = { ...serializeRecord(row), ...extraCurrent };
	const patch =
		row.pendingPatch && typeof row.pendingPatch === 'object' && !Array.isArray(row.pendingPatch)
			? (row.pendingPatch as Record<string, unknown>)
			: null;

	if (row.approvalStatus === 'approved' && patch) {
		const before: Record<string, unknown> = {};
		const after: Record<string, unknown> = {};
		for (const [key, nextVal] of Object.entries(patch)) {
			before[key] = base[key] ?? null;
			after[key] = nextVal ?? null;
		}
		return { kind: 'staged_edit', before, after };
	}

	return {
		kind: 'new_or_resubmitted',
		before: {},
		after: base
	};
}

export async function notifyFacultyOfSubmission(params: {
	entityType: ApprovalEntityType;
	title: string;
	submittedByName: string;
	isPatch?: boolean;
	isBatch?: boolean;
	itemCount?: number;
}): Promise<void> {
	try {
		const facultyUsers = await db
			.select({ email: user.email })
			.from(user)
			.where(eq(user.role, 'faculty'));
		if (facultyUsers.length === 0) return;

		await notifyFacultyPendingReview({
			facultyEmails: facultyUsers.map((f) => f.email),
			...params
		});
	} catch (err) {
		console.error('Failed to notify faculty reviewers:', err);
	}
}

export async function getPendingApprovalQueue(): Promise<{
	batches: PendingBatchView[];
	items: PendingEntityView[];
}> {
	const [
		userRows,
		societyRows,
		yearRows,
		batchRows,
		eventRows,
		memberRows,
		achievementRows,
		galleryRows,
		websiteRows
	] = await Promise.all([
		db.select({ id: user.id, name: user.name, email: user.email }).from(user),
		db.select({ id: societies.id, shortCode: societies.shortCode }).from(societies),
		db.select({ id: committeeYears.id, label: committeeYears.label }).from(committeeYears),
		db
			.select()
			.from(approvalBatches)
			.where(eq(approvalBatches.status, 'pending_approval'))
			.orderBy(desc(approvalBatches.createdAt)),
		db
			.select()
			.from(events)
			.where(or(eq(events.approvalStatus, 'pending_approval'), isNotNull(events.pendingPatch)))
			.orderBy(desc(events.updatedAt)),
		db
			.select()
			.from(members)
			.where(or(eq(members.approvalStatus, 'pending_approval'), isNotNull(members.pendingPatch)))
			.orderBy(desc(members.updatedAt)),
		db
			.select()
			.from(achievements)
			.where(
				or(eq(achievements.approvalStatus, 'pending_approval'), isNotNull(achievements.pendingPatch))
			)
			.orderBy(desc(achievements.updatedAt)),
		db
			.select()
			.from(gallery)
			.where(or(eq(gallery.approvalStatus, 'pending_approval'), isNotNull(gallery.pendingPatch)))
			.orderBy(desc(gallery.createdAt)),
		db
			.select()
			.from(websites)
			.where(or(eq(websites.approvalStatus, 'pending_approval'), isNotNull(websites.pendingPatch)))
			.orderBy(desc(websites.updatedAt))
	]);

	const userMap = new Map(userRows.map((u) => [u.id, u]));
	const societyMap = new Map(societyRows.map((s) => [s.id, s.shortCode]));
	const yearMap = new Map(yearRows.map((y) => [y.id, y.label]));

	const getSubmitter = (id: string | null) => {
		const found = id ? userMap.get(id) : undefined;
		return {
			name: found?.name ?? 'Unknown Admin',
			email: found?.email ?? ''
		};
	};

	// Group batched member & gallery records under their approvalBatches
	const pendingBatchIds = new Set(batchRows.map((b) => b.id));
	const batchItemsMap = new Map<string, PendingBatchItem[]>();

	for (const m of memberRows) {
		if (m.batchId && pendingBatchIds.has(m.batchId) && !m.pendingPatch) {
			const list = batchItemsMap.get(m.batchId) ?? [];
			list.push({
				id: m.id,
				title: m.name,
				subtitle: `${m.role} • ${yearMap.get(m.termYearId) ?? m.termYearId}${m.societyId ? ` • ${societyMap.get(m.societyId) ?? ''}` : ''}`,
				imageUrl: m.imageUrl,
				blurhash: m.blurhash
			});
			batchItemsMap.set(m.batchId, list);
		}
	}

	for (const g of galleryRows) {
		if (g.batchId && pendingBatchIds.has(g.batchId) && !g.pendingPatch) {
			const list = batchItemsMap.get(g.batchId) ?? [];
			list.push({
				id: g.id,
				title: g.title,
				subtitle: `${g.year}${g.caption ? ` • ${g.caption}` : ''}`,
				imageUrl: g.imageUrl,
				blurhash: g.blurhash
			});
			batchItemsMap.set(g.batchId, list);
		}
	}

	const batches: PendingBatchView[] = batchRows
		.map((b) => {
			const sub = getSubmitter(b.submittedById);
			return {
				id: b.id,
				title: b.title,
				entityType: b.entityType,
				submittedById: b.submittedById,
				submitterName: sub.name,
				submitterEmail: sub.email,
				createdAt: b.createdAt.toISOString(),
				items: batchItemsMap.get(b.id) ?? []
			};
		})
		.filter((b) => b.items.length > 0);

	// Load current event tags for accurate staged-edit Before/After diffs
	const eventTagMap = new Map<string, string>();
	if (eventRows.length > 0) {
		const evTags = await db
			.select({ eventId: eventTags.eventId, name: tags.name })
			.from(eventTags)
			.innerJoin(tags, eq(eventTags.tagId, tags.id))
			.where(
				inArray(
					eventTags.eventId,
					eventRows.map((e) => e.id)
				)
			);
		const grouped = new Map<string, string[]>();
		for (const row of evTags) {
			const arr = grouped.get(row.eventId) ?? [];
			arr.push(row.name);
			grouped.set(row.eventId, arr);
		}
		for (const [evId, names] of grouped.entries()) {
			eventTagMap.set(evId, names.join(', '));
		}
	}

	const items: PendingEntityView[] = [];

	for (const ev of eventRows) {
		const sub = getSubmitter(ev.submittedById);
		const diff = buildDiffViews(ev as unknown as Record<string, unknown>, {
			tagsCsv: eventTagMap.get(ev.id) ?? ''
		});
		items.push({
			entityType: 'event',
			entityId: ev.id,
			title: ev.title,
			kind: diff.kind,
			submittedById: ev.submittedById,
			submitterName: sub.name,
			submitterEmail: sub.email,
			societyCode: societyMap.get(ev.societyId) ?? null,
			updatedAt: ev.updatedAt.toISOString(),
			before: diff.before,
			after: diff.after
		});
	}

	for (const mem of memberRows) {
		if (mem.batchId && pendingBatchIds.has(mem.batchId) && !mem.pendingPatch) continue;
		const sub = getSubmitter(mem.submittedById);
		const diff = buildDiffViews(mem as unknown as Record<string, unknown>);
		items.push({
			entityType: 'member',
			entityId: mem.id,
			title: `${mem.name} (${mem.role})`,
			kind: diff.kind,
			submittedById: mem.submittedById,
			submitterName: sub.name,
			submitterEmail: sub.email,
			societyCode: mem.societyId ? (societyMap.get(mem.societyId) ?? null) : 'SB',
			updatedAt: mem.updatedAt.toISOString(),
			before: diff.before,
			after: diff.after
		});
	}

	for (const ach of achievementRows) {
		const sub = getSubmitter(ach.submittedById);
		const diff = buildDiffViews(ach as unknown as Record<string, unknown>);
		items.push({
			entityType: 'achievement',
			entityId: ach.id,
			title: `${ach.title} (${ach.year})`,
			kind: diff.kind,
			submittedById: ach.submittedById,
			submitterName: sub.name,
			submitterEmail: sub.email,
			societyCode: ach.societyId ? (societyMap.get(ach.societyId) ?? null) : null,
			updatedAt: ach.updatedAt.toISOString(),
			before: diff.before,
			after: diff.after
		});
	}

	for (const gal of galleryRows) {
		if (gal.batchId && pendingBatchIds.has(gal.batchId) && !gal.pendingPatch) continue;
		const sub = getSubmitter(gal.submittedById);
		const diff = buildDiffViews(gal as unknown as Record<string, unknown>);
		items.push({
			entityType: 'gallery',
			entityId: gal.id,
			title: gal.title,
			kind: diff.kind,
			submittedById: gal.submittedById,
			submitterName: sub.name,
			submitterEmail: sub.email,
			societyCode: gal.societyId ? (societyMap.get(gal.societyId) ?? null) : null,
			updatedAt: gal.createdAt.toISOString(),
			before: diff.before,
			after: diff.after
		});
	}

	for (const web of websiteRows) {
		const sub = getSubmitter(web.submittedById);
		const diff = buildDiffViews(web as unknown as Record<string, unknown>);
		items.push({
			entityType: 'website',
			entityId: web.id,
			title: `/${web.slug} — ${web.title}`,
			kind: diff.kind,
			submittedById: web.submittedById,
			submitterName: sub.name,
			submitterEmail: sub.email,
			societyCode: null,
			updatedAt: web.updatedAt.toISOString(),
			before: diff.before,
			after: diff.after
		});
	}

	return { batches, items };
}

export async function reviewSingleEntity(params: {
	entityType: ApprovalEntityType;
	entityId: string;
	decision: 'approved' | 'rejected';
	reviewNote?: string | null;
	reviewer: AuthUser;
	origin?: string;
}): Promise<{ itemTitle: string; revalidated: string[] }> {
	if (!canApproveContent(params.reviewer)) {
		throw error(403, 'Only Faculty Advisors or Super-Admin can approve or reject content.');
	}

	const cleanNote = params.reviewNote?.trim() || null;
	if (params.decision === 'rejected' && (!cleanNote || cleanNote.length < 3)) {
		throw error(400, 'Please provide a brief review note explaining why this item was returned.');
	}

	const table = ENTITY_TABLE_MAP[params.entityType];
	const now = new Date();

	const committed = await db.transaction(async (tx) => {
		const rows = await tx.select().from(table).where(eq(table.id, params.entityId)).limit(1);
		const existing = rows[0] as Record<string, unknown> | undefined;

		if (!existing) {
			throw error(404, `${params.entityType} item not found.`);
		}

		const isPending =
			existing.approvalStatus === 'pending_approval' || existing.pendingPatch !== null;
		if (!isPending) {
			throw error(400, 'This item is not currently awaiting review.');
		}

		assertNotSelfApproval(existing.submittedById as string | null | undefined, params.reviewer.id);

		const updatePayload: Record<string, unknown> = {
			pendingPatch: null,
			reviewedById: params.reviewer.id,
			reviewedAt: now,
			reviewNote: cleanNote
		};

		if (HAS_UPDATED_AT.has(params.entityType)) {
			updatePayload.updatedAt = now;
		}

		let itemTitle = String(existing.title ?? existing.name ?? params.entityId);
		let nextSlug = typeof existing.slug === 'string' ? existing.slug : null;
		let nextTermYearId = typeof existing.termYearId === 'string' ? existing.termYearId : null;

		if (params.decision === 'approved') {
			updatePayload.approvalStatus = 'approved';

			if (existing.pendingPatch) {
				const { columns, tagsCsv } = sanitizePendingPatch(
					params.entityType,
					existing.pendingPatch
				);
				Object.assign(updatePayload, columns);
				if (typeof columns.title === 'string') itemTitle = columns.title;
				if (typeof columns.name === 'string') itemTitle = columns.name;
				if (typeof columns.slug === 'string') nextSlug = columns.slug;
				if (typeof columns.termYearId === 'string') nextTermYearId = columns.termYearId;

				if (params.entityType === 'event' && tagsCsv !== undefined) {
					await tx.delete(eventTags).where(eq(eventTags.eventId, params.entityId));
					for (const rawName of tagsCsv.split(',')) {
						const name = rawName.trim();
						const slug = slugify(name);
						if (!name || !slug) continue;
						const tagId = `tag_${slug}`;
						await tx.insert(tags).values({ id: tagId, slug, name }).onConflictDoNothing();
						await tx
							.insert(eventTags)
							.values({ eventId: params.entityId, tagId })
							.onConflictDoNothing();
					}
				}
			}
		} else {
			// Rejecting a staged edit preserves the live published item intact
			updatePayload.approvalStatus =
				existing.approvalStatus === 'approved' && existing.pendingPatch
					? 'approved'
					: 'rejected';
		}

		await tx.update(table).set(updatePayload).where(eq(table.id, params.entityId));

		await tx.insert(approvalLogs).values({
			id: `log_${crypto.randomUUID().slice(0, 12)}`,
			entityType: params.entityType,
			entityId: params.entityId,
			batchId: (existing.batchId as string | null) ?? null,
			action: params.decision,
			actorId: params.reviewer.id,
			note: cleanNote
		});

		let termYearLabel: string | null = null;
		if (params.entityType === 'member' && nextTermYearId) {
			const yr = (
				await tx
					.select({ label: committeeYears.label })
					.from(committeeYears)
					.where(eq(committeeYears.id, nextTermYearId))
					.limit(1)
			)[0];
			termYearLabel = yr?.label ?? null;
		}

		const submitterId = existing.submittedById as string | null;
		const submitter = submitterId
			? (
					await tx
						.select({ email: user.email, name: user.name })
						.from(user)
						.where(eq(user.id, submitterId))
						.limit(1)
				)[0]
			: null;

		return {
			itemTitle,
			nextSlug,
			termYearLabel,
			submitter
		};
	});

	let revalidated: string[] = [];
	if (params.decision === 'approved') {
		const targets: RevalidateTarget[] = [];
		if (params.entityType === 'event') {
			targets.push({ entityType: 'event', slug: committed.nextSlug });
		} else if (params.entityType === 'member') {
			targets.push({ entityType: 'member', termYearLabel: committed.termYearLabel });
		} else if (params.entityType === 'website') {
			targets.push({ entityType: 'website', slug: committed.nextSlug });
		} else {
			targets.push({ entityType: params.entityType });
		}
		revalidated = await revalidateTargets(targets, params.origin);
	}

	if (committed.submitter?.email) {
		await notifyAdminReviewOutcome({
			toEmail: committed.submitter.email,
			toName: committed.submitter.name,
			title: committed.itemTitle,
			entityType: params.entityType,
			decision: params.decision,
			reviewerName: params.reviewer.name,
			reviewNote: cleanNote
		});
	}

	return {
		itemTitle: committed.itemTitle,
		revalidated
	};
}

export async function reviewApprovalBatch(params: {
	batchId: string;
	decision: 'approved' | 'rejected';
	reviewNote?: string | null;
	reviewer: AuthUser;
	origin?: string;
}): Promise<{ batchTitle: string; count: number; revalidated: string[] }> {
	if (!canApproveContent(params.reviewer)) {
		throw error(403, 'Only Faculty Advisors or Super-Admin can approve or reject batches.');
	}

	const cleanNote = params.reviewNote?.trim() || null;
	if (params.decision === 'rejected' && (!cleanNote || cleanNote.length < 3)) {
		throw error(400, 'Please provide a brief review note explaining why this batch was returned.');
	}

	const now = new Date();

	const committed = await db.transaction(async (tx) => {
		const batch = (
			await tx
				.select()
				.from(approvalBatches)
				.where(eq(approvalBatches.id, params.batchId))
				.limit(1)
		)[0];

		if (!batch) {
			throw error(404, 'Approval batch not found.');
		}
		if (batch.status !== 'pending_approval') {
			throw error(400, 'This batch has already been reviewed.');
		}

		assertNotSelfApproval(batch.submittedById, params.reviewer.id);

		const table = batch.entityType === 'member' ? members : gallery;
		const children = await tx.select().from(table).where(eq(table.batchId, batch.id));

		for (const child of children) {
			assertNotSelfApproval(child.submittedById, params.reviewer.id);
		}

		if (children.length > 0) {
			const childUpdate: Record<string, unknown> = {
				approvalStatus: params.decision,
				pendingPatch: null,
				reviewedById: params.reviewer.id,
				reviewedAt: now,
				reviewNote: cleanNote
			};
			if (batch.entityType === 'member') {
				childUpdate.updatedAt = now;
			}
			await tx.update(table).set(childUpdate).where(eq(table.batchId, batch.id));

			await tx.insert(approvalLogs).values(
				children.map((child) => ({
					id: `log_${crypto.randomUUID().slice(0, 12)}`,
					entityType: batch.entityType,
					entityId: child.id,
					batchId: batch.id,
					action: params.decision,
					actorId: params.reviewer.id,
					note: cleanNote
				}))
			);
		}

		await tx
			.update(approvalBatches)
			.set({
				status: params.decision,
				reviewedById: params.reviewer.id,
				reviewedAt: now,
				reviewNote: cleanNote
			})
			.where(eq(approvalBatches.id, batch.id));

		let termYearLabel: string | null = null;
		if (batch.entityType === 'member' && children.length > 0) {
			const termYearId = (children[0] as { termYearId?: string }).termYearId;
			if (termYearId) {
				const yr = (
					await tx
						.select({ label: committeeYears.label })
						.from(committeeYears)
						.where(eq(committeeYears.id, termYearId))
						.limit(1)
				)[0];
				termYearLabel = yr?.label ?? null;
			}
		}

		const submitter = batch.submittedById
			? (
					await tx
						.select({ email: user.email, name: user.name })
						.from(user)
						.where(eq(user.id, batch.submittedById))
						.limit(1)
				)[0]
			: null;

		return {
			batchTitle: batch.title,
			entityType: batch.entityType,
			count: children.length,
			termYearLabel,
			submitter
		};
	});

	let revalidated: string[] = [];
	if (params.decision === 'approved') {
		const target: RevalidateTarget =
			committed.entityType === 'member'
				? { entityType: 'member', termYearLabel: committed.termYearLabel }
				: { entityType: 'gallery' };
		revalidated = await revalidateTargets([target], params.origin);
	}

	if (committed.submitter?.email) {
		await notifyAdminReviewOutcome({
			toEmail: committed.submitter.email,
			toName: committed.submitter.name,
			title: `${committed.batchTitle} (${committed.count} items)`,
			entityType: committed.entityType,
			decision: params.decision,
			reviewerName: params.reviewer.name,
			reviewNote: cleanNote
		});
	}

	return {
		batchTitle: committed.batchTitle,
		count: committed.count,
		revalidated
	};
}
