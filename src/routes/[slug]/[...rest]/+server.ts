import { handleWebsiteRoute } from '$lib/server/website-router';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url, request, platform }) => {
	return handleWebsiteRoute({
		slug: params.slug,
		rest: params.rest,
		url,
		request,
		platform
	});
};

export const HEAD: RequestHandler = async ({ params, url, request, platform }) => {
	return handleWebsiteRoute({
		slug: params.slug,
		rest: params.rest,
		url,
		request,
		platform
	});
};
