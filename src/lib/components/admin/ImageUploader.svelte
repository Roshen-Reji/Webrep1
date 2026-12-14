<script lang="ts">
	import { ImagePlus, Loader2, Trash2, UploadCloud } from 'lucide-svelte';
	import BlurImage from '$lib/components/layout/BlurImage.svelte';
	import {
		ACCEPTED_IMAGE_MIME_TYPES,
		compressImageToWebP,
		formatBytes
	} from '$lib/utils/compress';

	export interface UploadedMediaItem {
		url: string;
		blurhash: string;
		fileId: string;
		width: number;
		height: number;
		originalBytes: number;
		compressedBytes: number;
		filename: string;
	}

	let {
		folder = '/ieee-cek/misc',
		label = 'Upload Image',
		multiple = false,
		aspectRatio = '16 / 9',
		imageUrl = $bindable(''),
		blurhash = $bindable(''),
		disabled = false,
		onUploaded
	}: {
		folder?: string;
		label?: string;
		multiple?: boolean;
		aspectRatio?: string;
		imageUrl?: string;
		blurhash?: string;
		disabled?: boolean;
		onUploaded?: (items: UploadedMediaItem[]) => void;
	} = $props();

	let inputEl: HTMLInputElement | undefined = $state();
	let uploading = $state(false);
	let errorMessage = $state('');
	let statusMessage = $state('');
	let dragOver = $state(false);

	async function uploadSingleFile(file: File): Promise<UploadedMediaItem> {
		const compressed = await compressImageToWebP(file);
		statusMessage = compressed.passthrough
			? `Prepared ${(compressed.format ?? 'media').toUpperCase()} (${formatBytes(compressed.originalBytes)}) passthrough. Uploading to ImageKit...`
			: `Compressed ${formatBytes(compressed.originalBytes)} → ${formatBytes(compressed.compressedBytes)} WebP. Uploading to ImageKit...`;

		const authRes = await fetch('/api/admin/upload-auth', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ folder })
		});

		const authData = await authRes.json();
		if (!authRes.ok) {
			throw new Error(authData.error || 'Failed to get signed ImageKit upload token.');
		}

		const formData = new FormData();
		formData.append('file', compressed.file);
		formData.append('fileName', compressed.filename);
		formData.append('folder', authData.folder);
		formData.append('publicKey', authData.publicKey);
		formData.append('signature', authData.signature);
		formData.append('expire', String(authData.expire));
		formData.append('token', authData.token);
		formData.append('useUniqueFileName', 'true');

		const uploadRes = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
			method: 'POST',
			body: formData
		});

		const uploadData = await uploadRes.json();
		if (!uploadRes.ok || !uploadData.url) {
			throw new Error(uploadData.message || 'ImageKit direct upload failed.');
		}

		return {
			url: uploadData.url as string,
			blurhash: compressed.blurhash,
			fileId: (uploadData.fileId as string) ?? '',
			width: compressed.width,
			height: compressed.height,
			originalBytes: compressed.originalBytes,
			compressedBytes: compressed.compressedBytes,
			filename: compressed.filename
		};
	}

	async function handleFiles(fileList: FileList | null) {
		if (!fileList || fileList.length === 0 || disabled) return;
		errorMessage = '';
		uploading = true;

		try {
			const files = multiple ? Array.from(fileList) : [fileList[0]];
			const results: UploadedMediaItem[] = [];

			for (let i = 0; i < files.length; i++) {
				statusMessage = `Processing ${i + 1} of ${files.length}...`;
				const item = await uploadSingleFile(files[i]);
				results.push(item);
			}

			if (!multiple && results[0]) {
				imageUrl = results[0].url;
				blurhash = results[0].blurhash;
			}

			const totalOriginal = results.reduce((sum, r) => sum + r.originalBytes, 0);
			const totalCompressed = results.reduce((sum, r) => sum + r.compressedBytes, 0);
			statusMessage = `Uploaded ${results.length} media file${results.length > 1 ? 's' : ''} (${formatBytes(totalOriginal)} → ${formatBytes(totalCompressed)}).`;

			onUploaded?.(results);
		} catch (err) {
			errorMessage = err instanceof Error ? err.message : 'Image compression or upload failed.';
			statusMessage = '';
		} finally {
			uploading = false;
			if (inputEl) inputEl.value = '';
		}
	}

	function clearImage() {
		imageUrl = '';
		blurhash = '';
		statusMessage = '';
		errorMessage = '';
	}
</script>

<div class="space-y-2.5">
	<div class="flex items-center justify-between gap-2">
		<span class="font-mono text-xs uppercase tracking-wide text-[var(--text-muted)]">
			{label}
		</span>
		<span class="font-mono text-[11px] text-[var(--ieee-cyan)]">
			WebP / SVG / GIF / HEIC + BlurHash
		</span>
	</div>

	{#if !multiple && imageUrl}
		<div class="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
			<BlurImage src={imageUrl} blurhash={blurhash || null} alt={label} {aspectRatio} />
			<div class="mt-2 flex flex-wrap items-center justify-between gap-2">
				<span class="max-w-xs truncate font-mono text-[11px] text-[var(--text-muted)]">
					{imageUrl}
				</span>
				{#if !disabled}
					<button
						type="button"
						onclick={clearImage}
						class="inline-flex items-center gap-1 border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
					>
						<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
						Remove
					</button>
				{/if}
			</div>
		</div>
	{/if}

	{#if !disabled}
		<div
			role="button"
			tabindex="0"
			ondragover={(e) => {
				e.preventDefault();
				dragOver = true;
			}}
			ondragleave={() => {
				dragOver = false;
			}}
			ondrop={(e) => {
				e.preventDefault();
				dragOver = false;
				handleFiles(e.dataTransfer?.files ?? null);
			}}
			onclick={() => inputEl?.click()}
			onkeydown={(e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					inputEl?.click();
				}
			}}
			class={`flex cursor-pointer flex-col items-center justify-center border border-dashed px-4 py-5 text-center transition ${
				dragOver
					? 'border-[var(--ieee-blue)] bg-[var(--ieee-blue-soft)]'
					: 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--ieee-blue)]'
			}`}
		>
			<input
				bind:this={inputEl}
				type="file"
				accept={ACCEPTED_IMAGE_MIME_TYPES}
				{multiple}
				class="hidden"
				onchange={(e) => handleFiles(e.currentTarget.files)}
			/>

			{#if uploading}
				<Loader2 class="h-5 w-5 animate-spin text-[var(--ieee-blue)]" aria-hidden="true" />
				<p class="mt-2 font-mono text-xs text-[var(--ieee-navy)]">{statusMessage}</p>
			{:else}
				{#if multiple}
					<UploadCloud class="h-5 w-5 text-[var(--ieee-blue)]" aria-hidden="true" />
				{:else}
					<ImagePlus class="h-5 w-5 text-[var(--ieee-blue)]" aria-hidden="true" />
				{/if}
				<p class="mt-2 text-xs font-medium text-[var(--ieee-navy)]">
					{multiple
						? 'Drop photos here or click to select multiple'
						: 'Drop image here or click to select'}
				</p>
				<p class="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
					Compresses rasters to ≤1600px WebP; preserves SVG/GIF (≤2MB) &amp; HEIC (&lt;4MB)
				</p>
			{/if}
		</div>
	{/if}

	{#if !uploading && statusMessage}
		<p class="font-mono text-xs text-emerald-700">{statusMessage}</p>
	{/if}

	{#if errorMessage}
		<p class="border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">
			{errorMessage}
		</p>
	{/if}
</div>
