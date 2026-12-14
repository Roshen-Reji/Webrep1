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

export interface PublicEvent {
	id: string;
	slug: string;
	title: string;
	summary: string;
	contentMarkdown: string;
	societyId: string;
	societyCode: string;
	societyName: string;
	societySlug: string;
	societyColor: string;
	mode: 'online' | 'offline' | 'hybrid';
	feeInr: number;
	startDate: string;
	endDate: string | null;
	timeLabel: string | null;
	venue: string;
	registrationUrl: string | null;
	coverImageUrl: string | null;
	coverBlurhash: string | null;
	isFeatured: boolean;
	tags: Array<{ slug: string; name: string }>;
}

export interface PublicMember {
	id: string;
	name: string;
	role: string;
	societyId: string | null;
	societyCode: string;
	societyName: string;
	termYearId: string;
	imageUrl: string | null;
	blurhash: string | null;
	linkedinUrl: string | null;
	githubUrl: string | null;
	portfolioUrl: string | null;
	sortOrder: number;
}

export interface PublicFaculty {
	id: string;
	name: string;
	role: string;
	department: string;
	email: string | null;
	message: string | null;
	imageUrl: string | null;
	blurhash: string | null;
	sortOrder: number;
}

export interface PublicAchievement {
	id: string;
	slug: string;
	title: string;
	year: number;
	summary: string;
	storyMarkdown: string;
	societyId: string | null;
	societyCode: string | null;
	societyName: string | null;
	coverImageUrl: string | null;
	coverBlurhash: string | null;
	isFeatured: boolean;
	showInMemoryLane: boolean;
}

export interface PublicGalleryItem {
	id: string;
	title: string;
	caption: string | null;
	eventId: string | null;
	eventTitle: string | null;
	societyId: string | null;
	societyCode: string | null;
	societySlug: string | null;
	year: number;
	imageUrl: string;
	blurhash: string | null;
	createdAt?: string | null;
}
