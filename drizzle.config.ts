import { defineConfig } from 'drizzle-kit';

if (typeof process.loadEnvFile === 'function') {
	try {
		process.loadEnvFile();
	} catch {
		// .env is optional when DATABASE_URL is provided via environment
	}
}

if (!process.env.DATABASE_URL) {
	throw new Error('DATABASE_URL is not set');
}

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'postgresql',
	dbCredentials: {
		url: process.env.DATABASE_URL
	},
	strict: true,
	verbose: true
});
