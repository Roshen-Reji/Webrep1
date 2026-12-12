import { error } from '@sveltejs/kit';
import { and, eq, sql } from 'drizzle-orm';
import { db, hasDatabaseUrl } from '$lib/server/db';
import { websites } from '$lib/server/db/schema';
import {
	isReservedSlug,
	sanitizeProxyResponseHeaders,
	validateExternalHttpUrl
} from '$lib/server/websites';

const MAX_PROXY_BYTES = 4 * 1024 * 1024; // 4 MB Vercel serverless safety guard

function buildRedirectResponse(targetUrl: string): Response {
	return new Response(null, {
		status: 307,
		headers: {
			Location: targetUrl,
			'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600'
		}
	});
}

function buildDestinationUrl(rawTargetUrl: string, rest: string, incomingUrl: URL): URL {
	const dest = validateExternalHttpUrl(rawTargetUrl);

	if (rest) {
		const basePath = dest.pathname.endsWith('/') ? dest.pathname : `${dest.pathname}/`;
		dest.pathname = `${basePath}${rest.replace(/^\/+/, '')}`;
	}

	incomingUrl.searchParams.forEach((value, key) => {
		dest.searchParams.set(key, value);
	});

	return dest;
}

export interface WebsiteRouteInput {
	slug: string;
	rest?: string;
	url: URL;
	request: Request;
	platform?: App.Platform;
}

/**
 * Executes the approved 3-mode Websites routing engine (`redirect`, `rewrite`, `subdomain`)
 * with reserved-slug enforcement, SSRF validation, anti-bot fail-safe, and non-blocking clicks.
 */
export async function handleWebsiteRoute({
	slug,
	rest = '',
	url,
	request,
	platform
}: WebsiteRouteInput): Promise<Response> {
	const normalizedSlug = slug.trim().toLowerCase();
	if (!normalizedSlug || isReservedSlug(normalizedSlug)) {
		throw error(404, 'Not found.');
	}

	if (!hasDatabaseUrl()) {
		throw error(404, 'Not found.');
	}

	const [site] = await db
		.select({
			id: websites.id,
			slug: websites.slug,
			targetUrl: websites.targetUrl,
			mode: websites.mode,
			isProtectedOrigin: websites.isProtectedOrigin
		})
		.from(websites)
		.where(and(eq(websites.slug, normalizedSlug), eq(websites.approvalStatus, 'approved')))
		.limit(1);

	if (!site) {
		throw error(404, 'Not found.');
	}

	let destination: URL;
	try {
		destination = buildDestinationUrl(site.targetUrl, rest, url);
	} catch {
		throw error(502, 'Invalid external destination.');
	}

	if (!rest) {
		const clickPromise = db
			.update(websites)
			.set({ clicks: sql`${websites.clicks} + 1` })
			.where(eq(websites.id, site.id))
			.catch(() => undefined);

		const waitUntil = (
			platform as { context?: { waitUntil?: (p: Promise<unknown>) => void } } | undefined
		)?.context?.waitUntil;
		if (typeof waitUntil === 'function') {
			waitUntil(clickPromise);
		}
	}

	const destString = destination.toString();

	if (site.mode === 'redirect' || site.mode === 'subdomain') {
		return buildRedirectResponse(destString);
	}

	// `rewrite` mode (opt-in proxy): fail-safe fallback to 307 redirect when origin is flagged or hostile
	if (site.isProtectedOrigin) {
		return buildRedirectResponse(destString);
	}

	const method = request.method.toUpperCase();
	if (method !== 'GET' && method !== 'HEAD') {
		return buildRedirectResponse(destString);
	}

	try {
		const upstreamHeaders = new Headers();
		const accept = request.headers.get('accept');
		if (accept) upstreamHeaders.set('accept', accept);
		upstreamHeaders.set('user-agent', 'IEEE-CEK-Websites-Proxy/1.0');

		const upstreamRes = await fetch(destString, {
			method,
			headers: upstreamHeaders,
			redirect: 'follow',
			signal: AbortSignal.timeout(6000)
		});

		const xFrame = (upstreamRes.headers.get('x-frame-options') ?? '').toUpperCase();
		const hasHostileSecurityGate =
			upstreamRes.status === 403 ||
			upstreamRes.status >= 500 ||
			Boolean(upstreamRes.headers.get('cf-mitigated')) ||
			xFrame === 'DENY' ||
			xFrame === 'SAMEORIGIN';

		if (hasHostileSecurityGate) {
			return buildRedirectResponse(destString);
		}

		const announcedLength = Number(upstreamRes.headers.get('content-length') ?? '0');
		if (Number.isFinite(announcedLength) && announcedLength > MAX_PROXY_BYTES) {
			return buildRedirectResponse(destString);
		}

		const cleanHeaders = sanitizeProxyResponseHeaders(upstreamRes.headers);
		cleanHeaders.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
		cleanHeaders.set('X-Robots-Tag', 'noindex');

		if (method === 'HEAD') {
			return new Response(null, {
				status: upstreamRes.status,
				headers: cleanHeaders
			});
		}

		const bodyBuffer = await upstreamRes.arrayBuffer();
		if (bodyBuffer.byteLength > MAX_PROXY_BYTES) {
			return buildRedirectResponse(destString);
		}

		return new Response(bodyBuffer, {
			status: upstreamRes.status,
			headers: cleanHeaders
		});
	} catch {
		return buildRedirectResponse(destString);
	}
}
