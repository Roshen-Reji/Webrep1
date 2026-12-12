import { createIsrConfig } from '$lib/server/isr';
import {
	getApprovedAchievements,
	getApprovedEvents,
	getImpactNumbers,
	getMainSbCoreTeam
} from '$lib/server/public-data';
import type { PageServerLoad } from './$types';

export const config = createIsrConfig(3600);

export const load: PageServerLoad = async ({ parent, url }) => {
	const { siteSettings, societies } = await parent();

	const [impact, allEvents, allAchievements, mainTeam] = await Promise.all([
		getImpactNumbers(siteSettings),
		getApprovedEvents(),
		getApprovedAchievements(),
		getMainSbCoreTeam(8)
	]);

	const nowMs = Date.now();
	const upcomingEvents = allEvents
		.filter((ev) => new Date(ev.startDate).getTime() >= nowMs)
		.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

	const showingPastHighlight = upcomingEvents.length === 0;
	const deckEvents = (showingPastHighlight ? allEvents : upcomingEvents).slice(0, 6);

	const spotlightEvent =
		upcomingEvents.find((ev) => ev.isFeatured) ??
		upcomingEvents[0] ??
		allEvents.find((ev) => ev.isFeatured) ??
		allEvents[0] ??
		null;

	const featuredAch = allAchievements.filter((item) => item.isFeatured);
	const featuredAchievements = (featuredAch.length > 0 ? featuredAch : allAchievements).slice(0, 3);

	return {
		origin: url.origin,
		impact,
		deckEvents,
		spotlightEvent,
		showingPastHighlight,
		hasUpcomingEvents: upcomingEvents.length > 0,
		mainTeam,
		featuredAchievements,
		societies
	};
};
