import { z } from 'zod';

export const RESERVED_SLUGS = new Set([
	'admin',
	'api',
	'auth',
	'login',
	'logout',
	'events',
	'societies',
	'execom',
	'about',
	'achievements',
	'gallery',
	'join',
	'sitemap.xml',
	'robots.txt',
	'rss.xml',
	'llms.txt',
	'og',
	'_app',
	'favicon.ico'
]);

export function slugify(value: string): string {
	return value
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 80);
}

const optionalUrl = z
	.string()
	.trim()
	.refine(
		(val) => {
			if (!val) return true;
			try {
				const u = new URL(val);
				return u.protocol === 'http:' || u.protocol === 'https:';
			} catch {
				return false;
			}
		},
		{ message: 'Enter a valid http:// or https:// URL.' }
	)
	.transform((val) => val || null)
	.nullable()
	.default(null);

const isSafeMediaRef = (val: string): boolean => {
	if (val.startsWith('/')) {
		return !val.startsWith('//') && val.length > 1;
	}
	try {
		const u = new URL(val);
		return u.protocol === 'http:' || u.protocol === 'https:';
	} catch {
		return false;
	}
};

const requiredMediaUrl = z
	.string()
	.trim()
	.min(2, 'Image URL is required.')
	.refine(isSafeMediaRef, { message: 'Enter a valid http(s):// image URL or /sample/... path.' });

const optionalMediaUrl = z
	.string()
	.trim()
	.refine((val) => !val || isSafeMediaRef(val), {
		message: 'Enter a valid http(s):// image URL or /sample/... path.'
	})
	.transform((val) => val || null)
	.nullable()
	.default(null);

const optionalText = z
	.string()
	.trim()
	.transform((val) => val || null)
	.nullable()
	.default(null);

const slugField = z
	.string()
	.trim()
	.toLowerCase()
	.min(2, 'Slug must be at least 2 characters.')
	.max(80, 'Slug must be at most 80 characters.')
	.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers, and hyphens.');

export const eventInputSchema = z.object({
	title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(140),
	slug: slugField,
	summary: z.string().trim().min(10, 'Summary must be at least 10 characters.').max(320),
	contentMarkdown: z.string().trim().min(10, 'Event details are required.').max(20000),
	societyId: z.string().trim().min(1, 'Society is required.'),
	mode: z.enum(['online', 'offline', 'hybrid']),
	feeInr: z.coerce.number().int().min(0, 'Fee cannot be negative.').max(100000),
	startDate: z.string().trim().min(1, 'Start date/time is required.'),
	endDate: optionalText,
	timeLabel: optionalText,
	venue: z.string().trim().min(2, 'Venue is required.').max(180),
	registrationUrl: optionalUrl,
	coverImageUrl: optionalMediaUrl,
	coverBlurhash: optionalText,
	isFeatured: z.boolean().default(false),
	tagsCsv: z.string().trim().max(300).default('')
});

export const memberInputSchema = z.object({
	name: z.string().trim().min(2, 'Member name is required.').max(120),
	role: z.string().trim().min(2, 'Position/role is required.').max(120),
	societyId: optionalText,
	termYearId: z.string().trim().min(1, 'Term year is required.'),
	imageUrl: optionalMediaUrl,
	blurhash: optionalText,
	linkedinUrl: optionalUrl,
	githubUrl: optionalUrl,
	portfolioUrl: optionalUrl,
	sortOrder: z.coerce.number().int().min(0).max(9999).default(0)
});

export const bulkMembersSchema = z.object({
	batchTitle: z.string().trim().min(3, 'Batch title is required.').max(140),
	termYearId: z.string().trim().min(1, 'Term year is required.'),
	members: z
		.array(memberInputSchema.omit({ termYearId: true }))
		.min(1, 'Add at least one member row.')
		.max(60, 'Maximum 60 members per batch.')
});

export const achievementInputSchema = z.object({
	title: z.string().trim().min(3, 'Title is required.').max(160),
	slug: slugField,
	year: z.coerce.number().int().min(2015, 'Year cannot be earlier than Est. 2015.').max(2100),
	summary: z.string().trim().min(10, 'Summary must be at least 10 characters.').max(400),
	storyMarkdown: z.string().trim().min(10, 'Full story is required.').max(20000),
	societyId: optionalText,
	coverImageUrl: optionalMediaUrl,
	coverBlurhash: optionalText,
	isFeatured: z.boolean().default(false),
	showInMemoryLane: z.boolean().default(true)
});

