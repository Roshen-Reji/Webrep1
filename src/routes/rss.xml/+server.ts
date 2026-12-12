import { getApprovedAchievements, getApprovedEvents } from '$lib/server/public-data';
import type { RequestHandler } from './$types';

function escapeXml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

export const GET: RequestHandler = async ({ url }) => {
	const origin = url.origin;
	const [events, achievements] = await Promise.all([
		getApprovedEvents(),
		getApprovedAchievements()
	]);

	const items: Array<{
		title: string;
		link: string;
		guid: string;
		description: string;
		pubDate: string;
		category: string;
	}> = [];

	for (const ev of events.slice(0, 20)) {
		items.push({
			title: `[${ev.societyCode}] ${ev.title}`,
			link: `${origin}/events/${encodeURIComponent(ev.slug)}`,
			guid: `${origin}/events/${encodeURIComponent(ev.slug)}`,
			description: ev.summary,
			pubDate: new Date(ev.startDate).toUTCString(),
			category: 'Event'
		});
	}

	for (const ach of achievements.slice(0, 15)) {
		items.push({
			title: `${ach.year} — ${ach.title}`,
			link: `${origin}/achievements#${encodeURIComponent(ach.slug)}`,
			guid: `achievement:${ach.id}`,
			description: ach.summary,
			pubDate: new Date(Date.UTC(ach.year, 0, 1)).toUTCString(),
			category: 'Achievement'
		});
	}

	const rss = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
		'  <channel>',
		'    <title>IEEE SB CE KGR — Events &amp; Highlights</title>',
		`    <link>${escapeXml(origin)}</link>`,
		'    <description>Official programming schedule and honours of IEEE Student Branch, College of Engineering Kidangoor (Est. 2015).</description>',
		'    <language>en-in</language>',
		`    <atom:link href="${escapeXml(origin)}/rss.xml" rel="self" type="application/rss+xml" />`,
		...items.map((item) =>
			[
				'    <item>',
				`      <title>${escapeXml(item.title)}</title>`,
				`      <link>${escapeXml(item.link)}</link>`,
				`      <guid isPermaLink="false">${escapeXml(item.guid)}</guid>`,
				`      <category>${escapeXml(item.category)}</category>`,
				`      <pubDate>${escapeXml(item.pubDate)}</pubDate>`,
				`      <description>${escapeXml(item.description)}</description>`,
				'    </item>'
			].join('\n')
		),
		'  </channel>',
		'</rss>'
	].join('\n');

	return new Response(rss, {
		headers: {
			'Content-Type': 'application/rss+xml; charset=utf-8',
			'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
		}
	});
};
