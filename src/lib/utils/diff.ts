export type ApprovalEntityType = 'event' | 'member' | 'achievement' | 'gallery' | 'website';

const PATCHABLE_FIELDS: Record<ApprovalEntityType, ReadonlySet<string>> = {
	event: new Set([
		'title',
		'slug',
		'summary',
		'contentMarkdown',
		'societyId',
		'mode',
		'feeInr',
		'startDate',
		'endDate',
		'timeLabel',
		'venue',
		'registrationUrl',
		'coverImageUrl',
		'coverBlurhash',
		'isFeatured'
	]),
	member: new Set([
		'name',
		'role',
		'societyId',
		'termYearId',
		'imageUrl',
		'blurhash',
		'linkedinUrl',
		'githubUrl',
		'portfolioUrl',
		'sortOrder'
	]),
	achievement: new Set([
		'title',
		'slug',
		'year',
		'summary',
		'storyMarkdown',
		'societyId',
		'coverImageUrl',
		'coverBlurhash',
		'isFeatured',
		'showInMemoryLane'
	]),
	gallery: new Set([
		'title',
		'caption',
		'eventId',
		'societyId',
		'year',
		'imageUrl',
		'blurhash'
	]),
	website: new Set(['slug', 'title', 'targetUrl', 'mode', 'isProtectedOrigin'])
};

export function buildPendingPatch<T extends Record<string, unknown>>(
	current: T,
	proposed: Partial<T>
): Record<string, unknown> {
	const diff: Record<string, unknown> = {};
	for (const [key, nextVal] of Object.entries(proposed)) {
		const prevVal = current[key];
		const normalizedPrev = prevVal instanceof Date ? prevVal.toISOString() : (prevVal ?? null);
		const normalizedNext = nextVal instanceof Date ? nextVal.toISOString() : (nextVal ?? null);
		if (JSON.stringify(normalizedPrev) !== JSON.stringify(normalizedNext)) {
			diff[key] = nextVal instanceof Date ? nextVal.toISOString() : (nextVal ?? null);
		}
	}
	return diff;
}

/**
 * Filters a stored pending_patch JSONB object against strict per-entity column whitelists
 * and hydrates ISO timestamp strings back into Date objects for Drizzle Postgres writes.
 */
export function sanitizePendingPatch(
	entityType: ApprovalEntityType,
	rawPatch: unknown
): { columns: Record<string, unknown>; tagsCsv?: string } {
	if (!rawPatch || typeof rawPatch !== 'object' || Array.isArray(rawPatch)) {
		return { columns: {} };
	}

	const allowed = PATCHABLE_FIELDS[entityType];
	const columns: Record<string, unknown> = {};
	let tagsCsv: string | undefined;

	for (const [key, value] of Object.entries(rawPatch as Record<string, unknown>)) {
		if (entityType === 'event' && key === 'tagsCsv' && typeof value === 'string') {
			tagsCsv = value;
			continue;
		}
		if (!allowed.has(key)) continue;

		if (entityType === 'event' && (key === 'startDate' || key === 'endDate')) {
			if (value === null) {
				if (key === 'endDate') columns[key] = null;
			} else if (typeof value === 'string' || value instanceof Date) {
				const parsed = new Date(value);
				if (!Number.isNaN(parsed.getTime())) {
					columns[key] = parsed;
				}
			}
			continue;
		}

		columns[key] = value;
	}

	return { columns, tagsCsv };
}
