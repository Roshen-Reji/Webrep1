import { createIsrConfig } from '$lib/server/isr';
import { getApprovedEvents, type PublicEvent } from '$lib/server/public-data';
import type { PageServerLoad } from './$types';

export const config = createIsrConfig(3600);

export const load: PageServerLoad = async ({ parent }) => {
	const { societies } = await parent();
	const allEvents = await getApprovedEvents();

	const nowMs = Date.now();
	const upcomingEvents: PublicEvent[] = [];
	const pastEvents: PublicEvent[] = [];

	for (const ev of allEvents) {
		const ts = new Date(ev.startDate).getTime();
		if (Number.isFinite(ts) && ts >= nowMs) {
			upcomingEvents.push(ev);
		} else {
			pastEvents.push(ev);
		}
	}

	// Upcoming sorted soonest-first; past sorted most-recent-first
	upcomingEvents.sort(
		(a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
	);
	pastEvents.sort(
		(a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
	);

	const showcaseMode: 'upcoming' | 'recent' =
		upcomingEvents.length > 0 ? 'upcoming' : 'recent';

	const showcaseEvents =
		upcomingEvents.length > 0
			? upcomingEvents.slice(0, 10)
			: pastEvents
					.filter((e) => e.isFeatured)
					.concat(pastEvents.filter((e) => !e.isFeatured))
					.slice(0, 8);

	return {
		events: [...upcomingEvents, ...pastEvents],
		upcomingEvents,
		pastEvents,
		showcaseEvents,
		showcaseMode,
		societies
	};
};
