import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireApiRole } from '$lib/server/auth';
import { createImageKitUploadAuth, isImageKitConfigured } from '$lib/server/imagekit';
import type { RequestHandler } from './$types';

const uploadAuthBodySchema = z
	.object({
		folder: z.string().max(80).optional()
	})
	.optional();

export const POST: RequestHandler = async ({ locals, request }) => {
	requireApiRole(locals, ['super_admin', 'webmaster', 'chair', 'society_lead']);

	if (!isImageKitConfigured()) {
		return json(
			{
				error:
					'ImageKit is not configured yet. Set PUBLIC_IMAGEKIT_URL_ENDPOINT, PUBLIC_IMAGEKIT_PUBLIC_KEY, and IMAGEKIT_PRIVATE_KEY in .env.'
			},
			{
				status: 503,
				headers: { 'Cache-Control': 'private, no-store' }
			}
		);
	}

	let folder: string | undefined;
	try {
		const raw = await request.text();
		if (raw.trim()) {
			const parsed = uploadAuthBodySchema.safeParse(JSON.parse(raw));
			if (!parsed.success) {
				return json(
					{ error: 'Invalid upload-auth payload.' },
					{ status: 400, headers: { 'Cache-Control': 'private, no-store' } }
				);
			}
			folder = parsed.data?.folder;
		}
	} catch {
		return json(
			{ error: 'Invalid JSON request body.' },
			{ status: 400, headers: { 'Cache-Control': 'private, no-store' } }
		);
	}

	const authPayload = createImageKitUploadAuth(folder);
	return json(authPayload, {
		headers: { 'Cache-Control': 'private, no-store' }
	});
};
