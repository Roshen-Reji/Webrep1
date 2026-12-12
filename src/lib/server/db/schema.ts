import {
	pgTable,
	pgEnum,
	text,
	integer,
	boolean,
	timestamp,
	jsonb,
	primaryKey,
	index
} from 'drizzle-orm/pg-core';

// ============================================================================
// ENUMS
// ============================================================================

export const userRoleEnum = pgEnum('user_role', [
	'super_admin',  // Full system control, manages roles, site settings, & faculty
	'faculty',      // Branch Counselor / Advisor: Approves/rejects content & batches
	'webmaster',    // Full CRUD + Faculty tab management (non-faculty requires approval)
	'chair',        // SB Chair: Content CRUD (requires faculty approval)
	'society_lead'  // Chapter Lead: Scoped CRUD (requires faculty approval)
]);

export const approvalStatusEnum = pgEnum('approval_status', [
	'draft',
	'pending_approval',
	'approved',
	'rejected'
]);

export const eventModeEnum = pgEnum('event_mode', ['online', 'offline', 'hybrid']);

export const websiteRouteModeEnum = pgEnum('website_route_mode', [
	'redirect',  // Default: Edge-cached HTTP 307/308 redirect (safe for protected sites)
	'rewrite',   // Opt-in: Reverse-proxy under www.ieeecek.com/<slug> (after pre-flight check)
	'subdomain'  // Catalog: External subdomain (e.g., hack.ieeecek.com) tracked in admin
]);

export const approvalEntityEnum = pgEnum('approval_entity', [
	'event',
	'member',
	'achievement',
	'gallery',
	'website'
]);

export const societyBgStyleEnum = pgEnum('society_bg_style', [
	'dot_matrix',
	'svg_blueprint',
	'image'
]);

// ============================================================================
// SITE SETTINGS (MANAGED BY SUPER_ADMIN)
// ============================================================================

