import { encode } from 'blurhash';
import { detectImageFormat, type MediaFormat } from './media-format';

export const ACCEPTED_IMAGE_MIME_TYPES =
	'image/jpeg,image/png,image/webp,image/avif,image/gif,image/svg+xml,image/bmp,image/heic,image/heif,.heic,.heif';

const PASSTHROUGH_FALLBACK_BLURHASH = 'L10xmgqGi[k]mPjYfljEitf+fkf5';
const PASSTHROUGH_VECTOR_GIF_MAX_BYTES = 2 * 1024 * 1024;
const PASSTHROUGH_HEIC_MAX_BYTES = 4 * 1024 * 1024;

export interface CompressedImageResult {
	blob: Blob;
	file: File;
	width: number;
	height: number;
	blurhash: string;
	originalBytes: number;
	compressedBytes: number;
	filename: string;
	format?: MediaFormat;
	passthrough?: boolean;
}

export interface CompressOptions {
	maxDimension?: number;
	maxBytes?: number;
	initialQuality?: number;
}

function sanitizeBaseName(originalName: string): string {
	const stripped = originalName.replace(/\.[^.]+$/, '');
	const sanitized = stripped
		.toLowerCase()
		.replace(/[^a-z0-9-_]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return sanitized || 'image';
}

function toWebpFilename(originalName: string): string {
	return `${sanitizeBaseName(originalName)}.webp`;
}

function toOriginalExtensionFilename(originalName: string, format: MediaFormat): string {
	const extMatch = originalName.toLowerCase().match(/\.([a-z0-9]+)$/);
	const ext = extMatch?.[1] || (format === 'unknown' ? 'bin' : format);
	return `${sanitizeBaseName(originalName)}.${ext}`;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => {
				if (!blob) {
					reject(new Error('Failed to encode compressed image blob.'));
					return;
				}
				resolve(blob);
			},
			type,
			quality
		);
	});
}

function computeBlurhash(source: HTMLCanvasElement): string {
	const hashWidth = 32;
	const hashHeight = 24;
	const hashCanvas = document.createElement('canvas');
	hashCanvas.width = hashWidth;
	hashCanvas.height = hashHeight;
	const ctx = hashCanvas.getContext('2d');
	if (!ctx) return PASSTHROUGH_FALLBACK_BLURHASH;

	ctx.drawImage(source, 0, 0, hashWidth, hashHeight);
	const imageData = ctx.getImageData(0, 0, hashWidth, hashHeight);
	return encode(imageData.data, hashWidth, hashHeight, 4, 3);
}

async function probeImageElementSize(file: File): Promise<{ width: number; height: number }> {
	if (typeof URL === 'undefined' || typeof Image === 'undefined') {
		return { width: 1200, height: 900 };
	}

	const objectUrl = URL.createObjectURL(file);
	try {
		const size = await new Promise<{ width: number; height: number }>((resolve) => {
			const img = new Image();
			img.onload = () => {
				resolve({
					width: img.naturalWidth || 1200,
					height: img.naturalHeight || 900
				});
			};
			img.onerror = () => resolve({ width: 1200, height: 900 });
			img.src = objectUrl;
		});
		return size;
	} finally {
		URL.revokeObjectURL(objectUrl);
	}
}

