import { sql } from 'drizzle-orm';
import { canApproveContent, canEditSiteSettings, canManageFaculty } from '$lib/server/auth';
import { db, hasDatabaseUrl } from '$lib/server/db';
import {
	achievements,
	events,
	faculty,
	gallery,
	members,
	websites
} from '$lib/server/db/schema';
import { isResendConfigured } from '$lib/server/email';
import { isImageKitConfigured } from '$lib/server/imagekit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user, pendingCount } = await parent();

	let counts = {
		events: 0,
		members: 0,
		achievements: 0,
		gallery: 0,
		websites: 0,
		faculty: 0
	};

	if (hasDatabaseUrl()) {
		try {
			const [ev, mem, ach, gal, web, fac] = await Promise.all([
				db.select({ count: sql<number>`count(*)::int` }).from(events),
				db.select({ count: sql<number>`count(*)::int` }).from(members),
				db.select({ count: sql<number>`count(*)::int` }).from(achievements),
				db.select({ count: sql<number>`count(*)::int` }).from(gallery),
				db.select({ count: sql<number>`count(*)::int` }).from(websites),
				db.select({ count: sql<number>`count(*)::int` }).from(faculty)
			]);

			counts = {
				events: ev[0]?.count ?? 0,
				members: mem[0]?.count ?? 0,
				achievements: ach[0]?.count ?? 0,
				gallery: gal[0]?.count ?? 0,
				websites: web[0]?.count ?? 0,
				faculty: fac[0]?.count ?? 0
			};
		} catch {
			// Ignore when schema is not pushed yet
		}
	}

	return {
		pendingCount,
		counts,
		services: {
			database: hasDatabaseUrl(),
			imagekit: isImageKitConfigured(),
			resend: isResendConfigured()
		},
		capabilities: {
			canApproveContent: canApproveContent(user),
			canManageFaculty: canManageFaculty(user),
			canEditSiteSettings: canEditSiteSettings(user)
		}
	};
};
