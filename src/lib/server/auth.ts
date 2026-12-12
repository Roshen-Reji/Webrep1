import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { building } from '$app/environment';
import { getRequestEvent } from '$app/server';
import { error, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import * as schema from '$lib/server/db/schema';

export const USER_ROLES = ['super_admin', 'faculty', 'webmaster', 'chair', 'society_lead'] as const;
export type UserRole = (typeof USER_ROLES)[number];

const ROLE_VALUES: UserRole[] = [...USER_ROLES];

const buildTimeSecret = building
	? 'build-time-only-placeholder-secret-ieee-sb-ce-kgr-2015'
	: undefined;

const resolvedSecret = process.env.BETTER_AUTH_SECRET?.trim() || buildTimeSecret;

const resolvedBaseUrl =
	process.env.BETTER_AUTH_URL?.trim() ||
	(building
		? 'http://localhost:5173'
		: {
				allowedHosts: ['ieee.ce-kgr.org', 'www.ieeecek.com', '*.vercel.app', 'localhost:*', '127.0.0.1:*'],
				fallback: 'http://localhost:5173'
			});

export const auth = betterAuth({
	appName: 'IEEE SB CE KGR',
	secret: resolvedSecret,
	baseURL: resolvedBaseUrl,
	database: drizzleAdapter(db, {
		provider: 'pg',
		schema
	}),
	emailAndPassword: {
		enabled: true,
		disableSignUp: true,
		minPasswordLength: 8
	},
	user: {
		additionalFields: {
			role: {
				type: ROLE_VALUES,
				required: true,
				defaultValue: 'society_lead',
				input: false
			},
			assignedSocietyId: {
				type: 'string',
				required: false,
				input: false
			}
		}
	},
	plugins: [sveltekitCookies(getRequestEvent)]
});

export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = AuthSession['user'];
export type AuthSessionData = AuthSession['session'];

export function requireAuth(locals: App.Locals, nextPath = '/admin'): AuthUser {
	if (!locals.user || !locals.session) {
		throw redirect(303, `/login?next=${encodeURIComponent(nextPath)}`);
	}
	return locals.user;
}

export function requireRole(
	locals: App.Locals,
	allowedRoles: readonly UserRole[],
	nextPath = '/admin'
): AuthUser {
	const currentUser = requireAuth(locals, nextPath);
	if (!allowedRoles.includes(currentUser.role as UserRole)) {
		throw error(403, 'Forbidden: your role does not have permission for this action.');
	}
	return currentUser;
}

export function requireApiRole(
	locals: App.Locals,
	allowedRoles: readonly UserRole[]
): AuthUser {
	if (!locals.user || !locals.session) {
		throw error(401, 'Unauthorized');
	}
	if (!allowedRoles.includes(locals.user.role as UserRole)) {
		throw error(403, 'Forbidden');
	}
	return locals.user;
}

export function canManageFaculty(user: Pick<AuthUser, 'role'>): boolean {
	return user.role === 'super_admin' || user.role === 'webmaster';
}

export function canApproveContent(user: Pick<AuthUser, 'role'>): boolean {
	return user.role === 'faculty' || user.role === 'super_admin';
}

export function canEditSiteSettings(user: Pick<AuthUser, 'role'>): boolean {
	return user.role === 'super_admin';
}

export function assertNotSelfApproval(
	submittedById: string | null | undefined,
	reviewedById: string
): void {
	if (submittedById && submittedById === reviewedById) {
		throw error(403, 'Self-approval is prohibited: submittedById cannot match reviewedById.');
	}
}
