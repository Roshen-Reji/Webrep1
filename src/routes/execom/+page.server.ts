import { createIsrConfig } from '$lib/server/isr';
import { getApprovedExecom } from '$lib/server/public-data';
import type { PageServerLoad } from './$types';

export const config = createIsrConfig(3600);

export const load: PageServerLoad = async () => {
	return getApprovedExecom();
};
