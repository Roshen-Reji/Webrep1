import { asc, eq } from 'drizzle-orm';
import { db, hasDatabaseUrl } from '$lib/server/db';
import { SAMPLE_SITE_SETTINGS, SAMPLE_SOCIETIES } from '$lib/server/db/sample-data';
import { siteSettings, societies } from '$lib/server/db/schema';
import type { PublicSiteSettings, PublicSocietySummary } from '$lib/server/public-types';
import type { LayoutServerLoad } from './$types';

export type { PublicSiteSettings, PublicSocietySummary };

export const load: LayoutServerLoad = async () => {
	if (!hasDatabaseUrl()) {
		return {
			siteSettings: SAMPLE_SITE_SETTINGS,
			societies: SAMPLE_SOCIETIES
		};
	}

	try {
		const [settingsRows, societyRows] = await Promise.all([
			db
				.select({
					branchName: siteSettings.branchName,
					foundingYear: siteSettings.foundingYear,
					joinIeeeUrl: siteSettings.joinIeeeUrl,
					contactEmail: siteSettings.contactEmail,
					baselineMembers: siteSettings.baselineMembers,
					baselineEvents: siteSettings.baselineEvents,
					baselineAwards: siteSettings.baselineAwards
				})
				.from(siteSettings)
				.where(eq(siteSettings.id, 'default'))
				.limit(1),
			db
				.select({
					id: societies.id,
					slug: societies.slug,
					name: societies.name,
					shortCode: societies.shortCode,
					accentColor: societies.accentColor,
					bgStyle: societies.bgStyle,
					bgImageUrl: societies.bgImageUrl,
					pyramidTier: societies.pyramidTier,
					description: societies.description
				})
				.from(societies)
				.orderBy(asc(societies.pyramidTier), asc(societies.sortOrder))
		]);

		return {
			siteSettings: settingsRows[0] ?? SAMPLE_SITE_SETTINGS,
			societies: societyRows.length > 0 ? societyRows : SAMPLE_SOCIETIES
		};
	} catch {
		return {
			siteSettings: SAMPLE_SITE_SETTINGS,
			societies: SAMPLE_SOCIETIES
		};
	}
};
