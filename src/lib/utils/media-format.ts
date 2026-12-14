export type MediaFormat =
	| 'svg'
	| 'gif'
	| 'png'
	| 'webp'
	| 'avif'
	| 'jpg'
	| 'heic'
	| 'bmp'
	| 'unknown';

export type MediaVariant = 'thumb' | 'inspect' | 'custom';

export interface ClampedTileSize {
	width: number;
	height: number;
	aspectRatio: number;
}

const MIME_TO_FORMAT: Record<string, MediaFormat> = {
	'image/svg+xml': 'svg',
	'image/gif': 'gif',
	'image/png': 'png',
	'image/webp': 'webp',
	'image/avif': 'avif',
	'image/jpeg': 'jpg',
	'image/jpg': 'jpg',
	'image/heic': 'heic',
	'image/heif': 'heic',
	'image/bmp': 'bmp',
	'image/x-ms-bmp': 'bmp'
};

const EXT_TO_FORMAT: Record<string, MediaFormat> = {
	svg: 'svg',
	gif: 'gif',
	png: 'png',
	webp: 'webp',
	avif: 'avif',
	jpg: 'jpg',
	jpeg: 'jpg',
	heic: 'heic',
	heif: 'heic',
	bmp: 'bmp'
};

const FORMAT_LABELS: Record<MediaFormat, string> = {
	svg: 'SVG',
	gif: 'GIF',
	png: 'PNG',
	webp: 'WEBP',
	avif: 'AVIF',
	jpg: 'JPG',
	heic: 'HEIC',
	bmp: 'BMP',
	unknown: 'IMG'
};

/**
 * Detects an image format from an explicit MIME type and/or file URL/name.
 */
export function detectImageFormat(
	urlOrName?: string | null,
	mimeType?: string | null
): MediaFormat {
	if (mimeType) {
		const normalizedMime = mimeType.trim().toLowerCase().split(';')[0];
		if (normalizedMime in MIME_TO_FORMAT) {
			return MIME_TO_FORMAT[normalizedMime];
		}
	}

	if (!urlOrName) return 'unknown';
	const trimmed = urlOrName.trim();
	if (!trimmed) return 'unknown';

	if (trimmed.startsWith('data:image/')) {
		const mimeMatch = trimmed.slice(5).split(/[;,]/)[0].toLowerCase();
		const fullMime = `image/${mimeMatch}`;
		if (fullMime in MIME_TO_FORMAT) {
			return MIME_TO_FORMAT[fullMime];
		}
	}

	let pathname = trimmed;
	try {
		pathname = new URL(trimmed, 'https://placeholder.local').pathname;
	} catch {
		pathname = trimmed.split(/[?#]/)[0] ?? trimmed;
	}

	const extMatch = pathname.toLowerCase().match(/\.([a-z0-9]+)$/);
	if (extMatch && extMatch[1] in EXT_TO_FORMAT) {
		return EXT_TO_FORMAT[extMatch[1]];
	}

	return 'unknown';
}

export function formatMediaLabel(format: MediaFormat): string {
	return FORMAT_LABELS[format] ?? 'IMG';
}

export function isAlphaOrVectorFormat(format: MediaFormat): boolean {
	return format === 'svg' || format === 'png' || format === 'webp' || format === 'avif' || format === 'gif';
}

export function isDirectPassthroughFormat(format: MediaFormat): boolean {
	return format === 'svg' || format === 'gif';
}

/**
 * Builds an ImageKit transform URL while preserving vector SVGs and animated GIFs untouched.
 */
export function buildMediaUrl(
	url: string | null | undefined,
	variant: MediaVariant = 'thumb',
	customWidth = 800
): string {
	if (!url) return '';
	const format = detectImageFormat(url);

	// Never force lossy f-auto re-encoding on vector SVGs or animated GIFs
	if (isDirectPassthroughFormat(format)) {
		return url;
	}

	if (!url.includes('ik.imagekit.io') || url.includes('tr=')) {
		return url;
	}

	const isAlphaCapable = format === 'png' || format === 'webp' || format === 'avif';
	let transform = '';
	if (variant === 'thumb') {
		transform = `tr=w-400,f-auto,q-${isAlphaCapable ? 82 : 80}`;
	} else if (variant === 'inspect') {
		transform = `tr=w-1400,f-auto,q-${isAlphaCapable ? 90 : 88}`;
	} else {
		const width = Math.max(100, Math.round(customWidth));
		transform = `tr=w-${width},f-auto,q-82`;
	}

	const separator = url.includes('?') ? '&' : '?';
	return `${url}${separator}${transform}`;
}

/**
 * Fits any natural aspect ratio cleanly within maxFootprint, clamped between 0.62 and 1.75.
 */
export function computeTileFrameSize(
	naturalWidth: number,
	naturalHeight: number,
	maxFootprint = 184
): ClampedTileSize {
	const safeMax = Math.max(80, Math.round(maxFootprint));
	if (!Number.isFinite(naturalWidth) || !Number.isFinite(naturalHeight) || naturalWidth <= 0 || naturalHeight <= 0) {
		return {
			width: safeMax,
			height: Math.round(safeMax * 0.75),
			aspectRatio: 4 / 3
		};
	}

	const rawRatio = naturalWidth / naturalHeight;
	const aspectRatio = Math.min(1.75, Math.max(0.62, rawRatio));

	if (aspectRatio >= 1) {
		return {
			width: safeMax,
			height: Math.max(60, Math.round(safeMax / aspectRatio)),
			aspectRatio
		};
	}

	return {
		width: Math.max(60, Math.round(safeMax * aspectRatio)),
		height: safeMax,
		aspectRatio
	};
}
