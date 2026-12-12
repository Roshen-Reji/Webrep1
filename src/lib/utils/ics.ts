export interface IcsEventInput {
	uid: string;
	title: string;
	summary: string;
	venue: string;
	startDate: Date | string;
	endDate?: Date | string | null;
	url: string;
}

function formatIcsUtc(date: Date): string {
	const pad = (n: number) => String(n).padStart(2, '0');
	return (
		`${date.getUTCFullYear()}` +
		`${pad(date.getUTCMonth() + 1)}` +
		`${pad(date.getUTCDate())}T` +
		`${pad(date.getUTCHours())}` +
		`${pad(date.getUTCMinutes())}` +
		`${pad(date.getUTCSeconds())}Z`
	);
}

function escapeIcsText(value: string): string {
	return value
		.replace(/\\/g, '\\\\')
		.replace(/\r?\n/g, '\\n')
		.replace(/;/g, '\\;')
		.replace(/,/g, '\\,');
}

export function buildEventIcs(input: IcsEventInput): string {
	const start = input.startDate instanceof Date ? input.startDate : new Date(input.startDate);
	const end = input.endDate
		? input.endDate instanceof Date
			? input.endDate
			: new Date(input.endDate)
		: new Date(start.getTime() + 2 * 60 * 60 * 1000);

	const now = new Date();

	const lines = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//IEEE SB CE KGR//Events Calendar//EN',
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		'BEGIN:VEVENT',
		`UID:${escapeIcsText(input.uid)}@ieee.ce-kgr.org`,
		`DTSTAMP:${formatIcsUtc(now)}`,
		`DTSTART:${formatIcsUtc(start)}`,
		`DTEND:${formatIcsUtc(end)}`,
		`SUMMARY:${escapeIcsText(input.title)}`,
		`DESCRIPTION:${escapeIcsText(input.summary)}`,
		`LOCATION:${escapeIcsText(input.venue)}`,
		`URL:${input.url}`,
		'END:VEVENT',
		'END:VCALENDAR'
	];

	return `${lines.join('\r\n')}\r\n`;
}
