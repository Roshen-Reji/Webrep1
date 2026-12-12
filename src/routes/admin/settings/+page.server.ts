import { fail } from '@sveltejs/kit';
import { hashPassword } from 'better-auth/crypto';
import { asc, desc, eq } from 'drizzle-orm';
import { requireRole } from '$lib/server/auth';
import { db, hasDatabaseUrl } from '$lib/server/db';
import {
	account,
	approvalLogs,
	committeeYears,
	siteSettings,
	societies,
	user
} from '$lib/server/db/schema';
import { notifySuperAdminFacultyInvite } from '$lib/server/email';
import { revalidateTargets } from '$lib/server/revalidate';
import {
	committeeYearInputSchema,
	siteSettingsInputSchema,
	societyInputSchema,
	societyUpdateSchema,
	userCreateInputSchema
} from '$lib/validation/admin';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireRole(locals, ['super_admin'], url.pathname);

	if (!hasDatabaseUrl()) {
		return {
			settings: null,
			societies: [],
			years: [],
			users: [],
			logs: []
		};
	}

	const [settingsRows, societyRows, yearRows, userRows, logRows] = await Promise.all([
		db.select().from(siteSettings).where(eq(siteSettings.id, 'default')).limit(1),
		db.select().from(societies).orderBy(asc(societies.sortOrder)),
		db.select().from(committeeYears).orderBy(asc(committeeYears.sortOrder)),
		db
			.select({
				id: user.id,
				name: user.name,
				email: user.email,
				role: user.role,
				assignedSocietyId: user.assignedSocietyId,
				createdAt: user.createdAt
			})
			.from(user)
			.orderBy(desc(user.createdAt)),
		db.select().from(approvalLogs).orderBy(desc(approvalLogs.createdAt)).limit(30)
	]);

	return {
		settings: settingsRows[0] ?? null,
		societies: societyRows,
		years: yearRows,
		users: userRows,
		logs: logRows
	};
};

