export interface RevealOptions {
	delay?: number;
	threshold?: number;
}

/**
 * Lightweight IntersectionObserver scroll reveal action.
 * Respects `prefers-reduced-motion: reduce` and introduces zero layout shift.
 */
export function reveal(node: HTMLElement, options: RevealOptions = {}) {
	const delay = options.delay ?? 0;
	const threshold = options.threshold ?? 0.12;

	node.style.setProperty('--reveal-delay', `${delay}ms`);

	if (typeof window === 'undefined') {
		node.dataset.reveal = 'true';
		return {};
	}

	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (reducedMotion || typeof IntersectionObserver === 'undefined') {
		node.dataset.reveal = 'true';
		return {};
	}

	node.dataset.reveal = 'false';

	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					node.dataset.reveal = 'true';
					observer.unobserve(node);
					break;
				}
			}
		},
		{ threshold, rootMargin: '0px 0px -24px 0px' }
	);

	observer.observe(node);

	return {
		destroy() {
			observer.disconnect();
		}
	};
}
