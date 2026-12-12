import { createIsrConfig } from '$lib/server/isr';
import { getApprovedAchievements, getApprovedFaculty } from '$lib/server/public-data';
import type { PageServerLoad } from './$types';

export const config = createIsrConfig(3600);

export const load: PageServerLoad = async ({ parent }) => {
	const { siteSettings, societies } = await parent();
	const [faculty, achievements] = await Promise.all([
		getApprovedFaculty(),
		getApprovedAchievements()
	]);

	const milestones = achievements.filter((item) => item.showInMemoryLane);

	return {
		foundingYear: siteSettings.foundingYear,
		faculty,
		milestones,
		societies
	};
};
