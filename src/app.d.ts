import type { AuthSessionData, AuthUser } from '$lib/server/auth';

declare global {
	namespace App {
		interface Locals {
			user: AuthUser | null;
			session: AuthSessionData | null;
		}
	}
}

export {};
