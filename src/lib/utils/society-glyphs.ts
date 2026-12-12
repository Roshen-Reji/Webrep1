import { Bot, Code2, Compass, Cpu, Radio, Sparkles, Zap } from 'lucide-svelte';

export interface SocietyGlyphSpec {
	icon: typeof Compass;
	badgeClass: string;
	iconClass: string;
	dotHex: string;
}

const GLYPH_MAP: Record<string, SocietyGlyphSpec> = {
	CS: {
		icon: Code2,
		badgeClass: 'bg-amber-50 border-amber-200 dark:bg-amber-950/50 dark:border-amber-800/60',
		iconClass: 'text-amber-700 dark:text-amber-300',
		dotHex: '#D97706'
	},
	WIE: {
		icon: Sparkles,
		badgeClass: 'bg-violet-50 border-violet-200 dark:bg-violet-950/50 dark:border-violet-800/60',
		iconClass: 'text-violet-700 dark:text-violet-300',
		dotHex: '#7C3AED'
	},
	RAS: {
		icon: Bot,
		badgeClass: 'bg-teal-50 border-teal-200 dark:bg-teal-950/50 dark:border-teal-800/60',
		iconClass: 'text-teal-700 dark:text-teal-300',
		dotHex: '#0D9488'
	},
	PES: {
		icon: Zap,
		badgeClass: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/50 dark:border-emerald-800/60',
		iconClass: 'text-emerald-700 dark:text-emerald-300',
		dotHex: '#059669'
	},
	COMSOC: {
		icon: Radio,
		badgeClass: 'bg-sky-50 border-sky-200 dark:bg-sky-950/50 dark:border-sky-800/60',
		iconClass: 'text-sky-700 dark:text-sky-300',
		dotHex: '#0284C7'
	},
	CAS: {
		icon: Cpu,
		badgeClass: 'bg-indigo-50 border-indigo-200 dark:bg-indigo-950/50 dark:border-indigo-800/60',
		iconClass: 'text-indigo-700 dark:text-indigo-300',
		dotHex: '#4F46E5'
	},
	SB: {
		icon: Compass,
		badgeClass: 'bg-[#EBF5FB] border-[#BFDDF2] dark:bg-[#00629B]/30 dark:border-[#38A3E0]/40',
		iconClass: 'text-[#00629B] dark:text-[#38A3E0]',
		dotHex: '#00629B'
	}
};

export function getSocietyGlyph(shortCode?: string | null): SocietyGlyphSpec {
	const key = (shortCode ?? 'SB').trim().toUpperCase();
	return GLYPH_MAP[key] ?? GLYPH_MAP.SB;
}
