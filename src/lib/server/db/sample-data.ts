import legacyContent from './legacy-content.json';
import type {
	PublicAchievement,
	PublicEvent,
	PublicFaculty,
	PublicGalleryItem,
	PublicMember,
	PublicSiteSettings,
	PublicSocietySummary
} from '$lib/server/public-types';

export const SAMPLE_SITE_SETTINGS: PublicSiteSettings = {
	branchName: legacyContent.siteSettings.branchName,
	foundingYear: legacyContent.siteSettings.foundingYear,
	joinIeeeUrl: legacyContent.siteSettings.joinIeeeUrl,
	contactEmail: legacyContent.siteSettings.contactEmail,
	baselineMembers: legacyContent.siteSettings.baselineMembers,
	baselineEvents: legacyContent.siteSettings.baselineEvents,
	baselineAwards: legacyContent.siteSettings.baselineAwards
};

export const SAMPLE_SOCIETIES: PublicSocietySummary[] = [...legacyContent.societies]
	.sort((a, b) => a.pyramidTier - b.pyramidTier || a.sortOrder - b.sortOrder)
	.map((s) => ({
		id: s.id,
		slug: s.slug,
		name: s.name,
		shortCode: s.shortCode,
		accentColor: s.accentColor,
		bgStyle: s.bgStyle as 'dot_matrix' | 'svg_blueprint' | 'image',
		bgImageUrl: s.bgImageUrl ?? null,
		pyramidTier: s.pyramidTier,
		description: s.description ?? null
	}));

const societyBySlug = new Map(SAMPLE_SOCIETIES.map((s) => [s.slug, s]));
const tagBySlug = new Map(legacyContent.tags.map((t) => [t.slug, { slug: t.slug, name: t.name }]));
const yearByLabel = new Map(legacyContent.committeeYears.map((y) => [y.label, y]));

export const SAMPLE_COMMITTEE_YEARS: Array<{ id: string; label: string; isCurrent: boolean }> = [
	...legacyContent.committeeYears
]
	.sort((a, b) => a.sortOrder - b.sortOrder)
	.map((y) => ({
		id: y.id,
		label: y.label,
		isCurrent: y.isCurrent
	}));

export const SAMPLE_FACULTY: PublicFaculty[] = legacyContent.faculty
	.filter((f) => f.isActive)
	.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
	.map((f) => ({
		id: f.id,
		name: f.name,
		role: f.role,
		department: f.department,
		email: f.email ?? null,
		message: f.message ?? null,
		imageUrl: f.imageUrl ?? null,
		blurhash: f.blurhash ?? null,
		sortOrder: f.sortOrder
	}));

export const SAMPLE_MEMBERS: PublicMember[] = [...legacyContent.members]
	.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
	.map((m) => {
		const soc = m.societySlug ? societyBySlug.get(m.societySlug) : undefined;
		const termYear = yearByLabel.get(m.termYearLabel);
		return {
			id: m.id,
			name: m.name,
			role: m.role,
			societyId: soc?.id ?? null,
			societyCode: soc?.shortCode ?? 'SB',
			societyName: soc?.name ?? 'Main Student Branch',
			termYearId: termYear?.id ?? 'year_2026_27',
			imageUrl: m.imageUrl ?? null,
			blurhash: m.blurhash ?? null,
			linkedinUrl: m.linkedinUrl ?? null,
			githubUrl: m.githubUrl ?? null,
			portfolioUrl: m.portfolioUrl ?? null,
			sortOrder: m.sortOrder
		};
	});

export const SAMPLE_EVENTS: PublicEvent[] = [...legacyContent.events]
	.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())
	.map((ev) => {
		const soc = societyBySlug.get(ev.societySlug) ?? SAMPLE_SOCIETIES[0];
		return {
			id: ev.id,
			slug: ev.slug,
			title: ev.title,
			summary: ev.summary,
			contentMarkdown: ev.contentMarkdown,
			societyId: soc.id,
			societyCode: soc.shortCode,
			societyName: soc.name,
			societySlug: soc.slug,
			societyColor: soc.accentColor,
			mode: ev.mode as 'online' | 'offline' | 'hybrid',
			feeInr: ev.feeInr,
			startDate: ev.startDate,
			endDate: ev.endDate ?? null,
			timeLabel: ev.timeLabel ?? null,
			venue: ev.venue,
			registrationUrl: ev.registrationUrl ?? null,
			coverImageUrl: ev.coverImageUrl ?? null,
			coverBlurhash: ev.coverBlurhash ?? null,
			isFeatured: ev.isFeatured,
			tags: (ev.tagSlugs ?? [])
				.map((slug) => tagBySlug.get(slug))
				.filter((tag): tag is { slug: string; name: string } => Boolean(tag))
		};
	});

const eventBySlug = new Map(SAMPLE_EVENTS.map((ev) => [ev.slug, ev]));

export const SAMPLE_ACHIEVEMENTS: PublicAchievement[] = [...legacyContent.achievements]
	.sort((a, b) => b.year - a.year)
	.map((ach) => {
		const soc = ach.societySlug ? societyBySlug.get(ach.societySlug) : undefined;
		return {
			id: ach.id,
			slug: ach.slug,
			title: ach.title,
			year: ach.year,
			summary: ach.summary,
			storyMarkdown: ach.storyMarkdown,
			societyId: soc?.id ?? null,
			societyCode: soc?.shortCode ?? null,
			societyName: soc?.name ?? null,
			coverImageUrl: ach.coverImageUrl ?? null,
			coverBlurhash: ach.coverBlurhash ?? null,
			isFeatured: ach.isFeatured,
			showInMemoryLane: ach.showInMemoryLane
		};
	});

export const SAMPLE_GALLERY: PublicGalleryItem[] = [...legacyContent.gallery]
	.sort((a, b) => b.year - a.year)
	.map((item) => {
		const soc = item.societySlug ? societyBySlug.get(item.societySlug) : undefined;
		const ev = item.eventSlug ? eventBySlug.get(item.eventSlug) : undefined;
		return {
			id: item.id,
			title: item.title,
			caption: item.caption ?? null,
			eventId: ev?.id ?? null,
			eventTitle: ev?.title ?? null,
			societyId: soc?.id ?? null,
			societyCode: soc?.shortCode ?? null,
			societySlug: soc?.slug ?? null,
			year: item.year,
			imageUrl: item.imageUrl,
			blurhash: item.blurhash ?? null
		};
	});
