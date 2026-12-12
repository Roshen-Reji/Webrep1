import { Pool } from '@neondatabase/serverless';
import { drizzle, type NeonDatabase } from 'drizzle-orm/neon-serverless';
import * as schema from './schema';

function loadLocalEnv(): void {
	if (typeof process !== 'undefined' && typeof process.loadEnvFile === 'function') {
		try {
			process.loadEnvFile();
		} catch {
			// .env is optional when variables are injected by the runtime
		}
	}
}

loadLocalEnv();

function getConnectionString(): string | undefined {
	return process.env.DATABASE_URL?.trim() || undefined;
}

const unconfiguredPool = new Proxy(
	{},
	{
		get(_target, prop) {
			if (prop === 'on' || prop === 'off' || prop === 'removeListener') {
				return () => unconfiguredPool;
			}
			if (prop === 'end') {
				return async () => {};
			}
			return () =>
				Promise.reject(
					new Error(
						'DATABASE_URL environment variable is not set. Copy .env.example to .env and configure your Neon Postgres connection string.'
					)
				);
		}
	}
) as unknown as Pool;

let poolInstance: Pool | null = null;

function createDatabase(): {
	db: NeonDatabase<typeof schema>;
	pool: Pool | null;
} {
	const connectionString = getConnectionString();
	if (!connectionString) {
		return {
			db: drizzle({ client: unconfiguredPool, schema }),
			pool: null
		};
	}

	poolInstance ??= new Pool({ connectionString });
	return {
		db: drizzle({ client: poolInstance, schema }),
		pool: poolInstance
	};
}

const database = createDatabase();

export const db: NeonDatabase<typeof schema> = database.db;
export const pool: Pool | null = database.pool;

export function hasDatabaseUrl(): boolean {
	return Boolean(getConnectionString());
}
