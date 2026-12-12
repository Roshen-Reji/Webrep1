import { redirect } from '@sveltejs/kit';
import { auth } from '$lib/server/auth';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	try {
		await auth.api.signOut({
			headers: request.headers
		});
	} catch (err) {
		console.error('Sign out error:', err);
	}

	throw redirect(303, '/login');
};
