import { json } from '@sveltejs/kit';
import { requireApiRole, USER_ROLES } from '$lib/server/auth';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const currentUser = requireApiRole(locals, USER_ROLES);
	return json(
		{
			ok: true,
			role: currentUser.role
		},
		{
			headers: {
				'Cache-Control': 'private, no-store'
			}
		}
	);
};
