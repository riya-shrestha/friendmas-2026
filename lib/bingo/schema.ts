import type { Db } from "../db";

export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS bingo_game (
    id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby','open','closed')),
    mix_easy int NOT NULL DEFAULT 9 CHECK (mix_easy BETWEEN 0 AND 24),
    mix_medium int NOT NULL DEFAULT 11 CHECK (mix_medium BETWEEN 0 AND 24),
    mix_hard int NOT NULL DEFAULT 4 CHECK (mix_hard BETWEEN 0 AND 24),
    max_per_person int NOT NULL DEFAULT 2 CHECK (max_per_person BETWEEN 1 AND 3),
    seeded boolean NOT NULL DEFAULT false
  )`,
  `INSERT INTO bingo_game (id) VALUES (1) ON CONFLICT (id) DO NOTHING`,
  `CREATE TABLE IF NOT EXISTS bingo_prompts (
    id serial PRIMARY KEY,
    text text NOT NULL,
    tier char(1) NOT NULL CHECK (tier IN ('E','M','H')),
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS bingo_players (
    id serial PRIMARY KEY,
    email text NOT NULL UNIQUE,
    name text NOT NULL,
    qr_token text NOT NULL UNIQUE,
    short_code text NOT NULL UNIQUE,
    dealt boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  // One row per square on each player's board. Position 12 is the free center.
  // The UNIQUE (player_id, filled_by, fill_slot) constraint, with fill_slot limited
  // to 1..3, makes it impossible at the database level for one person to fill more
  // squares on a board than there are slots.
  `CREATE TABLE IF NOT EXISTS bingo_squares (
    player_id int NOT NULL REFERENCES bingo_players(id),
    position int NOT NULL CHECK (position BETWEEN 0 AND 24),
    prompt_id int REFERENCES bingo_prompts(id),
    filled_by int REFERENCES bingo_players(id),
    fill_slot int CHECK (fill_slot BETWEEN 1 AND 3),
    filled_at timestamptz,
    PRIMARY KEY (player_id, position),
    UNIQUE (player_id, filled_by, fill_slot),
    CHECK (filled_by IS NULL OR filled_by <> player_id),
    CHECK ((filled_by IS NULL) = (fill_slot IS NULL)),
    CHECK ((filled_by IS NULL) = (filled_at IS NULL)),
    CHECK ((position = 12) = (prompt_id IS NULL)),
    CHECK (position <> 12 OR filled_by IS NULL)
  )`,
  `CREATE INDEX IF NOT EXISTS bingo_squares_filled_by_idx ON bingo_squares (filled_by)`,
  `CREATE TABLE IF NOT EXISTS bingo_code_attempts (
    player_id int NOT NULL,
    at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS bingo_code_attempts_idx ON bingo_code_attempts (player_id, at)`,
];

export const DEFAULT_PROMPTS: [string, "E" | "M" | "H"][] = [
  ["Already hit the photobooth", "E"],
  ["Asks for extra spicy and means it", "E"],
  ["Puts in contacts every morning", "E"],
  ["Survived their 27th birthday", "E"],
  ["Three drinks deep (and counting)", "E"],
  ["Got a passport stamp this year", "E"],
  ["Eggnog hater", "E"],
  ["In-N-Out supremacist", "E"],
  ["Said 'let's circle back' this week", "E"],
  ["Has already watched a Christmas movie this month", "E"],
  ["Has taken a Waymo this month", "E"],
  ["Asks AI before they Google", "E"],
  ["Has a group chat with 50+ unread messages", "E"],
  ["Went to college with Riya and Adi", "M"],
  ["Someone who worked with Adi", "M"],
  ["Cat parent (pics required)", "M"],
  ["Born outside the US (ask where)", "M"],
  ["Team fake tree", "M"],
  ["Has already been to Vice City", "M"],
  ["Went to college back East", "M"],
  ["Has letters after their name", "M"],
  ["Will defend their favorite anime", "M"],
  ["Works (or worked) in healthcare", "M"],
  ["Your hobby twin", "M"],
  ["Has worked at a startup that no longer exists", "M"],
  ['Has a side project they\'ll "launch soon"', "M"],
  ["Plant parent with a 1-year streak", "M"],
  ["Has been to Outside Lands", "M"],
  ["Has lived in SF 5+ years", "M"],
  ["Has moved apartments this year", "M"],
  ["Has run a half marathon or longer", "M"],
  ["Flew in from LA for this", "H"],
  ["December baby", "H"],
  ["Valorant main (ask their rank)", "H"],
  ["Has played an instrument on stage", "H"],
  ["Has met a celebrity (proof required)", "H"],
  ["Has gone viral online", "H"],
];

let ready: Promise<void> | null = null;

async function runSchema(db: Db) {
  for (const stmt of SCHEMA) await db.query(stmt);
  // Seed the default prompts exactly once, even if several servers start at the same time.
  const claimed = await db.query(`UPDATE bingo_game SET seeded = true WHERE id = 1 AND seeded = false RETURNING id`);
  if (claimed.length) {
    const params: unknown[] = [];
    const values = DEFAULT_PROMPTS.map(([text, tier], i) => {
      params.push(text, tier);
      return `($${i * 2 + 1}, $${i * 2 + 2})`;
    });
    await db.query(`INSERT INTO bingo_prompts (text, tier) VALUES ${values.join(", ")}`, params);
  }
}

export function ensureSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = runSchema(db).catch(async () => {
      // Two cold starts creating tables at the same moment can collide; one retry settles it.
      await new Promise((r) => setTimeout(r, 400));
      await runSchema(db);
    });
    ready.catch(() => {
      ready = null;
    });
  }
  return ready;
}

export function resetSchemaCacheForTests() {
  ready = null;
}
