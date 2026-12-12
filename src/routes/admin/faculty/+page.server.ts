import { fail } from '@sveltejs/kit';
import { hashPassword } from 'better-auth/crypto';
import { asc, desc, eq } from 'drizzle-orm';
import { requireRole } from '$lib/server/auth';
import { FACULTY_EDITOR_ROLES, isReadOnlyViewer } from '$lib/server/admin-content';
import { db, hasDatabaseUrl } from '$lib/server/db';
import { account, faculty, user } from '$lib/server/db/schema';
import { notifySuperAdminFacultyInvite } from '$lib/server/email';
import { revalidateTargets } from '$lib/server/revalidate';
import { facultyInputSchema, facultyInviteInputSchema } from '$lib/validation/admin';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, ['super_admin', 'webmaster', 'faculty'], url.pathname);
	if (!hasDatabaseUrl()) {
		return {
			facultyList: [],
			facultyAccounts: [],
			readOnly: isReadOnlyViewer(actor)
		};
	}

	const [facultyList, facultyAccounts] = await Promise.all([
		db.select().from(faculty).orderBy(asc(faculty.sortOrder), desc(faculty.updatedAt)),
		db
			.select({
				id: user.id,
				name: user.name,
				email: user.email,
				createdAt: user.createdAt
			})
			.from(user)
			.where(eq(user.role, 'faculty'))
			.orderBy(desc(user.createdAt))
	]);

	return {
		facultyList,
		facultyAccounts,
		readOnly: isReadOnlyViewer(actor)
	};
};

export const actions: Actions = {
	save: async ({ locals, request, url }) => {
		const actor = requireRole(locals, FACULTY_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const id = fd.get('id')?.toString().trim() || null;

		const parsed = facultyInputSchema.safeParse({
			name: fd.get('name'),
			role: fd.get('role'),
			department: fd.get('department'),
			email: fd.get('email') ?? '',
			message: fd.get('message') ?? '',
			imageUrl: fd.get('imageUrl') ?? '',
			blurhash: fd.get('blurhash') ?? '',
			sortOrder: fd.get('sortOrder') ?? 0,
			isActive: fd.get('isActive') === 'on'
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid faculty profile fields.' });
		}

		if (id) {
			await db
				.update(faculty)
				.set({
					...parsed.data,
					updatedAt: new Date()
				})
				.where(eq(faculty.id, id));

			await revalidateTargets([{ entityType: 'faculty' }], url.origin);
			return { success: 'Faculty advisor profile updated immediately (exempt from approval queue).' };
		}

		await db.insert(faculty).values({
			id: `fac_${crypto.randomUUID().slice(0, 12)}`,
			...parsed.data,
			createdById: actor.id
		});

		await revalidateTargets([{ entityType: 'faculty' }], url.origin);
		return { success: 'Faculty advisor profile published immediately (exempt from approval queue).' };
	},

	delete: async ({ locals, request, url }) => {
		requireRole(locals, FACULTY_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const id = fd.get('id')?.toString();
		if (!id) return fail(400, { error: 'Missing faculty ID.' });

		await db.delete(faculty).where(eq(faculty.id, id));
		await revalidateTargets([{ entityType: 'faculty' }], url.origin);
		return { success: 'Faculty profile removed.' };
	},

	inviteFaculty: async ({ locals, request, url }) => {
		const actor = requireRole(locals, FACULTY_EDITOR_ROLES, url.pathname);
		if (!hasDatabaseUrl()) return fail(503, { error: 'Database is not configured.' });

		const fd = await request.formData();
		const parsed = facultyInviteInputSchema.safeParse({
			name: fd.get('name'),
			email: fd.get('email'),
			password: fd.get('password')
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid faculty invite details.' });
		}

		const existing = await db
			.select({ id: user.id })
			.from(user)
			.where(eq(user.email, parsed.data.email))
			.limit(1);

		if (existing.length > 0) {
			return fail(400, { error: `An account already exists for ${parsed.data.email}.` });
		}

		const userId = crypto.randomUUID();
		const passwordHash = await hashPassword(parsed.data.password);

		await db.transaction(async (tx) => {
			await tx.insert(user).values({
				id: userId,
				name: parsed.data.name,
				email: parsed.data.email,
				emailVerified: true,
				role: 'faculty'
			});

			await tx.insert(account).values({
				id: crypto.randomUUID(),
				accountId: userId,
				providerId: 'credential',
				userId,
				password: passwordHash
			});
		});

		const superAdmins = await db
			.select({ email: user.email })
			.from(user)
			.where(eq(user.role, 'super_admin'));

		await notifySuperAdminFacultyInvite({
			superAdminEmails: superAdmins.map((a) => a.email),
			invitedFacultyName: parsed.data.name,
			invitedFacultyEmail: parsed.data.email,
			invitedByName: actor.name,
			invitedByEmail: actor.email
		});

		return {
			success: `Created faculty approver account for ${parsed.data.email} and notified Super-Admin.`
		};
	}
};
