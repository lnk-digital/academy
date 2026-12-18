import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import * as schema from './schema';

export type Database = DrizzleD1Database<typeof schema>;

/**
 * Creates a Drizzle ORM client bound to the Cloudflare D1 database instance.
 */
export function getDb(d1: D1Database): Database {
  return drizzle(d1, { schema });
}

export * from './schema';
