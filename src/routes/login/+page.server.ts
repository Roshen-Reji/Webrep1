import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { z } from 'zod';
import { auth } from '$lib/server/auth';
import { hasDatabaseUrl } from '$lib/server/db';
import type { Actions, PageServerLoad } from './$types';

const loginSchema = z.object({
	email: z.string().trim().email('Enter a valid IEEE or institutional email address.'),
	password: z.string().min(8, 'Password must be at least 8 characters.'),
	next: z.string().optional()
});

function sanitizeNextPath(rawNext: string | null | undefined): string {
	if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
		return '/admin';
	}
	return rawNext;
}

export const load: PageServerLoad = async ({ locals, url, setHeaders }) => {
	setHeaders({ 'Cache-Control': 'private, no-store' });

	const next = sanitizeNextPath(url.searchParams.get('next'));
	if (locals.user && locals.session) {
		throw redirect(303, next);
	}

	return {
		next,
		databaseConfigured: hasDatabaseUrl()
	};
};

export const actions: Actions = {
	default: async ({ request }) => {
		const formData = await request.formData();
		const parsed = loginSchema.safeParse({
			email: formData.get('email'),
			password: formData.get('password'),
			next: formData.get('next')?.toString()
		});

		const emailValue = typeof formData.get('email') === 'string' ? formData.get('email') : '';

		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Please check your credentials.',
				email: emailValue
			});
		}

		if (!hasDatabaseUrl()) {
			return fail(503, {
				error: 'Database connection is not configured yet. Configure DATABASE_URL in .env first.',
				email: parsed.data.email
			});
		}

		const nextPath = sanitizeNextPath(parsed.data.next);

		try {
			await auth.api.signInEmail({
				body: {
					email: parsed.data.email.toLowerCase(),
					password: parsed.data.password
				},
				headers: request.headers
			});
		} catch (err) {
			if (err instanceof APIError) {
				return fail(401, {
					error: 'Invalid email or password.',
					email: parsed.data.email
				});
			}
			console.error('Login error:', err);
			return fail(500, {
				error: 'Unable to sign in right now. Please try again.',
				email: parsed.data.email
			});
		}

		throw redirect(303, nextPath);
	}
};