async function compressBitmapToWebP(
	bitmap: ImageBitmap,
	file: File,
	format: MediaFormat,
	options: CompressOptions
): Promise<CompressedImageResult> {
	const maxDimension = options.maxDimension ?? 1600;
	const maxBytes = options.maxBytes ?? 180 * 1024;
	const initialQuality = options.initialQuality ?? 0.82;

	const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
	const width = Math.max(1, Math.round(bitmap.width * scale));
	const height = Math.max(1, Math.round(bitmap.height * scale));

	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) {
		throw new Error('Browser Canvas 2D context is unavailable.');
	}

	// Preserve alpha transparency for PNG/WebP/AVIF inputs
	ctx.clearRect(0, 0, width, height);
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(bitmap, 0, 0, width, height);

	const blurhash = computeBlurhash(canvas);

	const qualities = [initialQuality, 0.72, 0.62, 0.52];
	let bestBlob = await canvasToBlob(canvas, 'image/webp', qualities[0]);

	for (let i = 1; i < qualities.length && bestBlob.size > maxBytes; i++) {
		bestBlob = await canvasToBlob(canvas, 'image/webp', qualities[i]);
	}

	const filename = toWebpFilename(file.name);
	const compressedFile = new File([bestBlob], filename, {
		type: bestBlob.type || 'image/webp',
		lastModified: Date.now()
	});

	return {
		blob: bestBlob,
		file: compressedFile,
		width,
		height,
		blurhash,
		originalBytes: file.size,
		compressedBytes: bestBlob.size,
		filename,
		format,
		passthrough: false
	};
}

/**
 * Smartly prepares an image for ImageKit upload:
 * - SVG & animated GIF: passthrough (<= 2 MB) to preserve vectors and animation frames.
 * - HEIC/HEIF: compresses if browser can decode, otherwise passthrough (< 4 MB) for ImageKit edge transcoding.
 * - Static rasters (JPEG, PNG, WebP, AVIF, BMP): in-browser Canvas -> WebP compression (<= 1600px, < 180 KB) + BlurHash.
 */
export async function compressImageToWebP(
	file: File,
	options: CompressOptions = {}
): Promise<CompressedImageResult> {
	const format = detectImageFormat(file.name, file.type);
	const isKnownImage = file.type.startsWith('image/') || format !== 'unknown';

	if (!isKnownImage) {
		throw new Error(`Unsupported file type "${file.type || file.name}". Please select an image.`);
	}

	// 1. Vectors (SVG) and Animated GIFs: passthrough directly
	if (format === 'svg' || format === 'gif') {
		if (file.size > PASSTHROUGH_VECTOR_GIF_MAX_BYTES) {
			throw new Error(
				`${format.toUpperCase()} file is ${formatBytes(file.size)}, which exceeds the 2 MB direct upload limit.`
			);
		}
		const { width, height } = await probeImageElementSize(file);
		const filename = toOriginalExtensionFilename(file.name, format);
		const passthroughFile = new File([file], filename, {
			type: file.type || (format === 'svg' ? 'image/svg+xml' : 'image/gif'),
			lastModified: Date.now()
		});

		return {
			blob: file,
			file: passthroughFile,
			width,
			height,
			blurhash: PASSTHROUGH_FALLBACK_BLURHASH,
			originalBytes: file.size,
			compressedBytes: file.size,
			filename,
			format,
			passthrough: true
		};
	}

	// 2. Apple HEIC / HEIF: try native decode; fallback to direct passthrough (< 4 MB)
	if (format === 'heic') {
		try {
			const bitmap = await createImageBitmap(file);
			try {
				return await compressBitmapToWebP(bitmap, file, format, options);
			} finally {
				bitmap.close();
			}
		} catch {
			if (file.size >= PASSTHROUGH_HEIC_MAX_BYTES) {
				throw new Error(
					`HEIC/HEIF file is ${formatBytes(file.size)}. Please keep un-decoded HEIC files under 4 MB or convert to JPG/PNG/WebP.`
				);
			}
			const filename = toOriginalExtensionFilename(file.name, 'heic');
			const passthroughFile = new File([file], filename, {
				type: file.type || 'image/heic',
				lastModified: Date.now()
			});
			return {
				blob: file,
				file: passthroughFile,
				width: 1200,
				height: 900,
				blurhash: PASSTHROUGH_FALLBACK_BLURHASH,
				originalBytes: file.size,
				compressedBytes: file.size,
				filename,
				format: 'heic',
				passthrough: true
			};
		}
	}

	// 3. Static rasters (JPEG, PNG, WebP, AVIF, BMP)
	const bitmap = await createImageBitmap(file);
	try {
		return await compressBitmapToWebP(bitmap, file, format, options);
	} finally {
		bitmap.close();
	}
}

export function formatBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
