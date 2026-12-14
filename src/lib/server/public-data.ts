import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db, hasDatabaseUrl } from '$lib/server/db';
import {
	achievements,
	committeeYears,
	events,
	eventTags,
	faculty,
	gallery,
	members,
	societies,
	tags
} from '$lib/server/db/schema';
import {
	SAMPLE_ACHIEVEMENTS,
	SAMPLE_COMMITTEE_YEARS,
	SAMPLE_EVENTS,
	SAMPLE_FACULTY,
	SAMPLE_GALLERY,
	SAMPLE_MEMBERS
} from '$lib/server/db/sample-data';
import type {
	PublicAchievement,
	PublicEvent,
	PublicFaculty,
	PublicGalleryItem,
	PublicMember,
	PublicSiteSettings,
	PublicSocietySummary
} from '$lib/server/public-types';

export type {
	PublicAchievement,
	PublicEvent,
	PublicFaculty,
	PublicGalleryItem,
	PublicMember
};

export async function getImpactNumbers(settings: PublicSiteSettings) {
	const yearsActive = Math.max(1, new Date().getFullYear() - settings.foundingYear);

	if (!hasDatabaseUrl()) {
		return {
			members: settings.baselineMembers + SAMPLE_MEMBERS.length,
			events: settings.baselineEvents + SAMPLE_EVENTS.length,
			awards: settings.baselineAwards + SAMPLE_ACHIEVEMENTS.length,
			yearsActive
		};
	}

	try {
		const [memCount, evCount, achCount] = await Promise.all([
			db
				.select({ count: sql<number>`count(*)::int` })
				.from(members)
				.where(eq(members.approvalStatus, 'approved')),
			db
				.select({ count: sql<number>`count(*)::int` })
				.from(events)
				.where(eq(events.approvalStatus, 'approved')),
			db
				.select({ count: sql<number>`count(*)::int` })
				.from(achievements)
				.where(eq(achievements.approvalStatus, 'approved'))
		]);

		return {
			members: settings.baselineMembers + (memCount[0]?.count ?? 0),
			events: settings.baselineEvents + (evCount[0]?.count ?? 0),
			awards: settings.baselineAwards + (achCount[0]?.count ?? 0),
			yearsActive
		};
	} catch {
		return {
			members: settings.baselineMembers,
			events: settings.baselineEvents,
			awards: settings.baselineAwards,
			yearsActive
		};
	}
}

export async function getApprovedEvents(): Promise<PublicEvent[]> {
	if (!hasDatabaseUrl()) return SAMPLE_EVENTS;

	try {
		const rows = await db
			.select({
				id: events.id,
				slug: events.slug,
				title: events.title,
				summary: events.summary,
				contentMarkdown: events.contentMarkdown,
				societyId: events.societyId,
				societyCode: societies.shortCode,
				societyName: societies.name,
				societySlug: societies.slug,
				societyColor: societies.accentColor,
				mode: events.mode,
				feeInr: events.feeInr,
				startDate: events.startDate,
				endDate: events.endDate,
				timeLabel: events.timeLabel,
				venue: events.venue,
				registrationUrl: events.registrationUrl,
				coverImageUrl: events.coverImageUrl,
				coverBlurhash: events.coverBlurhash,
				isFeatured: events.isFeatured
			})
			.from(events)
			.innerJoin(societies, eq(events.societyId, societies.id))
			.where(eq(events.approvalStatus, 'approved'))
			.orderBy(desc(events.startDate));

		const tagMap = new Map<string, Array<{ slug: string; name: string }>>();
		if (rows.length > 0) {
			const joinedTags = await db
				.select({
					eventId: eventTags.eventId,
					slug: tags.slug,
					name: tags.name
				})
				.from(eventTags)
				.innerJoin(tags, eq(eventTags.tagId, tags.id))
				.where(
					inArray(
						eventTags.eventId,
						rows.map((r) => r.id)
					)
				);

			for (const row of joinedTags) {
				const list = tagMap.get(row.eventId) ?? [];
				list.push({ slug: row.slug, name: row.name });
				tagMap.set(row.eventId, list);
			}
		}

		return rows.map((row) => ({
			...row,
			startDate: row.startDate.toISOString(),
			endDate: row.endDate ? row.endDate.toISOString() : null,
			tags: tagMap.get(row.id) ?? []
		}));
	} catch {
		return [];
	}
}

