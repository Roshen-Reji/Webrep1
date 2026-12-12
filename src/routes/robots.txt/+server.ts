import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const lines = [
		'User-agent: *',
		'Allow: /',
		'Disallow: /admin',
		'Disallow: /admin/',
		'Disallow: /login',
		'Disallow: /logout',
		'Disallow: /api/',
		'',
		`Sitemap: ${url.origin}/sitemap.xml`
	];

	return new Response(lines.join('\n'), {
		headers: {
			'Content-Type': 'text/plain; charset=utf-8',
			'Cache-Control': 'public, s-maxage=86400'
		}
	});
};
