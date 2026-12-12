export function serializeJsonLd(payload: Record<string, unknown>): string {
	return JSON.stringify(payload).replace(/</g, '\\u003c');
}

export function buildOrganizationJsonLd(params: {
	name: string;
	url: string;
	foundingYear: number;
	email: string;
}) {
	return {
		'@context': 'https://schema.org',
		'@type': 'Organization',
		name: params.name,
		url: params.url,
		email: params.email,
		foundingDate: `${params.foundingYear}-01-01`,
		address: {
			'@type': 'PostalAddress',
			streetAddress: 'College of Engineering Kidangoor, Kidangoor South P.O.',
			addressLocality: 'Kottayam',
			addressRegion: 'Kerala',
			postalCode: '686583',
			addressCountry: 'IN'
		},
		parentOrganization: {
			'@type': 'Organization',
			name: 'IEEE',
			url: 'https://www.ieee.org/'
		}
	};
}

export function buildEventJsonLd(params: {
	title: string;
	summary: string;
	startDate: Date | string;
	endDate?: Date | string | null;
	venue: string;
	mode: 'online' | 'offline' | 'hybrid';
	feeInr: number;
	url: string;
	imageUrl?: string | null;
	organizerName: string;
}) {
	const start = params.startDate instanceof Date ? params.startDate : new Date(params.startDate);
	const end = params.endDate
		? params.endDate instanceof Date
			? params.endDate
			: new Date(params.endDate)
		: new Date(start.getTime() + 2 * 60 * 60 * 1000);

	const attendanceMode =
		params.mode === 'online'
			? 'https://schema.org/OnlineEventAttendanceMode'
			: params.mode === 'hybrid'
				? 'https://schema.org/MixedEventAttendanceMode'
				: 'https://schema.org/OfflineEventAttendanceMode';

	return {
		'@context': 'https://schema.org',
		'@type': 'Event',
		name: params.title,
		description: params.summary,
		startDate: start.toISOString(),
		endDate: end.toISOString(),
		eventAttendanceMode: attendanceMode,
		eventStatus: 'https://schema.org/EventScheduled',
		location:
			params.mode === 'online'
				? {
						'@type': 'VirtualLocation',
						url: params.url
					}
				: {
						'@type': 'Place',
						name: params.venue,
						address: {
							'@type': 'PostalAddress',
							addressLocality: 'Kidangoor, Kottayam',
							addressRegion: 'Kerala',
							addressCountry: 'IN'
						}
					},
		...(params.imageUrl ? { image: [params.imageUrl] } : {}),
		offers: {
			'@type': 'Offer',
			price: params.feeInr,
			priceCurrency: 'INR',
			availability: 'https://schema.org/InStock',
			url: params.url
		},
		organizer: {
			'@type': 'Organization',
			name: params.organizerName,
			url: 'https://ieee.ce-kgr.org'
		}
	};
}
