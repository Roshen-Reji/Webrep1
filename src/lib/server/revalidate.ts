import { env as privateEnv } from '$env/dynamic/private';

export type RevalidateTarget =
	| { entityType: 'event'; slug?: string | null }
	| { entityType: 'member'; termYearLabel?: string | null }
	| { entityType: 'achievement' }
	| { entityType: 'gallery' }
	| { entityType: 'website'; slug?: string | null }
	| { entityType: 'faculty' }
	| { entityType: 'settings' };

function getBypassToken(): string {
	return (privateEnv.ISR_BYPASS_TOKEN ?? process.env.ISR_BYPASS_TOKEN ?? '').trim();
}

function getBaseOrigin(explicitOrigin?: string): string {
	const candidate =
		explicitOrigin ||
		(privateEnv.BETTER_AUTH_URL ?? process.env.BETTER_AUTH_URL ?? '') ||
		(process.env.VERCEL_PROJECT_PRODUCTION_URL
			? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
			: '') ||
		(process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');

	return candidate.trim().replace(/\/+$/, '');
}

export function collectPathsForTargets(targets: RevalidateTarget[]): string[] {
	const paths = new Set<string>();

	for (const target of targets) {
		switch (target.entityType) {
			case 'event':
				paths.add('/');
				paths.add('/events');
				paths.add('/societies');
				paths.add('/sitemap.xml');
				paths.add('/rss.xml');
				if (target.slug) {
					paths.add(`/events/${target.slug}`);
					paths.add(`/events/${target.slug}/calendar.ics`);
				}
				break;
			case 'member':
				paths.add('/');
				paths.add('/execom');
				paths.add('/societies');
				if (target.termYearLabel) {
					paths.add(`/execom/${target.termYearLabel}`);
				}
				break;
			case 'achievement':
				paths.add('/');
				paths.add('/achievements');
				paths.add('/about');
				paths.add('/sitemap.xml');
				paths.add('/rss.xml');
				break;
			case 'gallery':
				paths.add('/');
				paths.add('/gallery');
				break;
			case 'website':
				if (target.slug) {
					paths.add(`/${target.slug}`);
				}
				break;
			case 'faculty':
				paths.add('/execom');
				paths.add('/about');
				break;
			case 'settings':
				paths.add('/');
				paths.add('/about');
				paths.add('/events');
				paths.add('/societies');
				paths.add('/execom');
				paths.add('/achievements');
				paths.add('/gallery');
				paths.add('/join');
				break;
		}
	}

	return [...paths];
}

export async function revalidatePaths(paths: string[], explicitOrigin?: string): Promise<string[]> {
	const uniquePaths = [...new Set(paths.map((p) => (p.startsWith('/') ? p : `/${p}`)))];
	const token = getBypassToken();
	const origin = getBaseOrigin(explicitOrigin);

	if (!token || !origin || uniquePaths.length === 0) {
		return [];
	}

	// Avoid hitting localhost during disconnected dev unless explicitly running a local server
	const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
	if (isLocal && process.env.NODE_ENV !== 'production') {
		return uniquePaths;
	}

	const settled = await Promise.allSettled(
		uniquePaths.map(async (routePath) => {
			const res = await fetch(`${origin}${routePath}`, {
				method: 'HEAD',
				headers: {
					'x-prerender-revalidate': token
				},
				signal: AbortSignal.timeout(5000)
			});
			return res.ok ? routePath : null;
		})
	);

	return settled
		.filter((r): r is PromiseFulfilledResult<string | null> => r.status === 'fulfilled')
		.map((r) => r.value)
		.filter((p): p is string => Boolean(p));
}

export async function revalidateTargets(
	targets: RevalidateTarget[],
	explicitOrigin?: string
): Promise<string[]> {
	const paths = collectPathsForTargets(targets);
	return revalidatePaths(paths, explicitOrigin);
}
