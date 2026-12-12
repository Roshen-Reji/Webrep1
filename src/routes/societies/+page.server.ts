import { createIsrConfig } from '$lib/server/isr';
import { getApprovedEvents, getSocietiesShowcaseData } from '$lib/server/public-data';
import type { PageServerLoad } from './$types';

export const config = createIsrConfig(3600);

export const load: PageServerLoad = async ({ parent }) => {
	const { societies } = await parent();
	const events = await getApprovedEvents();
	const showcase = await getSocietiesShowcaseData(societies, events);

	return {
		termLabel: showcase.termLabel,
		societies: showcase.societies
	};
};
