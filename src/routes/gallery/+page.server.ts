import { createIsrConfig } from '$lib/server/isr';
import { getApprovedGallery } from '$lib/server/public-data';
import type { PageServerLoad } from './$types';

export const config = createIsrConfig(3600);

export const load: PageServerLoad = async () => {
	const photos = await getApprovedGallery();
	return {
		photos
	};
};
