import { RESERVED_SLUGS } from '../validation/admin';

export interface PreflightResult {
	compatible: boolean;
	recommendedMode: 'rewrite' | 'redirect';
	isProtectedOrigin: boolean;
	statusCode: number | null;
	reasons: string[];
}

export function isReservedSlug(slug: string): boolean {
	return RESERVED_SLUGS.has(slug.trim().toLowerCase());
}

const PRIVATE_IP_PATTERNS = [
	/^127\./,
	/^10\./,
	/^192\.168\./,
	/^169\.254\./,
	/^0\./,
	/^172\.(1[6-9]|2\d|3[01])\./,
	/^::1$/i,
	/^fc00:/i,
	/^fd[0-9a-f]{2}:/i,
	/^fe80:/i
];

export function validateExternalHttpUrl(rawUrl: string): URL {
	let parsed: URL;
	try {
		parsed = new URL(rawUrl);
	} catch {
		throw new Error('Invalid URL syntax.');
	}

	if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
		throw new Error('Only http:// and https:// URLs are allowed.');
	}

	const host = parsed.hostname.toLowerCase();
	if (
		host === 'localhost' ||
		host.endsWith('.local') ||
		host.endsWith('.internal') ||
		PRIVATE_IP_PATTERNS.some((pattern) => pattern.test(host))
	) {
		throw new Error('Internal, loopback, and private network URLs are blocked.');
	}

	return parsed;
}

export async function checkRewriteCompatibility(rawTargetUrl: string): Promise<PreflightResult> {
	let parsedUrl: URL;
	try {
		parsedUrl = validateExternalHttpUrl(rawTargetUrl);
	} catch (err) {
		return {
			compatible: false,
			recommendedMode: 'redirect',
			isProtectedOrigin: true,
			statusCode: null,
			reasons: [err instanceof Error ? err.message : 'Invalid target URL.']
		};
	}

	const reasons: string[] = [];
	let isProtectedOrigin = false;
	let statusCode: number | null = null;

	try {
		const res = await fetch(parsedUrl.toString(), {
			method: 'GET',
			redirect: 'follow',
			signal: AbortSignal.timeout(5000),
			headers: {
				'User-Agent': 'IEEE-CEK-Websites-Preflight/1.0',
				Accept: 'text/html,application/xhtml+xml'
			}
		});

		statusCode = res.status;

		if (res.status >= 400) {
			isProtectedOrigin = true;
			reasons.push(`Origin responded with HTTP ${res.status}.`);
		}

		const cfMitigated = res.headers.get('cf-mitigated');
		const serverHeader = res.headers.get('server')?.toLowerCase() ?? '';
		if (cfMitigated || (serverHeader.includes('cloudflare') && (res.status === 403 || res.status === 503))) {
			isProtectedOrigin = true;
			reasons.push('Cloudflare challenge or bot protection detected.');
		}

		const xFrame = res.headers.get('x-frame-options')?.toUpperCase() ?? '';
		if (xFrame === 'DENY' || xFrame === 'SAMEORIGIN') {
			reasons.push(`Strict X-Frame-Options (${xFrame}) indicates restricted embedding/proxying.`);
		}

		const csp = res.headers.get('content-security-policy')?.toLowerCase() ?? '';
		if (csp.includes('frame-ancestors') || csp.includes("default-src 'self'")) {
			reasons.push('Content-Security-Policy may block proxied assets or scripts.');
		}

		const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
		if (contentType.includes('text/html')) {
			const htmlSample = (await res.text()).slice(0, 32768);
			if (/(?:src|href)=["']\/(?!\/)/i.test(htmlSample)) {
				reasons.push(
					'Root-relative asset paths (e.g. src="/...") detected; rewrite requires matching base path on target.'
				);
			}
		} else if (res.ok && contentType) {
			reasons.push(`Target returned non-HTML content (${contentType}); redirect is safer.`);
		}
	} catch (err) {
		isProtectedOrigin = true;
		reasons.push(err instanceof Error ? `Network check failed: ${err.message}` : 'Target unreachable.');
	}

	const compatible = !isProtectedOrigin && reasons.length === 0;
	return {
		compatible,
		recommendedMode: compatible ? 'rewrite' : 'redirect',
		isProtectedOrigin,
		statusCode,
		reasons: compatible
			? ['Origin returned HTTP 200 without anti-bot blocks or root-relative asset conflicts.']
			: reasons
	};
}

export const HOP_BY_HOP_HEADERS = new Set([
	'connection',
	'keep-alive',
	'proxy-authenticate',
	'proxy-authorization',
	'te',
	'trailer',
	'transfer-encoding',
	'upgrade',
	'content-encoding',
	'content-length'
]);

export function sanitizeProxyResponseHeaders(upstreamHeaders: Headers): Headers {
	const clean = new Headers();
	upstreamHeaders.forEach((value, key) => {
		const lower = key.toLowerCase();
		if (!HOP_BY_HOP_HEADERS.has(lower) && lower !== 'set-cookie') {
			clean.set(key, value);
		}
	});
	return clean;
}
