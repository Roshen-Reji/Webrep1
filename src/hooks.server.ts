import type { Handle } from '@sveltejs/kit';
import { building } from '$app/environment';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { auth } from '$lib/server/auth';

function hasAuthCookie(cookieHeader: string | null): boolean {
	if (!cookieHeader) return false;
	return (
		cookieHeader.includes('better-auth.session_token') ||
		cookieHeader.includes('__Secure-better-auth.session_token')
	);
}

function isProtectedAdminPage(pathname: string): boolean {
	return pathname === '/admin' || pathname.startsWith('/admin/');
}

function isProtectedAdminApi(pathname: string): boolean {
	return pathname === '/api/admin' || pathname.startsWith('/api/admin/');
}

function isPrivateAuthRoute(pathname: string): boolean {
	return (
		isProtectedAdminPage(pathname) ||
		isProtectedAdminApi(pathname) ||
		pathname === '/login' ||
		pathname.startsWith('/api/auth')
	);
}

function applySecurityHeaders(response: Response, pathname: string): Response {
	const headers = new Headers(response.headers);
	headers.set('X-Content-Type-Options', 'nosniff');
	headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	headers.set('X-Frame-Options', 'SAMEORIGIN');
	headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

	if (isPrivateAuthRoute(pathname)) {
		headers.set('Cache-Control', 'private, no-store');
	}

	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers
	});
}

export const handle: Handle = async ({ event, resolve }) => {
	const { pathname, search } = event.url;

	event.locals.user = null;
	event.locals.session = null;

	if (!building && hasAuthCookie(event.request.headers.get('cookie'))) {
		try {
			const sessionResult = await auth.api.getSession({
				headers: event.request.headers
			});
			if (sessionResult) {
				event.locals.user = sessionResult.user;
				event.locals.session = sessionResult.session;
			}
		} catch (err) {
			console.error('Session lookup failed:', err);
		}
	}

	if (isProtectedAdminApi(pathname) && !event.locals.user) {
		return applySecurityHeaders(
			new Response(JSON.stringify({ error: 'Unauthorized' }), {
				status: 401,
				headers: { 'Content-Type': 'application/json' }
			}),
			pathname
		);
	}

	if (isProtectedAdminPage(pathname) && !event.locals.user) {
		const loginLocation = `/login?next=${encodeURIComponent(pathname + search)}`;
		return applySecurityHeaders(
			new Response(null, {
				status: 303,
				headers: { Location: loginLocation }
			}),
			pathname
		);
	}

	const response = await svelteKitHandler({ event, resolve, auth, building });
	return applySecurityHeaders(response, pathname);
};
