import { serveEventIcsResponse } from '$lib/server/event-ics';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url }) => {
	return serveEventIcsResponse(params.slug, url.origin);
};
