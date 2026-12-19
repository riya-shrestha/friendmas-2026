import type { Db } from "../db";

export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS chrillion_players (
    id serial PRIMARY KEY,
    name text NOT NULL,
    prompt_started_at timestamptz,
    finished_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  // One row per prompt a guest has answered. The primary key makes a second answer to the same prompt impossible.
  `CREATE TABLE IF NOT EXISTS chrillion_answers (
    player_id int NOT NULL REFERENCES chrillion_players(id),
    prompt_idx int NOT NULL CHECK (prompt_idx BETWEEN 0 AND 6),
    prompt_id text NOT NULL,
    tier text,
    points int NOT NULL DEFAULT 0,
    depth double precision NOT NULL DEFAULT 0,
    answer text,
    counted_index int NOT NULL DEFAULT -1,
    source text,
    slots jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (player_id, prompt_idx)
  )`,
  // Every verdict from the live judge, so one answer is never judged twice.
  `CREATE TABLE IF NOT EXISTS chrillion_judgements (
    prompt_id text NOT NULL,
    norm text NOT NULL,
    valid boolean NOT NULL,
    canonical text,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (prompt_id, norm)
  )`,
  `CREATE INDEX IF NOT EXISTS chrillion_players_finished_idx ON chrillion_players (finished_at)`,
];

let ready: Promise<void> | null = null;

async function runSchema(db: Db) {
  for (const stmt of SCHEMA) await db.query(stmt);
}

/**
 * Create the tables if they are missing. Every statement is IF NOT EXISTS, so running it twice is safe.
 * Two cold starts that create the tables at the same moment can make Postgres raise a duplicate-name error for one of them.
 * That caller waits a random moment and runs the statements again, which then find the tables and do nothing.
 * The cache below only skips repeat work inside one instance. No game state lives in memory.
 */
async function runWithRetry(db: Db) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await runSchema(db);
    } catch (e) {
      if (attempt >= 3) throw e;
      await new Promise((r) => setTimeout(r, 150 + Math.random() * 350));
    }
  }
}

export function ensureSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = runWithRetry(db);
    ready.catch(() => {
      ready = null;
    });
  }
  return ready;
}

export function resetSchemaCacheForTests() {
  ready = null;
}
