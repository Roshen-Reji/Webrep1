import { createIsrConfig } from '$lib/server/isr';
import { getApprovedAchievements } from '$lib/server/public-data';
import type { PageServerLoad } from './$types';

export const config = createIsrConfig(3600);

export const load: PageServerLoad = async () => {
	const achievements = await getApprovedAchievements();
	return {
		achievements
	};
};