export async function getApprovedEventBySlug(slug: string): Promise<{
	event: PublicEvent | null;
	photos: PublicGalleryItem[];
}> {
	if (!hasDatabaseUrl()) {
		const event = SAMPLE_EVENTS.find((ev) => ev.slug === slug) ?? null;
		const photos = event ? SAMPLE_GALLERY.filter((p) => p.eventId === event.id) : [];
		return { event, photos };
	}

	try {
		const rows = await db
			.select({
				id: events.id,
				slug: events.slug,
				title: events.title,
				summary: events.summary,
				contentMarkdown: events.contentMarkdown,
				societyId: events.societyId,
				societyCode: societies.shortCode,
				societyName: societies.name,
				societySlug: societies.slug,
				societyColor: societies.accentColor,
				mode: events.mode,
				feeInr: events.feeInr,
				startDate: events.startDate,
				endDate: events.endDate,
				timeLabel: events.timeLabel,
				venue: events.venue,
				registrationUrl: events.registrationUrl,
				coverImageUrl: events.coverImageUrl,
				coverBlurhash: events.coverBlurhash,
				isFeatured: events.isFeatured
			})
			.from(events)
			.innerJoin(societies, eq(events.societyId, societies.id))
			.where(and(eq(events.slug, slug), eq(events.approvalStatus, 'approved')))
			.limit(1);

		const row = rows[0];
		if (!row) return { event: null, photos: [] };

		const [joinedTags, photoRows] = await Promise.all([
			db
				.select({ slug: tags.slug, name: tags.name })
				.from(eventTags)
				.innerJoin(tags, eq(eventTags.tagId, tags.id))
				.where(eq(eventTags.eventId, row.id)),
			db
				.select({
					id: gallery.id,
					title: gallery.title,
					caption: gallery.caption,
					eventId: gallery.eventId,
					societyId: gallery.societyId,
					year: gallery.year,
					imageUrl: gallery.imageUrl,
					blurhash: gallery.blurhash,
					createdAt: gallery.createdAt
				})
				.from(gallery)
				.where(and(eq(gallery.eventId, row.id), eq(gallery.approvalStatus, 'approved')))
				.orderBy(desc(gallery.createdAt))
		]);

		return {
			event: {
				...row,
				startDate: row.startDate.toISOString(),
				endDate: row.endDate ? row.endDate.toISOString() : null,
				tags: joinedTags
			},
			photos: photoRows.map((p) => ({
				...p,
				createdAt: p.createdAt.toISOString(),
				eventTitle: row.title,
				societyCode: row.societyCode,
				societySlug: row.societySlug
			}))
		};
	} catch {
		return { event: null, photos: [] };
	}
}

export async function getApprovedFaculty(): Promise<PublicFaculty[]> {
	if (!hasDatabaseUrl()) return SAMPLE_FACULTY;
	try {
		return await db
			.select({
				id: faculty.id,
				name: faculty.name,
				role: faculty.role,
				department: faculty.department,
				email: faculty.email,
				message: faculty.message,
				imageUrl: faculty.imageUrl,
				blurhash: faculty.blurhash,
				sortOrder: faculty.sortOrder
			})
			.from(faculty)
			.where(eq(faculty.isActive, true))
			.orderBy(asc(faculty.sortOrder), asc(faculty.name));
	} catch {
		return [];
	}
}