export const siteSettings = pgTable('site_settings', {
	id: text('id').primaryKey().default('default'),
	branchName: text('branch_name').notNull().default('IEEE SB CE KGR'),
	foundingYear: integer('founding_year').notNull().default(2015),
	joinIeeeUrl: text('join_ieee_url').notNull().default('https://www.ieee.org/membership/join/index.html'),
	contactEmail: text('contact_email').notNull().default('sb.cek@ieee.org'),
	baselineMembers: integer('baseline_members').notNull().default(200),
	baselineEvents: integer('baseline_events').notNull().default(50),
	baselineAwards: integer('baseline_awards').notNull().default(15),
	updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// ============================================================================
// CORE ORGANIZATIONAL TABLES
// ============================================================================

export const societies = pgTable('societies', {
	id: text('id').primaryKey(),
	slug: text('slug').notNull().unique(),
	name: text('name').notNull(),
	shortCode: text('short_code').notNull(), // 'SB', 'CS', 'WIE', etc.
	accentColor: text('accent_color').notNull().default('#00629B'),
	bgStyle: societyBgStyleEnum('bg_style').notNull().default('dot_matrix'),
	bgImageUrl: text('bg_image_url'),
	pyramidTier: integer('pyramid_tier').notNull().default(1),
	description: text('description'),
	logoUrl: text('logo_url'),
	sortOrder: integer('sort_order').notNull().default(0),
	createdAt: timestamp('created_at').defaultNow().notNull()
});

export const committeeYears = pgTable('committee_years', {
	id: text('id').primaryKey(),
	label: text('label').notNull().unique(), // e.g., '2026-27'
	isCurrent: boolean('is_current').notNull().default(false),
	sortOrder: integer('sort_order').notNull().default(0)
});

// ============================================================================
// BETTER AUTH TABLES
// ============================================================================

export const user = pgTable('user', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	email: text('email').notNull().unique(),
	emailVerified: boolean('email_verified').notNull().default(false),
	image: text('image'),
	role: userRoleEnum('role').notNull().default('society_lead'),
	assignedSocietyId: text('assigned_society_id').references(() => societies.id, {
		onDelete: 'set null'
	}),
	createdAt: timestamp('created_at').defaultNow().notNull(),
	updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const session = pgTable('session', {
	id: text('id').primaryKey(),
	expiresAt: timestamp('expires_at').notNull(),
	token: text('token').notNull().unique(),
	createdAt: timestamp('created_at').defaultNow().notNull(),
	updatedAt: timestamp('updated_at').defaultNow().notNull(),
	ipAddress: text('ip_address'),
	userAgent: text('user_agent'),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' })
});

export const account = pgTable('account', {
	id: text('id').primaryKey(),
	accountId: text('account_id').notNull(),
	providerId: text('provider_id').notNull(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	accessToken: text('access_token'),
	refreshToken: text('refresh_token'),
	idToken: text('id_token'),
	accessTokenExpiresAt: timestamp('access_token_expires_at'),
	refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
	scope: text('scope'),
	password: text('password'),
	createdAt: timestamp('created_at').defaultNow().notNull(),
	updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const verification = pgTable('verification', {
	id: text('id').primaryKey(),
	identifier: text('identifier').notNull(),
	value: text('value').notNull(),
	expiresAt: timestamp('expires_at').notNull(),
	createdAt: timestamp('created_at').defaultNow(),
	updatedAt: timestamp('updated_at').defaultNow()
});

// ============================================================================
// FACULTY TAB (CREATED BY SUPER_ADMIN / WEBMASTER — EXEMPT FROM APPROVAL QUEUE)
// ============================================================================

export const faculty = pgTable('faculty', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	role: text('role').notNull(), // 'Branch Counselor', 'CS Faculty Advisor', etc.
	department: text('department').notNull(),
	email: text('email'),
	message: text('message'),
	imageUrl: text('image_url'),
	blurhash: text('blurhash'),
	sortOrder: integer('sort_order').notNull().default(0),
	isActive: boolean('is_active').notNull().default(true),
	createdById: text('created_by_id').references(() => user.id, { onDelete: 'set null' }),
	updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// ============================================================================
// BATCH APPROVALS (ONE-TAP REVIEW FOR BULK EXECOM / GALLERY UPLOADS)
// ============================================================================

export const approvalBatches = pgTable('approval_batches', {
	id: text('id').primaryKey(),
	title: text('title').notNull(), // e.g., '2026-27 Execom Roster (24 members)'
	entityType: approvalEntityEnum('entity_type').notNull(),
	status: approvalStatusEnum('status').notNull().default('pending_approval'),
	submittedById: text('submitted_by_id').references(() => user.id, { onDelete: 'set null' }),
	reviewedById: text('reviewed_by_id').references(() => user.id, { onDelete: 'set null' }),
	reviewNote: text('review_note'),
	createdAt: timestamp('created_at').defaultNow().notNull(),
	reviewedAt: timestamp('reviewed_at')
});

// ============================================================================
// CONTENT TABLES (REQUIRE FACULTY APPROVAL + NON-DESTRUCTIVE PENDING PATCHES)
// ============================================================================

export const members = pgTable(
	'members',
	{
		id: text('id').primaryKey(),
		name: text('name').notNull(),
		role: text('role').notNull(),
		societyId: text('society_id').references(() => societies.id, { onDelete: 'set null' }),
		termYearId: text('term_year_id')
			.notNull()
			.references(() => committeeYears.id, { onDelete: 'cascade' }),
		imageUrl: text('image_url'),
		blurhash: text('blurhash'),
		linkedinUrl: text('linkedin_url'),
		githubUrl: text('github_url'),
		portfolioUrl: text('portfolio_url'),
		sortOrder: integer('sort_order').notNull().default(0),
		// Governance
		approvalStatus: approvalStatusEnum('approval_status').notNull().default('pending_approval'),
		pendingPatch: jsonb('pending_patch'), // Staged edits while live record stays published
		batchId: text('batch_id').references(() => approvalBatches.id, { onDelete: 'set null' }),
		submittedById: text('submitted_by_id').references(() => user.id, { onDelete: 'set null' }),
		reviewedById: text('reviewed_by_id').references(() => user.id, { onDelete: 'set null' }),
		reviewNote: text('review_note'),
		reviewedAt: timestamp('reviewed_at'),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at').defaultNow().notNull()
	},
	(table) => [index('members_term_status_idx').on(table.termYearId, table.approvalStatus)]
);

export const events = pgTable(
	'events',
	{
		id: text('id').primaryKey(),
		slug: text('slug').notNull().unique(),
		title: text('title').notNull(),
		summary: text('summary').notNull(),
		contentMarkdown: text('content_markdown').notNull(),
		societyId: text('society_id')
			.notNull()
			.references(() => societies.id, { onDelete: 'restrict' }),
		mode: eventModeEnum('mode').notNull().default('offline'),
		feeInr: integer('fee_inr').notNull().default(0),
		startDate: timestamp('start_date').notNull(),
		endDate: timestamp('end_date'),
		timeLabel: text('time_label'),
		venue: text('venue').notNull(),
		registrationUrl: text('registration_url'),
		coverImageUrl: text('cover_image_url'),
		coverBlurhash: text('cover_blurhash'),
		isFeatured: boolean('is_featured').notNull().default(false),
		// Governance
		approvalStatus: approvalStatusEnum('approval_status').notNull().default('pending_approval'),
		pendingPatch: jsonb('pending_patch'),
		batchId: text('batch_id').references(() => approvalBatches.id, { onDelete: 'set null' }),
		submittedById: text('submitted_by_id').references(() => user.id, { onDelete: 'set null' }),
		reviewedById: text('reviewed_by_id').references(() => user.id, { onDelete: 'set null' }),
		reviewNote: text('review_note'),
		reviewedAt: timestamp('reviewed_at'),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at').defaultNow().notNull()
	},
	(table) => [index('events_status_date_idx').on(table.approvalStatus, table.startDate)]
);

export const tags = pgTable('tags', {
	id: text('id').primaryKey(),
	slug: text('slug').notNull().unique(),
	name: text('name').notNull()
});

export const eventTags = pgTable(
	'event_tags',
	{
		eventId: text('event_id')
			.notNull()
			.references(() => events.id, { onDelete: 'cascade' }),
		tagId: text('tag_id')
			.notNull()
			.references(() => tags.id, { onDelete: 'cascade' })
	},
	(table) => [primaryKey({ columns: [table.eventId, table.tagId] })]
);

export const achievements = pgTable(
	'achievements',
	{
		id: text('id').primaryKey(),
		slug: text('slug').notNull().unique(),
		title: text('title').notNull(),
		year: integer('year').notNull(),
		summary: text('summary').notNull(),
		storyMarkdown: text('story_markdown').notNull(),
		societyId: text('society_id').references(() => societies.id, { onDelete: 'set null' }),
		coverImageUrl: text('cover_image_url'),
		coverBlurhash: text('cover_blurhash'),
		isFeatured: boolean('is_featured').notNull().default(false),
		showInMemoryLane: boolean('show_in_memory_lane').notNull().default(true),
		// Governance
		approvalStatus: approvalStatusEnum('approval_status').notNull().default('pending_approval'),
		pendingPatch: jsonb('pending_patch'),
		batchId: text('batch_id').references(() => approvalBatches.id, { onDelete: 'set null' }),
		submittedById: text('submitted_by_id').references(() => user.id, { onDelete: 'set null' }),
		reviewedById: text('reviewed_by_id').references(() => user.id, { onDelete: 'set null' }),
		reviewNote: text('review_note'),
		reviewedAt: timestamp('reviewed_at'),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at').defaultNow().notNull()
	},
	(table) => [index('achievements_status_year_idx').on(table.approvalStatus, table.year)]
);

export const gallery = pgTable(
	'gallery',
	{
		id: text('id').primaryKey(),
		title: text('title').notNull(),
		caption: text('caption'),
		eventId: text('event_id').references(() => events.id, { onDelete: 'set null' }),
		societyId: text('society_id').references(() => societies.id, { onDelete: 'set null' }),
		year: integer('year').notNull(),
		imageUrl: text('image_url').notNull(),
		blurhash: text('blurhash'),
		// Governance
		approvalStatus: approvalStatusEnum('approval_status').notNull().default('pending_approval'),
		pendingPatch: jsonb('pending_patch'),
		batchId: text('batch_id').references(() => approvalBatches.id, { onDelete: 'set null' }),
		submittedById: text('submitted_by_id').references(() => user.id, { onDelete: 'set null' }),
		reviewedById: text('reviewed_by_id').references(() => user.id, { onDelete: 'set null' }),
		reviewNote: text('review_note'),
		reviewedAt: timestamp('reviewed_at'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [index('gallery_status_year_idx').on(table.approvalStatus, table.year)]
);

// ============================================================================
// WEBSITES TAB — 3-MODE ROUTING ENGINE (REDIRECT / REWRITE / SUBDOMAIN)
// ============================================================================

export const websites = pgTable(
	'websites',
	{
		id: text('id').primaryKey(),
		slug: text('slug').notNull().unique(),
		title: text('title').notNull(),
		targetUrl: text('target_url').notNull(),
		mode: websiteRouteModeEnum('mode').notNull().default('redirect'),
		isProtectedOrigin: boolean('is_protected_origin').notNull().default(false),
		clicks: integer('clicks').notNull().default(0),
		// Governance
		approvalStatus: approvalStatusEnum('approval_status').notNull().default('pending_approval'),
		pendingPatch: jsonb('pending_patch'),
		batchId: text('batch_id').references(() => approvalBatches.id, { onDelete: 'set null' }),
		submittedById: text('submitted_by_id').references(() => user.id, { onDelete: 'set null' }),
		reviewedById: text('reviewed_by_id').references(() => user.id, { onDelete: 'set null' }),
		reviewNote: text('review_note'),
		reviewedAt: timestamp('reviewed_at'),
		createdAt: timestamp('created_at').defaultNow().notNull(),
		updatedAt: timestamp('updated_at').defaultNow().notNull()
	},
	(table) => [index('websites_slug_status_idx').on(table.slug, table.approvalStatus)]
);

// ============================================================================
// AUDIT LOG FOR FACULTY APPROVALS
// ============================================================================

export const approvalLogs = pgTable('approval_logs', {
	id: text('id').primaryKey(),
	entityType: approvalEntityEnum('entity_type').notNull(),
	entityId: text('entity_id').notNull(),
	batchId: text('batch_id').references(() => approvalBatches.id, { onDelete: 'set null' }),
	action: approvalStatusEnum('action').notNull(),
	actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
	note: text('note'),
	createdAt: timestamp('created_at').defaultNow().notNull()
});