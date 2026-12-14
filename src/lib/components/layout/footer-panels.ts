import type { PublicSocietySummary } from '$lib/server/public-types';

export type FooterPanelId = '01' | '02' | '03' | '04' | '05' | '06';

export interface FooterPanelCoord {
	id: FooterPanelId;
	row: 0 | 1;
	col: 0 | 1 | 2;
}

export const FOOTER_PANEL_COORDS: Record<FooterPanelId, FooterPanelCoord> = {
	'01': { id: '01', row: 0, col: 0 },
	'02': { id: '02', row: 0, col: 1 },
	'03': { id: '03', row: 0, col: 2 },
	'04': { id: '04', row: 1, col: 0 },
	'05': { id: '05', row: 1, col: 1 },
	'06': { id: '06', row: 1, col: 2 }
};

export interface FooterRouteLink {
	href: string;
	label: string;
	code: string;
}

export const PRIMARY_ROUTES: readonly FooterRouteLink[] = [
	{ href: '/', label: 'Home', code: '00' },
	{ href: '/events', label: 'Events', code: '01' },
	{ href: '/societies', label: 'Societies', code: '02' },
	{ href: '/execom', label: 'Execom', code: '03' },
	{ href: '/achievements', label: 'Achievements', code: '04' },
	{ href: '/gallery', label: 'Gallery', code: '05' },
	{ href: '/about', label: 'About & Memory Lane', code: '06' },
	{ href: '/join', label: 'Join IEEE Guide', code: '07' }
] as const;

export interface FooterExternalLink {
	href: string;
	label: string;
}

export const IEEE_RESOURCES: readonly FooterExternalLink[] = [
	{ href: 'https://www.ieee.org/', label: 'IEEE.org' },
	{ href: 'https://ieeexplore.ieee.org/', label: 'IEEE Xplore' },
	{ href: 'https://standards.ieee.org/', label: 'IEEE Standards' },
	{ href: 'https://spectrum.ieee.org/', label: 'IEEE Spectrum' },
	{ href: 'https://ieeekerala.org/', label: 'IEEE Kerala Section' },
	{ href: 'https://www.ieeer10.org/', label: 'IEEE Region 10' },
	{ href: 'https://students.ieee.org/benefits/', label: 'Student Benefits' }
] as const;

export const SYSTEM_ROUTES: ReadonlyArray<{ href: string; label: string; tag: string }> = [
	{ href: '/sitemap.xml', label: 'Sitemap XML', tag: 'XML' },
	{ href: '/rss.xml', label: 'RSS Feed', tag: 'RSS' },
	{ href: '/login', label: 'Governance Login', tag: 'AUTH' }
] as const;

export const CAMPUS_INFO = {
	college: 'College of Engineering Kidangoor',
	addressLine1: 'Kidangoor South P.O., Kottayam - 686583',
	addressLine2: 'Kerala, India',
	coordinates: '09.6833° N, 76.6167° E',
	mapsUrl: 'https://maps.google.com/?q=College+of+Engineering+Kidangoor'
} as const;

export const BRANCH_SOCIALS = {
	githubUrl: 'https://github.com/ieee-sb-ce-kgr',
	collabratecUrl: 'https://ieee-collabratec.ieee.org'
} as const;

export const FALLBACK_SOCIETIES: ReadonlyArray<
	Pick<PublicSocietySummary, 'id' | 'slug' | 'name' | 'shortCode' | 'accentColor'>
> = [
	{
		id: 'soc_sb',
		slug: 'sb',
		name: 'IEEE Student Branch CE Kidangoor',
		shortCode: 'SB',
		accentColor: '#00629B'
	},
	{
		id: 'soc_cs',
		slug: 'cs',
		name: 'IEEE Computer Society SBC CEK',
		shortCode: 'CS',
		accentColor: '#B45309'
	},
	{
		id: 'soc_wie',
		slug: 'wie',
		name: 'IEEE Women in Engineering AG CEK',
		shortCode: 'WIE',
		accentColor: '#7C3AED'
	},
	{
		id: 'soc_pes',
		slug: 'pes',
		name: 'IEEE Power & Energy Society SBC CEK',
		shortCode: 'PES',
		accentColor: '#059669'
	},
	{
		id: 'soc_ras',
		slug: 'ras',
		name: 'IEEE Robotics & Automation Society SBC CEK',
		shortCode: 'RAS',
		accentColor: '#0D9488'
	}
] as const;

/**
 * Computes CSS Grid track templates for the desktop 3x2 Bento layout.
 * Uses pure fr columns and fixed rem rows so CSS Grid transitions interpolate smoothly.
 */
export function getDesktopTrackVars(activePanel: FooterPanelId | null): {
	cols: string;
	rows: string;
} {
	if (!activePanel) {
		return {
			cols: '1fr 1fr 1fr',
			rows: '13.75rem 13.75rem'
		};
	}

	const coord = FOOTER_PANEL_COORDS[activePanel];
	const cols = [0, 1, 2].map((col) => (col === coord.col ? '1.8fr' : '0.6fr')).join(' ');
	const rows = [0, 1].map((row) => (row === coord.row ? '24.5rem' : '9.5rem')).join(' ');

	return { cols, rows };
}
