import { createHmac, randomUUID } from 'node:crypto';
import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

export interface ImageKitUploadAuth {
	token: string;
	expire: number;
	signature: string;
	publicKey: string;
	urlEndpoint: string;
	folder: string;
}

function getImageKitConfig() {
	const urlEndpoint = (
		publicEnv.PUBLIC_IMAGEKIT_URL_ENDPOINT ??
		process.env.PUBLIC_IMAGEKIT_URL_ENDPOINT ??
		''
	)
		.trim()
		.replace(/\/+$/, '');
	const publicKey = (
		publicEnv.PUBLIC_IMAGEKIT_PUBLIC_KEY ??
		process.env.PUBLIC_IMAGEKIT_PUBLIC_KEY ??
		''
	).trim();
	const privateKey = (
		privateEnv.IMAGEKIT_PRIVATE_KEY ??
		process.env.IMAGEKIT_PRIVATE_KEY ??
		''
	).trim();

	return { urlEndpoint, publicKey, privateKey };
}

export function isImageKitConfigured(): boolean {
	const { urlEndpoint, publicKey, privateKey } = getImageKitConfig();
	return Boolean(urlEndpoint && publicKey && privateKey);
}

const ALLOWED_FOLDERS = new Set([
	'/ieee-cek/events',
	'/ieee-cek/members',
	'/ieee-cek/achievements',
	'/ieee-cek/gallery',
	'/ieee-cek/faculty',
	'/ieee-cek/misc'
]);

export function sanitizeUploadFolder(rawFolder?: string): string {
	if (!rawFolder) return '/ieee-cek/misc';
	const normalized = rawFolder.startsWith('/') ? rawFolder : `/${rawFolder}`;
	return ALLOWED_FOLDERS.has(normalized) ? normalized : '/ieee-cek/misc';
}

export function createImageKitUploadAuth(rawFolder?: string): ImageKitUploadAuth {
	const { urlEndpoint, publicKey, privateKey } = getImageKitConfig();
	if (!urlEndpoint || !publicKey || !privateKey) {
		throw new Error(
			'ImageKit environment variables (PUBLIC_IMAGEKIT_URL_ENDPOINT, PUBLIC_IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY) are not configured.'
		);
	}

	const token = randomUUID();
	const expire = Math.floor(Date.now() / 1000) + 1800; // 30 minutes (< 1 hr ImageKit requirement)
	const signature = createHmac('sha1', privateKey).update(`${token}${expire}`).digest('hex');

	return {
		token,
		expire,
		signature,
		publicKey,
		urlEndpoint,
		folder: sanitizeUploadFolder(rawFolder)
	};
}

export async function deleteImageKitAsset(fileId: string): Promise<boolean> {
	const { privateKey } = getImageKitConfig();
	if (!privateKey || !fileId) return false;

	const authHeader = Buffer.from(`${privateKey}:`).toString('base64');
	const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
		method: 'DELETE',
		headers: {
			Authorization: `Basic ${authHeader}`
		}
	});

	return response.ok || response.status === 404;
}
