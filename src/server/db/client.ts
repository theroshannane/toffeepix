import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import { migrate as migratePostgres } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema";

/** Both drivers share one query API. Only raw-result shapes differ, and the app does not read those. */
export type Db = PgliteDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Executor = Db | Tx;

const MIGRATIONS = path.join(process.cwd(), "drizzle");
const MIGRATION_LOCK = 840_112_611;

/** Embedded Postgres: in memory for tests, in a folder for local development. */
export async function openPglite(dir?: string): Promise<Db> {
  if (dir) mkdirSync(path.dirname(dir), { recursive: true });
  const db = drizzlePglite(new PGlite(dir), { schema });
  await migratePglite(db, { migrationsFolder: MIGRATIONS });
  return db;
}

export function openPostgres(url: string): Db {
  const client = postgres(url, { max: 10, connection: { statement_timeout: 30_000, idle_in_transaction_session_timeout: 60_000 } });
  return drizzlePostgres(client, { schema }) as unknown as Db;
}

export async function migrate(url: string): Promise<void> {
  const client = postgres(url, { max: 1 });
  try {
    await client`select pg_advisory_lock(${MIGRATION_LOCK})`;
    await migratePostgres(drizzlePostgres(client), { migrationsFolder: MIGRATIONS });
  } finally {
    await client.end();
  }
}

// One connection per process, kept across Next's dev reloads.
const cache = globalThis as unknown as { __uciDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  cache.__uciDb ??= process.env.DATABASE_URL ? Promise.resolve(openPostgres(process.env.DATABASE_URL)) : openPglite(process.env.PGLITE_DIR ?? ".data/pg");
  return cache.__uciDb;
}

export function setDb(db: Db): void {
  cache.__uciDb = Promise.resolve(db);
}

export { schema };
