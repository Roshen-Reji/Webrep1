import { error } from '@sveltejs/kit';
import { createIsrConfig } from '$lib/server/isr';
import { getApprovedEventBySlug } from '$lib/server/public-data';
import type { PageServerLoad } from './$types';

export const config = createIsrConfig(3600);

export const load: PageServerLoad = async ({ params, parent, url }) => {
	const [{ siteSettings }, { event, photos }] = await Promise.all([
		parent(),
		getApprovedEventBySlug(params.slug)
	]);

	if (!event) {
		throw error(404, 'Event not found.');
	}

	return {
		event,
		photos,
		siteSettings,
		origin: url.origin
	};
};
