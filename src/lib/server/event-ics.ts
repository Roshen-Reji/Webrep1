import { error } from '@sveltejs/kit';
import { getApprovedEventBySlug } from '$lib/server/public-data';
import { buildEventIcs } from '$lib/utils/ics';

/**
 * Generates an RFC 5545 `.ics` calendar attachment for an approved event slug.
 */
export async function serveEventIcsResponse(slug: string, origin: string): Promise<Response> {
	const { event } = await getApprovedEventBySlug(slug);
	if (!event) {
		throw error(404, 'Event not found.');
	}

	const ics = buildEventIcs({
		uid: `${event.id}@ieee.ce-kgr.org`,
		title: event.title,
		summary: event.summary,
		venue: event.venue,
		startDate: new Date(event.startDate),
		endDate: event.endDate ? new Date(event.endDate) : null,
		url: `${origin}/events/${event.slug}`
	});

	const safeFileSlug = event.slug.replace(/[^a-z0-9-_]/gi, '-');

	return new Response(ics, {
		status: 200,
		headers: {
			'Content-Type': 'text/calendar; charset=utf-8',
			'Content-Disposition': `attachment; filename="${safeFileSlug}.ics"`,
			'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
		}
	});
}
