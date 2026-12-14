import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, hasDatabaseUrl, pool } from './index';
import {
	achievements,
	approvalLogs,
	committeeYears,
	events,
	eventTags,
	faculty,
	gallery,
	members,
	siteSettings,
	societies,
	tags,
	user,
	websites
} from './schema';
import { RESERVED_SLUGS } from '../../validation/admin';

const mediaUrlSchema = z
	.string()
	.trim()
	.refine(
		(val) => {
			if (val.startsWith('/')) {
				return !val.startsWith('//') && val.length > 1;
			}
			try {
				const parsed = new URL(val);
				return parsed.protocol === 'http:' || parsed.protocol === 'https:';
			} catch {
				return false;
			}
		},
		{ message: 'Enter a valid http(s):// URL or root-relative /path.' }
	);

const MigrationManifestSchema = z.object({
	siteSettings: z
		.object({
			branchName: z.string().min(2).max(120),
			foundingYear: z.number().int().min(2000).max(2100),
			joinIeeeUrl: z.string().url(),
			contactEmail: z.string().email(),
			baselineMembers: z.number().int().min(0),
			baselineEvents: z.number().int().min(0),
			baselineAwards: z.number().int().min(0)
		})
		.optional(),
	societies: z
		.array(
			z.object({
				id: z.string().min(2),
				slug: z.string().min(1).max(30),
				name: z.string().min(2),
				shortCode: z.string().min(1).max(16),
				accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
				bgStyle: z.enum(['dot_matrix', 'svg_blueprint', 'image']).default('dot_matrix'),
				bgImageUrl: mediaUrlSchema.nullable().optional(),
				pyramidTier: z.number().int().min(1).max(3).default(1),
				description: z.string().optional(),
				sortOrder: z.number().int().default(0)
			})
		)
		.default([]),
	committeeYears: z
		.array(
			z.object({
				id: z.string().min(2),
				label: z.string().min(4).max(20),
				isCurrent: z.boolean().default(false),
				sortOrder: z.number().int().default(0)
			})
		)
		.default([]),
	tags: z
		.array(
			z.object({
				id: z.string().min(2),
				slug: z.string().min(1).max(60),
				name: z.string().min(1).max(60)
			})
		)
		.default([]),
	faculty: z
		.array(
			z.object({
				id: z.string().min(2),
				name: z.string().min(2),
				role: z.string().min(2),
				department: z.string().min(2),
				email: z.string().email().nullable().optional(),
				message: z.string().nullable().optional(),
				imageUrl: mediaUrlSchema.nullable().optional(),
				blurhash: z.string().nullable().optional(),
				sortOrder: z.number().int().default(0),
				isActive: z.boolean().default(true)
			})
		)
		.default([]),
	members: z
		.array(
			z.object({
				id: z.string().min(2),
				name: z.string().min(2),
				role: z.string().min(2),
				societySlug: z.string().nullable().optional(),
				termYearLabel: z.string().min(4),
				imageUrl: mediaUrlSchema.nullable().optional(),
				blurhash: z.string().nullable().optional(),
				linkedinUrl: z.string().url().nullable().optional(),
				githubUrl: z.string().url().nullable().optional(),
				portfolioUrl: z.string().url().nullable().optional(),
				sortOrder: z.number().int().default(0)
			})
		)
		.default([]),
	events: z
		.array(
			z.object({
				id: z.string().min(2),
				slug: z.string().min(2),
				title: z.string().min(2),
				summary: z.string().min(5),
				contentMarkdown: z.string().min(5),
				societySlug: z.string().min(1),
				mode: z.enum(['online', 'offline', 'hybrid']),
				feeInr: z.number().int().min(0).default(0),
				startDate: z.string().datetime(),
				endDate: z.string().datetime().nullable().optional(),
				timeLabel: z.string().nullable().optional(),
				venue: z.string().min(2),
				registrationUrl: z.string().url().nullable().optional(),
				coverImageUrl: mediaUrlSchema.nullable().optional(),
				coverBlurhash: z.string().nullable().optional(),
				isFeatured: z.boolean().default(false),
				tagSlugs: z.array(z.string()).default([])
			})
		)
		.default([]),
	achievements: z
		.array(
			z.object({
				id: z.string().min(2),
				slug: z.string().min(2),
				title: z.string().min(2),
				year: z.number().int().min(2000).max(2100),
				summary: z.string().min(5),
				storyMarkdown: z.string().min(5),
				societySlug: z.string().nullable().optional(),
				coverImageUrl: mediaUrlSchema.nullable().optional(),
				coverBlurhash: z.string().nullable().optional(),
				isFeatured: z.boolean().default(false),
				showInMemoryLane: z.boolean().default(false)
			})
		)
		.default([]),
	gallery: z
		.array(
			z.object({
				id: z.string().min(2),
				title: z.string().min(2),
				caption: z.string().nullable().optional(),
				eventSlug: z.string().nullable().optional(),
				societySlug: z.string().nullable().optional(),
				year: z.number().int().min(2000).max(2100),
				imageUrl: mediaUrlSchema,
				blurhash: z.string().nullable().optional()
			})
		)
		.default([]),
	websites: z
		.array(
			z.object({
				id: z.string().min(2),
				slug: z
					.string()
					.min(1)
					.refine((s) => !RESERVED_SLUGS.has(s.toLowerCase()), 'Reserved slug is not allowed.'),
				title: z.string().min(2),
				targetUrl: z.string().url(),
				mode: z.enum(['redirect', 'rewrite', 'subdomain']).default('redirect'),
				isProtectedOrigin: z.boolean().default(false)
			})
		)
		.default([])
});

