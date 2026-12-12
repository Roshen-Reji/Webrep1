import { error } from '@sveltejs/kit';
import type { AuthUser, UserRole } from '$lib/server/auth';
export { buildPendingPatch } from '$lib/utils/diff';

export const CONTENT_EDITOR_ROLES: readonly UserRole[] = [
	'super_admin',
	'webmaster',
	'chair',
	'society_lead'
];

export const ADMIN_TAB_VIEW_ROLES: readonly UserRole[] = [
	'super_admin',
	'faculty',
	'webmaster',
	'chair',
	'society_lead'
];

export const WEBSITES_EDITOR_ROLES: readonly UserRole[] = ['super_admin', 'webmaster'];
export const FACULTY_EDITOR_ROLES: readonly UserRole[] = ['super_admin', 'webmaster'];

export function isReadOnlyViewer(user: Pick<AuthUser, 'role'>): boolean {
	return user.role === 'faculty';
}

export function resolveScopedSocietyId(
	user: Pick<AuthUser, 'role' | 'assignedSocietyId'>,
	requestedSocietyId: string | null
): string | null {
	if (user.role === 'society_lead') {
		if (!user.assignedSocietyId) {
			throw error(
				403,
				'Your society_lead account does not have an assignedSocietyId. Contact super_admin.'
			);
		}
		if (requestedSocietyId && requestedSocietyId !== user.assignedSocietyId) {
			throw error(403, 'Society leads can only manage content for their assigned society.');
		}
		return user.assignedSocietyId;
	}
	return requestedSocietyId;
}

export function assertSocietyOwnership(
	user: Pick<AuthUser, 'role' | 'assignedSocietyId'>,
	recordSocietyId: string | null
): void {
	if (user.role !== 'society_lead') return;
	if (!user.assignedSocietyId || recordSocietyId !== user.assignedSocietyId) {
		throw error(403, 'You can only edit records belonging to your assigned society.');
	}
}

export function parseEventDate(value: string): Date {
	const parsed = new Date(value);
	if (Number.isNaN(parsed.getTime())) {
		throw new Error('Invalid date/time value.');
	}
	return parsed;
}