export const galleryItemInputSchema = z.object({
	title: z.string().trim().min(2, 'Photo title is required.').max(140),
	caption: optionalText,
	eventId: optionalText,
	societyId: optionalText,
	year: z.coerce.number().int().min(2015).max(2100),
	imageUrl: requiredMediaUrl,
	blurhash: optionalText
});

export const galleryBatchInputSchema = z.object({
	batchTitle: z.string().trim().min(3, 'Batch title is required.').max(140),
	eventId: optionalText,
	societyId: optionalText,
	year: z.coerce.number().int().min(2015).max(2100),
	items: z
		.array(
			z.object({
				title: z.string().trim().min(2).max(140),
				caption: optionalText,
				imageUrl: requiredMediaUrl,
				blurhash: optionalText
			})
		)
		.min(1, 'Upload at least one photo.')
		.max(40, 'Maximum 40 photos per batch.')
});

export const websiteInputSchema = z.object({
	slug: slugField.refine((s) => !RESERVED_SLUGS.has(s), {
		message: 'This slug is reserved by core site routes and cannot be used.'
	}),
	title: z.string().trim().min(2, 'Title is required.').max(120),
	targetUrl: z
		.string()
		.trim()
		.url('Enter a valid target URL starting with https:// or http://.')
		.refine(
			(val) => {
				try {
					const u = new URL(val);
					return u.protocol === 'http:' || u.protocol === 'https:';
				} catch {
					return false;
				}
			},
			{ message: 'Target URL must use http:// or https://.' }
		),
	mode: z.enum(['redirect', 'rewrite', 'subdomain']),
	isProtectedOrigin: z.boolean().default(false)
});

export const facultyInputSchema = z.object({
	name: z.string().trim().min(2, 'Faculty name is required.').max(120),
	role: z.string().trim().min(2, 'Designation/role is required.').max(120),
	department: z.string().trim().min(2, 'Department is required.').max(120),
	email: z
		.string()
		.trim()
		.email('Invalid email address.')
		.or(z.literal(''))
		.transform((v) => v || null),
	message: optionalText,
	imageUrl: optionalMediaUrl,
	blurhash: optionalText,
	sortOrder: z.coerce.number().int().min(0).max(999).default(0),
	isActive: z.boolean().default(true)
});

export const facultyInviteInputSchema = z.object({
	name: z.string().trim().min(2, 'Name is required.').max(120),
	email: z.string().trim().toLowerCase().email('Enter a valid faculty email.'),
	password: z.string().min(8, 'Temporary password must be at least 8 characters.').max(128)
});

export const siteSettingsInputSchema = z.object({
	branchName: z.string().trim().min(3).max(80),
	foundingYear: z.coerce.number().int().min(2000).max(2100),
	joinIeeeUrl: z.string().trim().url('Enter a valid Join IEEE URL.'),
	contactEmail: z.string().trim().email('Enter a valid contact email.'),
	baselineMembers: z.coerce.number().int().min(0).max(100000),
	baselineEvents: z.coerce.number().int().min(0).max(100000),
	baselineAwards: z.coerce.number().int().min(0).max(100000)
});

export const societyInputSchema = z.object({
	name: z.string().trim().min(2).max(120),
	slug: slugField,
	shortCode: z.string().trim().toUpperCase().min(1).max(12),
	accentColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex color like #00629B.'),
	bgStyle: z.enum(['dot_matrix', 'svg_blueprint', 'image']).default('dot_matrix'),
	bgImageUrl: optionalMediaUrl,
	pyramidTier: z.coerce.number().int().min(1).max(3).default(1),
	description: optionalText,
	sortOrder: z.coerce.number().int().min(0).max(999).default(0)
});

export const societyUpdateSchema = societyInputSchema.extend({
	id: z.string().trim().min(1, 'Society ID is required.')
});

export const committeeYearInputSchema = z.object({
	label: z
		.string()
		.trim()
		.regex(/^\d{4}-\d{2}$/, 'Format must be YYYY-YY (e.g., 2026-27).'),
	isCurrent: z.boolean().default(false),
	sortOrder: z.coerce.number().int().min(0).max(999).default(0)
});

export const userCreateInputSchema = z.object({
	name: z.string().trim().min(2).max(120),
	email: z.string().trim().toLowerCase().email(),
	password: z.string().min(8).max(128),
	role: z.enum(['super_admin', 'faculty', 'webmaster', 'chair', 'society_lead']),
	assignedSocietyId: optionalText
});
