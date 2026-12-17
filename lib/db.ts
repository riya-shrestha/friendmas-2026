import { neon } from "@neondatabase/serverless";

// Minimal query interface so the game logic can run against Neon in production
// and PGlite (in-memory Postgres) in tests and local previews.
export type Db = {
  query: <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;
};

let cached: Db | null = null;

export function getDb(): Db {
  if (cached) return cached;

  if (process.env.LOCAL_PGLITE === "1" && process.env.NODE_ENV !== "production") {
    const g = globalThis as unknown as { __pglite?: Promise<{ query: (t: string, p: unknown[]) => Promise<{ rows: unknown[] }> }> };
    const get = () =>
      (g.__pglite ??= import("@electric-sql/pglite").then((m) => new m.PGlite(process.env.LOCAL_PGLITE_DIR) as never));
    cached = { query: async <T,>(text: string, params: unknown[] = []) => (await (await get()).query(text, params)).rows as T[] };
    return cached;
  }

  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    throw new Error(
      "No database configured. Connect a Neon database to this Vercel project (Storage tab) so DATABASE_URL is set.",
    );
  }
  const sql = neon(url);
  cached = {
    query: async <T,>(text: string, params: unknown[] = []) =>
      (await sql.query(text, params as never[])) as unknown as T[],
  };
  return cached;
}
