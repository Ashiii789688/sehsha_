import { Pool, type PoolClient } from "pg";
import { env } from "./env";
import { fail } from "./errors";

// The only place that talks to the database (PostgreSQL, hosted by Supabase).
// Values are always sent separately from the SQL ($1, $2 ...), which prevents SQL injection.

export interface Db {
  /** Runs one statement and returns its rows. */
  query<Row = Record<string, unknown>>(sql: string, values?: unknown[]): Promise<Row[]>;
  /** Runs several statements that all succeed, or all are undone. */
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

function connect(): Db {
  const url = new URL(env("DATABASE_URL"));
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  url.searchParams.delete("sslmode"); // the setting below decides
  const pool = new Pool({
    connectionString: url.toString(),
    // Supabase signs its certificate itself, so the line is encrypted but not verified.
    ssl: local ? false : { rejectUnauthorized: false },
    max: Number(process.env["DATABASE_POOL_SIZE"] ?? 5),
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  });

  // A connection the database closes while idle is replaced next time; without this it would
  // stop the server.
  pool.on("error", (error) => console.error("Database connection lost:", error.message));

  const run = (runner: Pool | PoolClient): Db["query"] => {
    return async <Row>(sql: string, values: unknown[] = []) =>
      (await runner.query(sql, values)).rows as Row[];
  };

  return {
    query: run(pool),
    async transaction(work) {
      const client = await pool.connect();
      const tx: Db = { query: run(client), transaction: (inner) => inner(tx) };
      try {
        await client.query("begin");
        const result = await work(tx);
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

// Kept on globalThis so that reloading during development does not open new connections.
const store = globalThis as unknown as { sehshaDb?: Db };

export const db = (): Db => (store.sehshaDb ??= connect());

/** For a change or delete that must hit a row: when nothing matches, `missing` is the answer. */
export async function changeOne(sql: string, values: unknown[], missing: string) {
  const rows = await db().query(`${sql} returning 1`, values);
  if (!rows.length) fail(missing);
}

/** The tests put an in-memory database here. */
export const setTestDb = (testDb: Db) => {
  store.sehshaDb = testDb;
};
