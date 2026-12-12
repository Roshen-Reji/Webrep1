import { and, eq } from 'drizzle-orm';
import { db, hasDatabaseUrl } from '$lib/server/db';
import { websites } from '$lib/server/db/schema';
import { getApprovedEvents, getApprovedExecom } from '$lib/server/public-data';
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

	const staticPaths = ['/', '/events', '/societies', '/execom', '/about', '/achievements', '/gallery', '/join'];

	const [approvedEvents, execomData, approvedRewriteSites] = await Promise.all([
		getApprovedEvents(),
		getApprovedExecom(),
		hasDatabaseUrl()
			? db
					.select({ slug: websites.slug, updatedAt: websites.updatedAt })
					.from(websites)
					.where(and(eq(websites.approvalStatus, 'approved'), eq(websites.mode, 'rewrite')))
					.catch(() => [])
			: Promise.resolve([])
	]);

	const entries: Array<{ loc: string; lastmod?: string; changefreq: string; priority: string }> =
		staticPaths.map((path) => ({
			loc: `${origin}${path}`,
			changefreq: path === '/' || path === '/events' ? 'daily' : 'weekly',
			priority: path === '/' ? '1.0' : '0.8'
		}));

	for (const ev of approvedEvents) {
		entries.push({
			loc: `${origin}/events/${encodeURIComponent(ev.slug)}`,
			lastmod: new Date(ev.startDate).toISOString(),
			changefreq: 'weekly',
			priority: '0.7'
		});
	}

	for (const yr of execomData.years) {
		entries.push({
			loc: `${origin}/execom/${encodeURIComponent(yr.label)}`,
			changefreq: 'monthly',
			priority: '0.6'
		});
	}

	for (const site of approvedRewriteSites) {
		entries.push({
			loc: `${origin}/${encodeURIComponent(site.slug)}`,
			lastmod: site.updatedAt.toISOString(),
			changefreq: 'weekly',
			priority: '0.6'
		});
	}

	const xmlBody = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...entries.map((entry) => {
			const parts = [
				`  <url>`,
				`    <loc>${escapeXml(entry.loc)}</loc>`,
				entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '',
				`    <changefreq>${entry.changefreq}</changefreq>`,
				`    <priority>${entry.priority}</priority>`,
				`  </url>`
			].filter(Boolean);
			return parts.join('\n');
		}),
		'</urlset>'
	].join('\n');

	return new Response(xmlBody, {
		headers: {
			'Content-Type': 'application/xml; charset=utf-8',
			'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
		}
	});
};