export async function getApprovedExecom(requestedYearLabel?: string): Promise<{
	years: Array<{ id: string; label: string; isCurrent: boolean }>;
	activeYear: { id: string; label: string; isCurrent: boolean } | null;
	members: PublicMember[];
	faculty: PublicFaculty[];
}> {
	const facultyList = await getApprovedFaculty();
	if (!hasDatabaseUrl()) {
		const activeYear = requestedYearLabel
			? (SAMPLE_COMMITTEE_YEARS.find((y) => y.label === requestedYearLabel) ?? null)
			: (SAMPLE_COMMITTEE_YEARS.find((y) => y.isCurrent) ?? SAMPLE_COMMITTEE_YEARS[0] ?? null);

		return {
			years: SAMPLE_COMMITTEE_YEARS,
			activeYear,
			members: activeYear
				? SAMPLE_MEMBERS.filter((m) => m.termYearId === activeYear.id)
				: [],
			faculty: facultyList
		};
	}

	try {
		const [years, societyRows] = await Promise.all([
			db
				.select({
					id: committeeYears.id,
					label: committeeYears.label,
					isCurrent: committeeYears.isCurrent
				})
				.from(committeeYears)
				.orderBy(asc(committeeYears.sortOrder)),
			db.select({ id: societies.id, shortCode: societies.shortCode, name: societies.name }).from(societies)
		]);

		const activeYear = requestedYearLabel
			? (years.find((y) => y.label === requestedYearLabel) ?? null)
			: (years.find((y) => y.isCurrent) ?? years[0] ?? null);

		if (!activeYear) {
			return { years, activeYear: null, members: [], faculty: facultyList };
		}

		const societyMap = new Map(societyRows.map((s) => [s.id, s]));

		const memberRows = await db
			.select()
			.from(members)
			.where(and(eq(members.termYearId, activeYear.id), eq(members.approvalStatus, 'approved')))
			.orderBy(asc(members.sortOrder), asc(members.name));

		return {
			years,
			activeYear,
			faculty: facultyList,
			members: memberRows.map((m) => {
				const soc = m.societyId ? societyMap.get(m.societyId) : undefined;
				return {
					id: m.id,
					name: m.name,
					role: m.role,
					societyId: m.societyId,
					societyCode: soc?.shortCode ?? 'SB',
					societyName: soc?.name ?? 'Main Student Branch',
					termYearId: m.termYearId,
					imageUrl: m.imageUrl,
					blurhash: m.blurhash,
					linkedinUrl: m.linkedinUrl,
					githubUrl: m.githubUrl,
					portfolioUrl: m.portfolioUrl,
					sortOrder: m.sortOrder
				};
			})
		};
	} catch {
		return { years: [], activeYear: null, members: [], faculty: facultyList };
	}
}

export async function getApprovedAchievements(): Promise<PublicAchievement[]> {
	if (!hasDatabaseUrl()) return SAMPLE_ACHIEVEMENTS;
	try {
		const [rows, societyRows] = await Promise.all([
			db
				.select()
				.from(achievements)
				.where(eq(achievements.approvalStatus, 'approved'))
				.orderBy(desc(achievements.year), desc(achievements.createdAt)),
			db.select({ id: societies.id, shortCode: societies.shortCode, name: societies.name }).from(societies)
		]);

		const socMap = new Map(societyRows.map((s) => [s.id, s]));

		return rows.map((row) => {
			const soc = row.societyId ? socMap.get(row.societyId) : undefined;
			return {
				id: row.id,
				slug: row.slug,
				title: row.title,
				year: row.year,
				summary: row.summary,
				storyMarkdown: row.storyMarkdown,
				societyId: row.societyId,
				societyCode: soc?.shortCode ?? null,
				societyName: soc?.name ?? null,
				coverImageUrl: row.coverImageUrl,
				coverBlurhash: row.coverBlurhash,
				isFeatured: row.isFeatured,
				showInMemoryLane: row.showInMemoryLane
			};
		});
	} catch {
		return [];
	}
}

