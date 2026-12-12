import { createIsrConfig } from '$lib/server/isr';
import type { PageServerLoad } from './$types';

export const config = createIsrConfig(3600);

export const load: PageServerLoad = async ({ parent }) => {
	const { siteSettings, societies } = await parent();
	return {
		siteSettings,
		societies
	};
};
