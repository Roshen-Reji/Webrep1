import { fail } from '@sveltejs/kit';
import { desc, eq, inArray } from 'drizzle-orm';
import { requireRole } from '$lib/server/auth';
import {
	assertSocietyOwnership,
	buildPendingPatch,
	CONTENT_EDITOR_ROLES,
	isReadOnlyViewer,
	parseEventDate,
	resolveScopedSocietyId
} from '$lib/server/admin-content';
import { db, hasDatabaseUrl } from '$lib/server/db';
import { events, eventTags, tags } from '$lib/server/db/schema';
import { notifyFacultyOfSubmission } from '$lib/server/approvals';
import { revalidateTargets } from '$lib/server/revalidate';
import { eventInputSchema, slugify } from '$lib/validation/admin';
import type { Actions, PageServerLoad } from './$types';

function parseTagsCsv(csv: string): Array<{ slug: string; name: string }> {
	const seen = new Set<string>();
	const result: Array<{ slug: string; name: string }> = [];
	for (const raw of csv.split(',')) {
		const name = raw.trim();
		const slug = slugify(name);
		if (name && slug && !seen.has(slug)) {
			seen.add(slug);
			result.push({ slug, name: name.slice(0, 48) });
		}
	}
	return result.slice(0, 12);
}

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	if (!hasDatabaseUrl()) {
		return { events: [], readOnly: isReadOnlyViewer(user) };
	}

	const rows =
		user.role === 'society_lead' && user.assignedSocietyId
			? await db
					.select()
					.from(events)
					.where(eq(events.societyId, user.assignedSocietyId))
					.orderBy(desc(events.startDate))
			: await db.select().from(events).orderBy(desc(events.startDate));

	const eventIds = rows.map((r) => r.id);
	const tagMap = new Map<string, string[]>();

	if (eventIds.length > 0) {
		const joined = await db
			.select({ eventId: eventTags.eventId, name: tags.name })
			.from(eventTags)
			.innerJoin(tags, eq(eventTags.tagId, tags.id))
			.where(inArray(eventTags.eventId, eventIds));

		for (const row of joined) {
			const list = tagMap.get(row.eventId) ?? [];
			list.push(row.name);
			tagMap.set(row.eventId, list);
		}
	}

	return {
		events: rows.map((ev) => ({
			...ev,
			tagsCsv: (tagMap.get(ev.id) ?? []).join(', ')
		})),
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

		const parsed = eventInputSchema.safeParse({
			title: fd.get('title'),
			slug: fd.get('slug'),
			summary: fd.get('summary'),
			contentMarkdown: fd.get('contentMarkdown'),
			societyId: fd.get('societyId'),
			mode: fd.get('mode'),
			feeInr: fd.get('feeInr') ?? 0,
			startDate: fd.get('startDate'),
			endDate: fd.get('endDate') ?? '',
			timeLabel: fd.get('timeLabel') ?? '',
			venue: fd.get('venue'),
			registrationUrl: fd.get('registrationUrl') ?? '',
			coverImageUrl: fd.get('coverImageUrl') ?? '',
			coverBlurhash: fd.get('coverBlurhash') ?? '',
			isFeatured: fd.get('isFeatured') === 'on',
			tagsCsv: fd.get('tagsCsv') ?? ''
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid event form fields.' });
		}

		let startDateObj: Date;
		let endDateObj: Date | null = null;
		try {
			startDateObj = parseEventDate(parsed.data.startDate);
			if (parsed.data.endDate) {
				endDateObj = parseEventDate(parsed.data.endDate);
			}
		} catch (err) {
			return fail(400, { error: err instanceof Error ? err.message : 'Invalid event date.' });
		}

		const scopedSocietyId = resolveScopedSocietyId(actor, parsed.data.societyId)!;
		const parsedTags = parseTagsCsv(parsed.data.tagsCsv);

		try {
			if (id) {
				const existingRows = await db.select().from(events).where(eq(events.id, id)).limit(1);
				const existing = existingRows[0];
				if (!existing) return fail(404, { error: 'Event not found.' });
				assertSocietyOwnership(actor, existing.societyId);

				const proposedFields = {
					title: parsed.data.title,
					slug: parsed.data.slug,
					summary: parsed.data.summary,
					contentMarkdown: parsed.data.contentMarkdown,
					societyId: scopedSocietyId,
					mode: parsed.data.mode,
					feeInr: parsed.data.feeInr,
					startDate: startDateObj,
					endDate: endDateObj,
					timeLabel: parsed.data.timeLabel,
					venue: parsed.data.venue,
					registrationUrl: parsed.data.registrationUrl,
					coverImageUrl: parsed.data.coverImageUrl,
					coverBlurhash: parsed.data.coverBlurhash,
					isFeatured: parsed.data.isFeatured
				};

				if (existing.approvalStatus === 'approved' && !publishDirectly) {
					const existingTagRows = await db
						.select({ name: tags.name })
						.from(eventTags)
						.innerJoin(tags, eq(eventTags.tagId, tags.id))
						.where(eq(eventTags.eventId, existing.id));
					const existingTagsCsv = existingTagRows.map((t) => t.name).join(', ');
					const nextTagsCsv = parsedTags.map((t) => t.name).join(', ');

					const patch = buildPendingPatch(existing as unknown as Record<string, unknown>, proposedFields);
					if (existingTagsCsv !== nextTagsCsv) {
						patch.tagsCsv = nextTagsCsv;
					}

					if (Object.keys(patch).length === 0) {
						return { success: 'No changes detected.' };
					}

					await db
						.update(events)
						.set({
							pendingPatch: patch,
							submittedById: actor.id,
							updatedAt: new Date()
						})
						.where(eq(events.id, existing.id));

					void notifyFacultyOfSubmission({
						entityType: 'event',
						title: parsed.data.title,
						submittedByName: actor.name,
						isPatch: true
					});

					return {
						success: 'Staged non-destructive edit in pending_patch for Faculty review.'
					};
				}

				await db.transaction(async (tx) => {
					await tx
						.update(events)
						.set({
							...proposedFields,
							approvalStatus: publishDirectly ? 'approved' : 'pending_approval',
							pendingPatch: null,
							submittedById: actor.id,
							reviewedById: publishDirectly ? actor.id : null,
							reviewedAt: publishDirectly ? new Date() : null,
							reviewNote: null,
							updatedAt: new Date()
						})
						.where(eq(events.id, existing.id));

					await tx.delete(eventTags).where(eq(eventTags.eventId, existing.id));
					for (const tagItem of parsedTags) {
						const tagId = `tag_${tagItem.slug}`;
						await tx.insert(tags).values({ id: tagId, ...tagItem }).onConflictDoNothing();
						await tx.insert(eventTags).values({ eventId: existing.id, tagId }).onConflictDoNothing();
					}
				});

				if (publishDirectly) {
					await revalidateTargets([{ entityType: 'event', slug: parsed.data.slug }], url.origin);
				} else {
					void notifyFacultyOfSubmission({
						entityType: 'event',
						title: parsed.data.title,
						submittedByName: actor.name
					});
				}

				return {
					success: publishDirectly
						? 'Event updated and published directly.'
						: 'Event updated and queued for Faculty approval.'
				};
			}

			const newId = `evt_${crypto.randomUUID().slice(0, 12)}`;
			await db.transaction(async (tx) => {
				await tx.insert(events).values({
					id: newId,
					title: parsed.data.title,
					slug: parsed.data.slug,
					summary: parsed.data.summary,
					contentMarkdown: parsed.data.contentMarkdown,
					societyId: scopedSocietyId,
					mode: parsed.data.mode,
					feeInr: parsed.data.feeInr,
					startDate: startDateObj,
					endDate: endDateObj,
					timeLabel: parsed.data.timeLabel,
					venue: parsed.data.venue,
					registrationUrl: parsed.data.registrationUrl,
					coverImageUrl: parsed.data.coverImageUrl,
					coverBlurhash: parsed.data.coverBlurhash,
					isFeatured: parsed.data.isFeatured,
					approvalStatus: publishDirectly ? 'approved' : 'pending_approval',
					submittedById: actor.id,
					reviewedById: publishDirectly ? actor.id : null,
					reviewedAt: publishDirectly ? new Date() : null
				});

				for (const tagItem of parsedTags) {
					const tagId = `tag_${tagItem.slug}`;
					await tx.insert(tags).values({ id: tagId, ...tagItem }).onConflictDoNothing();
					await tx.insert(eventTags).values({ eventId: newId, tagId }).onConflictDoNothing();
				}
			});

			if (publishDirectly) {
				await revalidateTargets([{ entityType: 'event', slug: parsed.data.slug }], url.origin);
			} else {
				void notifyFacultyOfSubmission({
					entityType: 'event',
					title: parsed.data.title,
					submittedByName: actor.name
				});
			}

			return {
				success: publishDirectly
					? 'Event created and published directly.'
					: 'Event submitted to the Faculty Approval Queue.'
			};
		} catch (err) {
			console.error('Event save failed:', err);
			return fail(400, { error: 'Could not save event (slug may already exist).' });
		}
	},

	delete: async ({ locals, request, url }) => {
		const actor = requireRole(locals, CONTENT_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const id = fd.get('id')?.toString();
		if (!id) return fail(400, { error: 'Missing event ID.' });

		const existing = (await db.select().from(events).where(eq(events.id, id)).limit(1))[0];
		if (!existing) return fail(404, { error: 'Event not found.' });
		assertSocietyOwnership(actor, existing.societyId);

		if (existing.approvalStatus === 'approved' && actor.role !== 'super_admin') {
			return fail(403, { error: 'Only super_admin can delete an already-published event.' });
		}

		await db.delete(events).where(eq(events.id, id));
		if (existing.approvalStatus === 'approved') {
			await revalidateTargets([{ entityType: 'event', slug: existing.slug }], url.origin);
		}
		return { success: 'Event deleted.' };
	}
};
