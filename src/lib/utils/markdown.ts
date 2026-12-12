function escapeHtml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function renderInlineMarkdown(escapedLine: string): string {
	return escapedLine
		.replace(/`([^`]+)`/g, '<code>$1</code>')
		.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
		.replace(/\*([^*]+)\*/g, '<em>$1</em>')
		.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}

/**
 * Converts clean Markdown into sanitized HTML without raw markdown leakage or XSS risk.
 */
export function renderSafeMarkdown(markdown: string): string {
	const lines = markdown.replace(/\r\n/g, '\n').split('\n');
	const out: string[] = [];
	let inUl = false;
	let inOl = false;
	let inCode = false;

	const closeLists = () => {
		if (inUl) {
			out.push('</ul>');
			inUl = false;
		}
		if (inOl) {
			out.push('</ol>');
			inOl = false;
		}
	};

	for (const rawLine of lines) {
		const trimmed = rawLine.trim();

		if (trimmed.startsWith('```')) {
			closeLists();
			if (inCode) {
				out.push('</code></pre>');
				inCode = false;
			} else {
				out.push('<pre><code>');
				inCode = true;
			}
			continue;
		}

		if (inCode) {
			out.push(`${escapeHtml(rawLine)}\n`);
			continue;
		}

		if (!trimmed) {
			closeLists();
			continue;
		}

		const h3 = trimmed.match(/^###\s+(.+)$/);
		if (h3) {
			closeLists();
			out.push(`<h3>${renderInlineMarkdown(escapeHtml(h3[1]))}</h3>`);
			continue;
		}

		const h2 = trimmed.match(/^##\s+(.+)$/);
		if (h2) {
			closeLists();
			out.push(`<h2>${renderInlineMarkdown(escapeHtml(h2[1]))}</h2>`);
			continue;
		}

		const h1 = trimmed.match(/^#\s+(.+)$/);
		if (h1) {
			closeLists();
			out.push(`<h2>${renderInlineMarkdown(escapeHtml(h1[1]))}</h2>`);
			continue;
		}

		const quote = trimmed.match(/^>\s+(.+)$/);
		if (quote) {
			closeLists();
			out.push(`<blockquote>${renderInlineMarkdown(escapeHtml(quote[1]))}</blockquote>`);
			continue;
		}

		const ul = trimmed.match(/^[-*]\s+(.+)$/);
		if (ul) {
			if (inOl) {
				out.push('</ol>');
				inOl = false;
			}
			if (!inUl) {
				out.push('<ul>');
				inUl = true;
			}
			out.push(`<li>${renderInlineMarkdown(escapeHtml(ul[1]))}</li>`);
			continue;
		}

		const ol = trimmed.match(/^\d+\.\s+(.+)$/);
		if (ol) {
			if (inUl) {
				out.push('</ul>');
				inUl = false;
			}
			if (!inOl) {
				out.push('<ol>');
				inOl = true;
			}
			out.push(`<li>${renderInlineMarkdown(escapeHtml(ol[1]))}</li>`);
			continue;
		}

		closeLists();
		out.push(`<p>${renderInlineMarkdown(escapeHtml(trimmed))}</p>`);
	}

	closeLists();
	if (inCode) out.push('</code></pre>');
	return out.join('\n');
}

export function buildImageKitOgUrl(imageUrl?: string | null): string | null {
	if (!imageUrl) return null;
	if (!imageUrl.includes('ik.imagekit.io')) return imageUrl;
	if (imageUrl.includes('tr=')) return imageUrl;
	const sep = imageUrl.includes('?') ? '&' : '?';
	return `${imageUrl}${sep}tr=w-1200,h-630,fo-auto,f-jpg,q-85`;
}
