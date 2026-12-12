import { error } from '@sveltejs/kit';
import { createIsrConfig } from '$lib/server/isr';
import { getApprovedExecom } from '$lib/server/public-data';
import type { PageServerLoad } from './$types';

export const config = createIsrConfig(3600);

export const load: PageServerLoad = async ({ params }) => {
	const result = await getApprovedExecom(params.year);

	if (!result.activeYear || result.activeYear.label !== params.year) {
		throw error(404, 'Executive Committee term not found.');
	}

	return result;
};