export const actions: Actions = {
	updateSettings: async ({ locals, request, url }) => {
		requireRole(locals, ['super_admin'], url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const parsed = siteSettingsInputSchema.safeParse({
			branchName: fd.get('branchName'),
			foundingYear: fd.get('foundingYear'),
			joinIeeeUrl: fd.get('joinIeeeUrl'),
			contactEmail: fd.get('contactEmail'),
			baselineMembers: fd.get('baselineMembers'),
			baselineEvents: fd.get('baselineEvents'),
			baselineAwards: fd.get('baselineAwards')
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid settings values.' });
		}

		await db
			.insert(siteSettings)
			.values({
				id: 'default',
				...parsed.data,
				updatedAt: new Date()
			})
			.onConflictDoUpdate({
				target: siteSettings.id,
				set: {
					...parsed.data,
					updatedAt: new Date()
				}
			});

		await revalidateTargets([{ entityType: 'settings' }], url.origin);
		return { success: 'Site settings saved.' };
	},

	createSociety: async ({ locals, request, url }) => {
		requireRole(locals, ['super_admin'], url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const parsed = societyInputSchema.safeParse({
			name: fd.get('name'),
			slug: fd.get('slug'),
			shortCode: fd.get('shortCode'),
			accentColor: fd.get('accentColor'),
			bgStyle: fd.get('bgStyle') ?? 'dot_matrix',
			bgImageUrl: fd.get('bgImageUrl')?.toString() ?? '',
			pyramidTier: fd.get('pyramidTier') ?? 1,
			description: fd.get('description') ?? '',
			sortOrder: fd.get('sortOrder') ?? 10
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid society details.' });
		}

		try {
			await db.insert(societies).values({
				id: `soc_${parsed.data.slug}`,
				...parsed.data
			});
			await revalidateTargets([{ entityType: 'settings' }], url.origin);
			return { success: `Added society [${parsed.data.shortCode}].` };
		} catch (err) {
			console.error('Create society failed:', err);
			return fail(400, { error: 'Society slug already exists or could not be saved.' });
		}
	},

	updateSociety: async ({ locals, request, url }) => {
		requireRole(locals, ['super_admin'], url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const parsed = societyUpdateSchema.safeParse({
			id: fd.get('id'),
			name: fd.get('name'),
			slug: fd.get('slug'),
			shortCode: fd.get('shortCode'),
			accentColor: fd.get('accentColor'),
			bgStyle: fd.get('bgStyle') ?? 'dot_matrix',
			bgImageUrl: fd.get('bgImageUrl')?.toString() ?? '',
			pyramidTier: fd.get('pyramidTier') ?? 1,
			description: fd.get('description') ?? '',
			sortOrder: fd.get('sortOrder') ?? 0
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid society update.' });
		}

		const { id, ...fields } = parsed.data;
		await db.update(societies).set(fields).where(eq(societies.id, id));
		await revalidateTargets([{ entityType: 'settings' }], url.origin);
		return { success: `Updated society [${fields.shortCode}] appearance & tier.` };
	},

	createYear: async ({ locals, request, url }) => {
		requireRole(locals, ['super_admin'], url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const parsed = committeeYearInputSchema.safeParse({
			label: fd.get('label'),
			isCurrent: fd.get('isCurrent') === 'on',
			sortOrder: fd.get('sortOrder') ?? 0
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid committee year.' });
		}

		try {
			const yearId = `year_${parsed.data.label.replace('-', '_')}`;
			await db.transaction(async (tx) => {
				if (parsed.data.isCurrent) {
					await tx.update(committeeYears).set({ isCurrent: false });
				}
				await tx.insert(committeeYears).values({
					id: yearId,
					...parsed.data
				});
			});
			await revalidateTargets([{ entityType: 'member', termYearLabel: parsed.data.label }], url.origin);
			return { success: `Added committee term ${parsed.data.label}.` };
		} catch (err) {
			console.error('Create committee year failed:', err);
			return fail(400, { error: 'Committee year already exists.' });
		}
	},

	setCurrentYear: async ({ locals, request, url }) => {
		requireRole(locals, ['super_admin'], url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const yearId = fd.get('yearId')?.toString();
		if (!yearId) return fail(400, { error: 'Missing committee year ID.' });

		await db.transaction(async (tx) => {
			await tx.update(committeeYears).set({ isCurrent: false });
			await tx.update(committeeYears).set({ isCurrent: true }).where(eq(committeeYears.id, yearId));
		});

		await revalidateTargets([{ entityType: 'member' }], url.origin);
		return { success: 'Updated active Execom term year.' };
	},

	createUser: async ({ locals, request, url }) => {
		const actor = requireRole(locals, ['super_admin'], url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const parsed = userCreateInputSchema.safeParse({
			name: fd.get('name'),
			email: fd.get('email'),
			password: fd.get('password'),
			role: fd.get('role'),
			assignedSocietyId: fd.get('assignedSocietyId') ?? ''
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid user details.' });
		}

		if (parsed.data.role === 'society_lead' && !parsed.data.assignedSocietyId) {
			return fail(400, { error: 'Society leads must be assigned a society.' });
		}

		const existing = await db
			.select({ id: user.id })
			.from(user)
			.where(eq(user.email, parsed.data.email))
			.limit(1);

		if (existing.length > 0) {
			return fail(400, { error: `An account for ${parsed.data.email} already exists.` });
		}

		const userId = crypto.randomUUID();
		const passwordHash = await hashPassword(parsed.data.password);

		await db.transaction(async (tx) => {
			await tx.insert(user).values({
				id: userId,
				name: parsed.data.name,
				email: parsed.data.email,
				emailVerified: true,
				role: parsed.data.role,
				assignedSocietyId:
					parsed.data.role === 'society_lead' ? parsed.data.assignedSocietyId : null
			});

			await tx.insert(account).values({
				id: crypto.randomUUID(),
				accountId: userId,
				providerId: 'credential',
				userId,
				password: passwordHash
			});
		});

		if (parsed.data.role === 'faculty') {
			const admins = await db
				.select({ email: user.email })
				.from(user)
				.where(eq(user.role, 'super_admin'));
			await notifySuperAdminFacultyInvite({
				superAdminEmails: admins.map((a) => a.email),
				invitedFacultyName: parsed.data.name,
				invitedFacultyEmail: parsed.data.email,
				invitedByName: actor.name,
				invitedByEmail: actor.email
			});
		}

		return { success: `Created ${parsed.data.role} account for ${parsed.data.email}.` };
	},

	updateUserRole: async ({ locals, request, url }) => {
		const actor = requireRole(locals, ['super_admin'], url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const userId = fd.get('userId')?.toString();
		const role = fd.get('role')?.toString();
		const assignedSocietyId = fd.get('assignedSocietyId')?.toString() || null;

		if (!userId || !role) {
			return fail(400, { error: 'Missing user ID or role.' });
		}

		if (userId === actor.id && role !== 'super_admin') {
			return fail(400, { error: 'You cannot demote your own active super_admin account.' });
		}

		if (role === 'society_lead' && !assignedSocietyId) {
			return fail(400, { error: 'Society leads require an assigned society.' });
		}

		await db
			.update(user)
			.set({
				role: role as 'super_admin' | 'faculty' | 'webmaster' | 'chair' | 'society_lead',
				assignedSocietyId: role === 'society_lead' ? assignedSocietyId : null,
				updatedAt: new Date()
			})
			.where(eq(user.id, userId));

		return { success: 'Updated user role.' };
	}
};