export async function getApprovedGallery(): Promise<PublicGalleryItem[]> {
	if (!hasDatabaseUrl()) return SAMPLE_GALLERY;
	try {
		const [rows, societyRows, eventRows] = await Promise.all([
			db
				.select()
				.from(gallery)
				.where(eq(gallery.approvalStatus, 'approved'))
				.orderBy(desc(gallery.year), desc(gallery.createdAt)),
			db
				.select({ id: societies.id, shortCode: societies.shortCode, slug: societies.slug })
				.from(societies),
			db.select({ id: events.id, title: events.title }).from(events)
		]);

		const socMap = new Map(societyRows.map((s) => [s.id, s]));
		const evMap = new Map(eventRows.map((e) => [e.id, e.title]));

		return rows.map((row) => {
			const soc = row.societyId ? socMap.get(row.societyId) : undefined;
			return {
				id: row.id,
				title: row.title,
				caption: row.caption,
				eventId: row.eventId,
				eventTitle: row.eventId ? (evMap.get(row.eventId) ?? null) : null,
				societyId: row.societyId,
				societyCode: soc?.shortCode ?? null,
				societySlug: soc?.slug ?? null,
				year: row.year,
				imageUrl: row.imageUrl,
				blurhash: row.blurhash,
				createdAt: row.createdAt.toISOString()
			};
		});
	} catch {
		return [];
	}
}

export interface MainSbTeamMember {
	id: string;
	name: string;
	role: string;
	subtitle?: string;
	imageUrl: string | null;
	blurhash: string | null;
	unitCode: string;
}

export async function getMainSbCoreTeam(maxMembers = 6): Promise<{
	termLabel: string | null;
	coreMembers: MainSbTeamMember[];
}> {
	const execom = await getApprovedExecom();
	const combined: MainSbTeamMember[] = [];

	// Include active Branch Counselor first if present
	const sortedFaculty = [...execom.faculty].sort((a, b) => {
		const aCounselor = /counselor|branch/i.test(a.role) ? 0 : 1;
		const bCounselor = /counselor|branch/i.test(b.role) ? 0 : 1;
		return aCounselor - bCounselor || a.sortOrder - b.sortOrder;
	});
	for (const fac of sortedFaculty.slice(0, 2)) {
		combined.push({
			id: `fac_${fac.id}`,
			name: fac.name,
			role: fac.role,
			subtitle: fac.department,
			imageUrl: fac.imageUrl,
			blurhash: fac.blurhash,
			unitCode: 'FACULTY'
		});
	}

	const mainSbOnly = execom.members.filter(
		(m) => !m.societyId || m.societyCode.toUpperCase() === 'SB'
	);
	for (const mem of mainSbOnly) {
		if (combined.length >= maxMembers) break;
		combined.push({
			id: mem.id,
			name: mem.name,
			role: mem.role,
			imageUrl: mem.imageUrl,
			blurhash: mem.blurhash,
			unitCode: mem.societyCode
		});
	}

	return {
		termLabel: execom.activeYear?.label ?? null,
		coreMembers: combined.slice(0, maxMembers)
	};
}

export interface SocietyShowcaseItem extends PublicSocietySummary {
	eventCount: number;
	lead: PublicMember | null;
}

export async function getSocietiesShowcaseData(
	societyList: PublicSocietySummary[],
	approvedEvents: PublicEvent[]
): Promise<{ termLabel: string | null; societies: SocietyShowcaseItem[] }> {
	const execom = await getApprovedExecom();
	const eventCounts = new Map<string, number>();

	for (const ev of approvedEvents) {
		eventCounts.set(ev.societyId, (eventCounts.get(ev.societyId) ?? 0) + 1);
	}

	const enriched: SocietyShowcaseItem[] = [...societyList]
		.sort((a, b) => a.pyramidTier - b.pyramidTier)
		.map((soc) => {
			const unitMembers = execom.members.filter(
				(m) => m.societyId === soc.id || m.societyCode.toUpperCase() === soc.shortCode.toUpperCase()
			);
			const lead =
				unitMembers.find((m) => /chair|lead|president/i.test(m.role)) ?? unitMembers[0] ?? null;
			return {
				...soc,
				eventCount: eventCounts.get(soc.id) ?? 0,
				lead
			};
		});

	return {
		termLabel: execom.activeYear?.label ?? null,
		societies: enriched
	};
}
