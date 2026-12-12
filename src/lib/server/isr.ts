export function createIsrConfig(expiration = 3600, allowQuery?: string[]) {
	const bypassToken = process.env.ISR_BYPASS_TOKEN?.trim() || undefined;
	return {
		isr: {
			expiration,
			...(bypassToken ? { bypassToken } : {}),
			...(allowQuery ? { allowQuery } : {})
		}
	};
}
