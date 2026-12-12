import { encode } from 'blurhash';

export interface CompressedImageResult {
	blob: Blob;
	file: File;
	width: number;
	height: number;
	blurhash: string;
	originalBytes: number;
	compressedBytes: number;
	filename: string;
}

export interface CompressOptions {
	maxDimension?: number;
	maxBytes?: number;
	initialQuality?: number;
}

function toWebpFilename(originalName: string): string {
	const stripped = originalName.replace(/\.[^.]+$/, '');
	const sanitized = stripped
		.toLowerCase()
		.replace(/[^a-z0-9-_]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return `${sanitized || 'image'}.webp`;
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
	if (!ctx) return '';

	ctx.drawImage(source, 0, 0, hashWidth, hashHeight);
	const imageData = ctx.getImageData(0, 0, hashWidth, hashHeight);
	return encode(imageData.data, hashWidth, hashHeight, 4, 3);
}

/**
 * Compresses an image file in-browser using createImageBitmap + Canvas -> WebP
 * (max 1600px, targeting < 180 KB) and computes a compact BlurHash string.
 */
export async function compressImageToWebP(
	file: File,
	options: CompressOptions = {}
): Promise<CompressedImageResult> {
	if (!file.type.startsWith('image/')) {
		throw new Error(`Unsupported file type "${file.type || 'unknown'}". Please select an image.`);
	}

	const maxDimension = options.maxDimension ?? 1600;
	const maxBytes = options.maxBytes ?? 180 * 1024;
	const initialQuality = options.initialQuality ?? 0.82;

	const bitmap = await createImageBitmap(file);
	try {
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
			filename
		};
	} finally {
		bitmap.close();
	}
}

export function formatBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
