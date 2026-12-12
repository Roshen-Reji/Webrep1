import { asc, eq, isNotNull, or, sql } from 'drizzle-orm';
import { requireAuth } from '$lib/server/auth';
import { db, hasDatabaseUrl } from '$lib/server/db';
import {
	achievements,
	events,
	gallery,
	members,
	societies,
	websites
} from '$lib/server/db/schema';
import type { LayoutServerLoad } from './$types';

async function countPendingItems(): Promise<number> {
	if (!hasDatabaseUrl()) return 0;

	try {
		const [ev, mem, ach, gal, web] = await Promise.all([
			db
				.select({ count: sql<number>`count(*)::int` })
				.from(events)
				.where(or(eq(events.approvalStatus, 'pending_approval'), isNotNull(events.pendingPatch))),
			db
				.select({ count: sql<number>`count(*)::int` })
				.from(members)
				.where(or(eq(members.approvalStatus, 'pending_approval'), isNotNull(members.pendingPatch))),
			db
				.select({ count: sql<number>`count(*)::int` })
				.from(achievements)
				.where(
					or(
						eq(achievements.approvalStatus, 'pending_approval'),
						isNotNull(achievements.pendingPatch)
					)
				),
			db
				.select({ count: sql<number>`count(*)::int` })
				.from(gallery)
				.where(or(eq(gallery.approvalStatus, 'pending_approval'), isNotNull(gallery.pendingPatch))),
			db
				.select({ count: sql<number>`count(*)::int` })
				.from(websites)
				.where(or(eq(websites.approvalStatus, 'pending_approval'), isNotNull(websites.pendingPatch)))
		]);

		return (
			(ev[0]?.count ?? 0) +
			(mem[0]?.count ?? 0) +
			(ach[0]?.count ?? 0) +
			(gal[0]?.count ?? 0) +
			(web[0]?.count ?? 0)
		);
	} catch {
		return 0;
	}
}

export const load: LayoutServerLoad = async ({ locals, url, setHeaders }) => {
	setHeaders({ 'Cache-Control': 'private, no-store' });
	const currentUser = requireAuth(locals, url.pathname + url.search);

	let societyList: Array<{ id: string; name: string; shortCode: string; slug: string }> = [];
	if (hasDatabaseUrl()) {
		try {
			societyList = await db
				.select({
					id: societies.id,
					name: societies.name,
					shortCode: societies.shortCode,
					slug: societies.slug
				})
				.from(societies)
				.orderBy(asc(societies.sortOrder));
		} catch {
			societyList = [];
		}
	}

	const pendingCount = await countPendingItems();

	return {
		user: {
			id: currentUser.id,
			name: currentUser.name,
			email: currentUser.email,
			role: currentUser.role,
			assignedSocietyId: currentUser.assignedSocietyId ?? null
		},
		pendingCount,
		societies: societyList,
		databaseConfigured: hasDatabaseUrl()
	};
};
