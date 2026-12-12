import { asc, eq } from 'drizzle-orm';
import { db, hasDatabaseUrl } from '$lib/server/db';
import { siteSettings, societies } from '$lib/server/db/schema';
import type { LayoutServerLoad } from './$types';

export interface PublicSiteSettings {
	branchName: string;
	foundingYear: number;
	joinIeeeUrl: string;
	contactEmail: string;
	baselineMembers: number;
	baselineEvents: number;
	baselineAwards: number;
}

export interface PublicSocietySummary {
	id: string;
	slug: string;
	name: string;
	shortCode: string;
	accentColor: string;
	bgStyle: 'dot_matrix' | 'svg_blueprint' | 'image';
	bgImageUrl: string | null;
	pyramidTier: number;
	description: string | null;
}

const DEFAULT_SETTINGS: PublicSiteSettings = {
	branchName: 'IEEE SB CE KGR',
	foundingYear: 2015,
	joinIeeeUrl: 'https://www.ieee.org/membership/join/index.html',
	contactEmail: 'sb.cek@ieee.org',
	baselineMembers: 200,
	baselineEvents: 50,
	baselineAwards: 15
};

const DEFAULT_SOCIETIES: PublicSocietySummary[] = [
	{
		id: 'soc_sb',
		slug: 'sb',
		name: 'IEEE Student Branch CE Kidangoor',
		shortCode: 'SB',
		accentColor: '#00629B',
		bgStyle: 'dot_matrix',
		bgImageUrl: null,
		pyramidTier: 1,
		description:
			'Official IEEE Student Branch at College of Engineering Kidangoor (Est. 2015), advancing technology for humanity.'
	},
	{
		id: 'soc_cs',
		slug: 'cs',
		name: 'IEEE Computer Society SBC CEK',
		shortCode: 'CS',
		accentColor: '#B45309',
		bgStyle: 'svg_blueprint',
		bgImageUrl: null,
		pyramidTier: 1,
		description:
			'Student Branch Chapter focused on software engineering, algorithms, systems, and developer communities.'
	},
	{
		id: 'soc_wie',
		slug: 'wie',
		name: 'IEEE Women in Engineering AG CEK',
		shortCode: 'WIE',
		accentColor: '#7C3AED',
		bgStyle: 'dot_matrix',
		bgImageUrl: null,
		pyramidTier: 1,
		description:
			'Affinity Group championing women engineers, technical mentorship, and inclusive leadership.'
	},
	{
		id: 'soc_pes',
		slug: 'pes',
		name: 'IEEE Power & Energy Society SBC CEK',
		shortCode: 'PES',
		accentColor: '#00629B',
		bgStyle: 'svg_blueprint',
		bgImageUrl: null,
		pyramidTier: 2,
		description:
			'Student Branch Chapter advancing power systems, renewable grids, energy sustainability, and field engineering visits.'
	},
	{
		id: 'soc_ras',
		slug: 'ras',
		name: 'IEEE Robotics & Automation Society SBC CEK',
		shortCode: 'RAS',
		accentColor: '#00747D',
		bgStyle: 'dot_matrix',
		bgImageUrl: null,
		pyramidTier: 2,
		description:
			'Student Branch Chapter driving embedded hardware, robotics prototyping, and automation challenges.'
	}
];

export const load: LayoutServerLoad = async () => {
	if (!hasDatabaseUrl()) {
		return {
			siteSettings: DEFAULT_SETTINGS,
			societies: DEFAULT_SOCIETIES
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
			siteSettings: settingsRows[0] ?? DEFAULT_SETTINGS,
			societies: societyRows.length > 0 ? societyRows : DEFAULT_SOCIETIES
		};
	} catch {
		return {
			siteSettings: DEFAULT_SETTINGS,
			societies: DEFAULT_SOCIETIES
		};
	}
};
