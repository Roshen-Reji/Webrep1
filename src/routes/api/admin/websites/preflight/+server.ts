import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireApiRole } from '$lib/server/auth';
import { checkRewriteCompatibility } from '$lib/server/websites';
import type { RequestHandler } from './$types';

const preflightBodySchema = z.object({
	targetUrl: z.string().trim().url('Enter a valid URL to probe.')
});

export const POST: RequestHandler = async ({ locals, request }) => {
	requireApiRole(locals, ['super_admin', 'webmaster', 'faculty']);

	let payload: unknown;
	try {
		payload = await request.json();
	} catch {
		return json(
			{ error: 'Invalid JSON request body.' },
			{ status: 400, headers: { 'Cache-Control': 'private, no-store' } }
		);
	}

	const parsed = preflightBodySchema.safeParse(payload);
	if (!parsed.success) {
		return json(
			{ error: parsed.error.issues[0]?.message ?? 'Invalid target URL.' },
			{ status: 400, headers: { 'Cache-Control': 'private, no-store' } }
		);
	}

	const result = await checkRewriteCompatibility(parsed.data.targetUrl);
	return json(result, {
		headers: { 'Cache-Control': 'private, no-store' }
	});
};