export type LegacyManifest = z.infer<typeof MigrationManifestSchema>;

function parseCliArgs(argv: string[]) {
	const dryRun = argv.includes('--dry-run');
	const fileArg = argv.find((arg) => arg.startsWith('--file='));
	const filePath = fileArg
		? resolve(fileArg.slice('--file='.length))
		: resolve('src/lib/server/db/legacy-content.json');

	return { dryRun, filePath };
}

export function loadValidatedManifest(filePath: string): LegacyManifest {
	const raw = readFileSync(filePath, 'utf8');
	const parsed = JSON.parse(raw);
	return MigrationManifestSchema.parse(parsed);
}

async function runMigration() {
	const { dryRun, filePath } = parseCliArgs(process.argv.slice(2));
	const manifest = loadValidatedManifest(filePath);

	console.log(`Validated manifest: ${filePath}`);
	console.log(
		`Counts -> societies: ${manifest.societies.length}, years: ${manifest.committeeYears.length}, faculty: ${manifest.faculty.length}, members: ${manifest.members.length}, events: ${manifest.events.length}, achievements: ${manifest.achievements.length}, gallery: ${manifest.gallery.length}, websites: ${manifest.websites.length}`
	);

	if (dryRun) {
		console.log('Dry run complete (--dry-run): schema validated with zero database writes.');
		return;
	}

	if (!hasDatabaseUrl()) {
		throw new Error(
			'DATABASE_URL is not configured. Configure .env or run with --dry-run to validate offline.'
		);
	}

	const [adminRow] = await db
		.select({ id: user.id })
		.from(user)
		.where(eq(user.role, 'super_admin'))
		.limit(1);

	const actorId = adminRow?.id ?? null;

	await db.transaction(async (tx) => {
		if (manifest.siteSettings) {
			await tx
				.insert(siteSettings)
				.values({ id: 'default', ...manifest.siteSettings })
				.onConflictDoUpdate({
					target: siteSettings.id,
					set: {
						branchName: manifest.siteSettings.branchName,
						foundingYear: manifest.siteSettings.foundingYear,
						joinIeeeUrl: manifest.siteSettings.joinIeeeUrl,
						contactEmail: manifest.siteSettings.contactEmail,
						baselineMembers: manifest.siteSettings.baselineMembers,
						baselineEvents: manifest.siteSettings.baselineEvents,
						baselineAwards: manifest.siteSettings.baselineAwards,
						updatedAt: new Date()
					}
				});
		}

		for (const soc of manifest.societies) {
			await tx.insert(societies).values(soc).onConflictDoNothing();
		}

		for (const yr of manifest.committeeYears) {
			await tx.insert(committeeYears).values(yr).onConflictDoNothing();
		}

		for (const tag of manifest.tags) {
			await tx.insert(tags).values(tag).onConflictDoNothing();
		}

		const societyRows = await tx.select({ id: societies.id, slug: societies.slug }).from(societies);
		const yearRows = await tx
			.select({ id: committeeYears.id, label: committeeYears.label })
			.from(committeeYears);
		const tagRows = await tx.select({ id: tags.id, slug: tags.slug }).from(tags);

		const socBySlug = new Map(societyRows.map((s) => [s.slug, s.id]));
		const yearByLabel = new Map(yearRows.map((y) => [y.label, y.id]));
		const tagBySlug = new Map(tagRows.map((t) => [t.slug, t.id]));

		for (const fac of manifest.faculty) {
			await tx
				.insert(faculty)
				.values({
					...fac,
					createdById: actorId
				})
				.onConflictDoNothing();
		}

		for (const mem of manifest.members) {
			const termYearId = yearByLabel.get(mem.termYearLabel);
			if (!termYearId) {
				throw new Error(`Unknown committee year label "${mem.termYearLabel}" for member "${mem.name}".`);
			}
			const societyId = mem.societySlug ? (socBySlug.get(mem.societySlug) ?? null) : null;
			await tx
				.insert(members)
				.values({
					id: mem.id,
					name: mem.name,
					role: mem.role,
					societyId,
					termYearId,
					imageUrl: mem.imageUrl ?? null,
					blurhash: mem.blurhash ?? null,
					linkedinUrl: mem.linkedinUrl ?? null,
					githubUrl: mem.githubUrl ?? null,
					portfolioUrl: mem.portfolioUrl ?? null,
					sortOrder: mem.sortOrder,
					approvalStatus: 'approved',
					submittedById: actorId,
					reviewedById: actorId,
					reviewedAt: new Date(),
					reviewNote: 'Imported via legacy migration script'
				})
				.onConflictDoNothing();
		}

		const eventIdBySlug = new Map<string, string>();
		for (const ev of manifest.events) {
			const societyId = socBySlug.get(ev.societySlug);
			if (!societyId) {
				throw new Error(`Unknown society slug "${ev.societySlug}" for event "${ev.title}".`);
			}
			await tx
				.insert(events)
				.values({
					id: ev.id,
					slug: ev.slug,
					title: ev.title,
					summary: ev.summary,
					contentMarkdown: ev.contentMarkdown,
					societyId,
					mode: ev.mode,
					feeInr: ev.feeInr,
					startDate: new Date(ev.startDate),
					endDate: ev.endDate ? new Date(ev.endDate) : null,
					timeLabel: ev.timeLabel ?? null,
					venue: ev.venue,
					registrationUrl: ev.registrationUrl ?? null,
					coverImageUrl: ev.coverImageUrl ?? null,
					coverBlurhash: ev.coverBlurhash ?? null,
					isFeatured: ev.isFeatured,
					approvalStatus: 'approved',
					submittedById: actorId,
					reviewedById: actorId,
					reviewedAt: new Date(),
					reviewNote: 'Imported via legacy migration script'
				})
				.onConflictDoNothing();

			eventIdBySlug.set(ev.slug, ev.id);

			for (const ts of ev.tagSlugs) {
				const tagId = tagBySlug.get(ts);
				if (tagId) {
					await tx.insert(eventTags).values({ eventId: ev.id, tagId }).onConflictDoNothing();
				}
			}

			await tx
				.insert(approvalLogs)
				.values({
					id: `log_mig_${ev.id}`,
					entityType: 'event',
					entityId: ev.id,
					action: 'approved',
					actorId,
					note: 'Legacy content migration'
				})
				.onConflictDoNothing();
		}

		for (const ach of manifest.achievements) {
			const societyId = ach.societySlug ? (socBySlug.get(ach.societySlug) ?? null) : null;
			await tx
				.insert(achievements)
				.values({
					id: ach.id,
					slug: ach.slug,
					title: ach.title,
					year: ach.year,
					summary: ach.summary,
					storyMarkdown: ach.storyMarkdown,
					societyId,
					coverImageUrl: ach.coverImageUrl ?? null,
					coverBlurhash: ach.coverBlurhash ?? null,
					isFeatured: ach.isFeatured,
					showInMemoryLane: ach.showInMemoryLane,
					approvalStatus: 'approved',
					submittedById: actorId,
					reviewedById: actorId,
					reviewedAt: new Date(),
					reviewNote: 'Imported via legacy migration script'
				})
				.onConflictDoNothing();

			await tx
				.insert(approvalLogs)
				.values({
					id: `log_mig_${ach.id}`,
					entityType: 'achievement',
					entityId: ach.id,
					action: 'approved',
					actorId,
					note: 'Legacy content migration'
				})
				.onConflictDoNothing();
		}

		for (const item of manifest.gallery) {
			const societyId = item.societySlug ? (socBySlug.get(item.societySlug) ?? null) : null;
			const eventId = item.eventSlug ? (eventIdBySlug.get(item.eventSlug) ?? null) : null;
			await tx
				.insert(gallery)
				.values({
					id: item.id,
					title: item.title,
					caption: item.caption ?? null,
					eventId,
					societyId,
					year: item.year,
					imageUrl: item.imageUrl,
					blurhash: item.blurhash ?? null,
					approvalStatus: 'approved',
					submittedById: actorId,
					reviewedById: actorId,
					reviewedAt: new Date(),
					reviewNote: 'Imported via legacy migration script'
				})
				.onConflictDoNothing();
		}

		for (const site of manifest.websites) {
			await tx
				.insert(websites)
				.values({
					...site,
					approvalStatus: 'approved',
					submittedById: actorId,
					reviewedById: actorId,
					reviewedAt: new Date(),
					reviewNote: 'Imported via legacy migration script'
				})
				.onConflictDoNothing();
		}
	});

	console.log('Legacy migration completed idempotently.');
}

const isEntrypoint =
	typeof process !== 'undefined' &&
	process.argv[1] &&
	resolve(process.argv[1]).toLowerCase().endsWith('migrate-legacy.ts');

if (isEntrypoint) {
	runMigration()
		.catch((err) => {
			console.error('Migration failed:', err);
			process.exitCode = 1;
		})
		.finally(async () => {
			await pool?.end();
		});
}
