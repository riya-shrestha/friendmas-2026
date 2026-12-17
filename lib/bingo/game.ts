import crypto from "crypto";
import type { Db } from "../db";

export const FREE = 12;
export const TOTAL_SQUARES = 24; // excluding the free center

export const LINES: number[][] = [
  ...[0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => r * 5 + c)),
  ...[0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((r) => r * 5 + c)),
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

export type Tier = "E" | "M" | "H";
export type Status = "lobby" | "open" | "closed";

export type Game = {
  status: Status;
  mix_easy: number;
  mix_medium: number;
  mix_hard: number;
  max_per_person: number;
};

export type Player = {
  id: number;
  email: string;
  name: string;
  qr_token: string;
  short_code: string;
  dealt: boolean;
  created_at: Date | string;
};

export type Square = {
  position: number;
  prompt_id: number | null;
  text: string | null;
  tier: Tier | null;
  filled_by: number | null;
  filler_name: string | null;
  filled_at: Date | string | null;
};

export class GameError extends Error {}

// ---------- helpers ----------

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

export function generateShortCode(): string {
  let s = "";
  for (let i = 0; i < 5; i++) s += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return s;
}

export function generateToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function shuffle<T>(input: T[]): T[] {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function toDate(v: Date | string | null): Date | null {
  if (v === null || v === undefined) return null;
  return v instanceof Date ? v : new Date(v);
}

function isUniqueViolation(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "23505";
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ---------- game settings ----------

export async function getGame(db: Db): Promise<Game> {
  const rows = await db.query<Game>(
    `SELECT status, mix_easy, mix_medium, mix_hard, max_per_person FROM bingo_game WHERE id = 1`,
  );
  return rows[0];
}

export async function setStatus(db: Db, status: Status) {
  if (!["lobby", "open", "closed"].includes(status)) throw new GameError("Unknown status");
  await db.query(`UPDATE bingo_game SET status = $1 WHERE id = 1`, [status]);
}

export async function updateSettings(
  db: Db,
  s: { mix_easy: number; mix_medium: number; mix_hard: number; max_per_person: number },
) {
  const vals = [s.mix_easy, s.mix_medium, s.mix_hard, s.max_per_person];
  if (vals.some((v) => !Number.isInteger(v) || v < 0)) throw new GameError("Use whole numbers.");
  if (s.mix_easy + s.mix_medium + s.mix_hard !== TOTAL_SQUARES)
    throw new GameError(`Easy + medium + hard must add up to ${TOTAL_SQUARES}.`);
  if (s.max_per_person < 1 || s.max_per_person > 3)
    throw new GameError("Max squares per person must be 1, 2, or 3.");
  await db.query(
    `UPDATE bingo_game SET mix_easy = $1, mix_medium = $2, mix_hard = $3, max_per_person = $4 WHERE id = 1`,
    vals,
  );
}

// ---------- players ----------

export async function getPlayerById(db: Db, id: number): Promise<Player | null> {
  const rows = await db.query<Player>(`SELECT * FROM bingo_players WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function getPlayerByToken(db: Db, token: string): Promise<Player | null> {
  if (!token || token.length > 100) return null;
  const rows = await db.query<Player>(`SELECT * FROM bingo_players WHERE qr_token = $1`, [token]);
  return rows[0] ?? null;
}

export async function getPlayerByCode(db: Db, code: string): Promise<Player | null> {
  const c = normalizeCode(code);
  if (c.length !== 5) return null;
  const rows = await db.query<Player>(`SELECT * FROM bingo_players WHERE short_code = $1`, [c]);
  return rows[0] ?? null;
}

export async function joinPlayer(
  db: Db,
  rawEmail: string,
  rawName: string,
): Promise<{ player: Player; created: boolean }> {
  const email = normalizeEmail(rawEmail);
  const name = rawName.trim().replace(/\s+/g, " ");
  if (!validateEmail(email)) throw new GameError("Enter a valid email address.");

  const existing = await db.query<Player>(`SELECT * FROM bingo_players WHERE email = $1`, [email]);
  if (existing[0]) {
    await tryDeal(db, existing[0]);
    return { player: existing[0], created: false };
  }

  if (name.length < 1) throw new GameError("Enter your name.");
  if (name.length > 30) throw new GameError("Keep your name under 30 characters.");

  let player: Player | null = null;
  for (let attempt = 0; attempt < 8 && !player; attempt++) {
    try {
      const rows = await db.query<Player>(
        `INSERT INTO bingo_players (email, name, qr_token, short_code)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO NOTHING
         RETURNING *`,
        [email, name, generateToken(), generateShortCode()],
      );
      if (rows[0]) player = rows[0];
      else {
        // Someone signed in with this email at the same instant.
        const again = await db.query<Player>(`SELECT * FROM bingo_players WHERE email = $1`, [email]);
        if (again[0]) return { player: again[0], created: false };
      }
    } catch (e) {
      if (!isUniqueViolation(e)) throw e; // code collision: try a new code
    }
  }
  if (!player) throw new GameError("Couldn't create your player. Try again.");
  await tryDeal(db, player);
  return { player, created: true };
}

// ---------- boards ----------

async function pickPrompts(db: Db, game: Game): Promise<number[]> {
  const prompts = await db.query<{ id: number; tier: Tier }>(
    `SELECT id, tier FROM bingo_prompts WHERE active = true`,
  );
  const byTier: Record<Tier, number[]> = { E: [], M: [], H: [] };
  for (const p of prompts) byTier[p.tier as Tier]?.push(p.id);
  const E = shuffle(byTier.E);
  const M = shuffle(byTier.M);
  const H = shuffle(byTier.H);
  const chosen = [...E.slice(0, game.mix_easy), ...M.slice(0, game.mix_medium), ...H.slice(0, game.mix_hard)];
  // If a tier runs short, top up from whatever else is left.
  const leftovers = shuffle([...E.slice(game.mix_easy), ...M.slice(game.mix_medium), ...H.slice(game.mix_hard)]);
  while (chosen.length < TOTAL_SQUARES && leftovers.length) chosen.push(leftovers.pop()!);
  if (chosen.length < TOTAL_SQUARES)
    throw new GameError(`The host needs to add more prompts (at least ${TOTAL_SQUARES} active).`);
  return shuffle(chosen.slice(0, TOTAL_SQUARES));
}

/** Deals a board for the player if they don't have one yet. Safe to call repeatedly or concurrently. */
export async function dealBoard(db: Db, playerId: number): Promise<void> {
  const game = await getGame(db);
  const picks = await pickPrompts(db, game);
  const claimed = await db.query(`UPDATE bingo_players SET dealt = true WHERE id = $1 AND dealt = false RETURNING id`, [
    playerId,
  ]);
  if (!claimed.length) return;
  try {
    const positions = Array.from({ length: 25 }, (_, i) => i).filter((p) => p !== FREE);
    const params: unknown[] = [playerId];
    const values: string[] = [`($1, ${FREE}, NULL)`];
    positions.forEach((pos, i) => {
      params.push(pos, picks[i]);
      values.push(`($1, $${params.length - 1}, $${params.length})`);
    });
    await db.query(`INSERT INTO bingo_squares (player_id, position, prompt_id) VALUES ${values.join(", ")}`, params);
  } catch (e) {
    await db.query(`DELETE FROM bingo_squares WHERE player_id = $1`, [playerId]);
    await db.query(`UPDATE bingo_players SET dealt = false WHERE id = $1`, [playerId]);
    throw e;
  }
}

/** Deals if needed, but never throws for a missing prompt pool (the board page explains that case). */
async function tryDeal(db: Db, player: Player) {
  if (player.dealt) return;
  try {
    await dealBoard(db, player.id);
    player.dealt = true;
  } catch (e) {
    if (!(e instanceof GameError)) throw e;
  }
}

export async function getBoard(db: Db, playerId: number): Promise<Square[]> {
  return db.query<Square>(
    `SELECT s.position, s.prompt_id, pr.text, pr.tier, s.filled_by, f.name AS filler_name, s.filled_at
     FROM bingo_squares s
     LEFT JOIN bingo_prompts pr ON pr.id = s.prompt_id
     LEFT JOIN bingo_players f ON f.id = s.filled_by
     WHERE s.player_id = $1
     ORDER BY s.position`,
    [playerId],
  );
}

export type Progress = {
  squares: number; // filled, excluding free center
  lines: number;
  bingoAt: Date | null;
  blackoutAt: Date | null;
  lastFillAt: Date | null;
};

/** Everything is derived from the squares themselves, so undo and concurrent fills can never leave stale progress. */
export function computeProgress(rows: { position: number; filled_at: Date | string | null }[]): Progress {
  const filled = new Map<number, Date | null>();
  filled.set(FREE, null);
  let squares = 0;
  let lastFillAt: Date | null = null;
  for (const r of rows) {
    const t = toDate(r.filled_at);
    if (r.position !== FREE && t) {
      filled.set(r.position, t);
      squares++;
      if (!lastFillAt || t > lastFillAt) lastFillAt = t;
    }
  }
  let lines = 0;
  let bingoAt: Date | null = null;
  for (const line of LINES) {
    if (!line.every((p) => filled.has(p))) continue;
    lines++;
    let lineTime: Date | null = null;
    for (const p of line) {
      const t = filled.get(p) ?? null;
      if (t && (!lineTime || t > lineTime)) lineTime = t;
    }
    if (lineTime && (!bingoAt || lineTime < bingoAt)) bingoAt = lineTime;
  }
  const blackoutAt = squares === TOTAL_SQUARES ? lastFillAt : null;
  return { squares, lines, bingoAt, blackoutAt, lastFillAt };
}

// ---------- filling squares ----------

export type FillResult =
  | { ok: true; linesBefore: number; linesAfter: number; blackout: boolean }
  | { ok: false; reason: "closed" | "self" | "bad-square" | "taken" | "cap" | "no-board" | "retry"; detail?: string };

export async function fillSquare(db: Db, ownerId: number, fillerId: number, position: number): Promise<FillResult> {
  const game = await getGame(db);
  if (game.status !== "open") return { ok: false, reason: "closed" };
  if (ownerId === fillerId) return { ok: false, reason: "self" };
  if (!Number.isInteger(position) || position < 0 || position > 24 || position === FREE)
    return { ok: false, reason: "bad-square" };

  const before = computeProgress(await getBoard(db, ownerId));
  const cap = game.max_per_person;

  let updated: unknown[] = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      updated = await db.query(
        `UPDATE bingo_squares s
         SET filled_by = $2, fill_slot = x.slot, filled_at = now()
         FROM (
           SELECT g AS slot FROM generate_series(1, $4::int) AS g
           WHERE g NOT IN (SELECT fill_slot FROM bingo_squares WHERE player_id = $1 AND filled_by = $2)
           ORDER BY g LIMIT 1
         ) x
         WHERE s.player_id = $1
           AND s.position = $3
           AND s.position <> ${FREE}
           AND s.filled_by IS NULL
           AND (SELECT count(*) FROM bingo_squares WHERE player_id = $1 AND filled_by = $2) < $4
         RETURNING s.position`,
        [ownerId, fillerId, position, cap],
      );
      break;
    } catch (e) {
      // Two simultaneous scans of the same person grabbed the same slot; retry picks the next one.
      if (!isUniqueViolation(e)) throw e;
    }
  }

  if (!updated.length) {
    const rows = await db.query<{ filled_by: number | null; name: string | null }>(
      `SELECT s.filled_by, p.name FROM bingo_squares s LEFT JOIN bingo_players p ON p.id = s.filled_by
       WHERE s.player_id = $1 AND s.position = $2`,
      [ownerId, position],
    );
    if (!rows[0]) return { ok: false, reason: "no-board" };
    if (rows[0].filled_by !== null) return { ok: false, reason: "taken", detail: rows[0].name ?? undefined };
    const used = await db.query<{ n: number | string }>(
      `SELECT count(*) AS n FROM bingo_squares WHERE player_id = $1 AND filled_by = $2`,
      [ownerId, fillerId],
    );
    if (Number(used[0].n) >= cap) return { ok: false, reason: "cap" };
    return { ok: false, reason: "retry" };
  }

  const after = computeProgress(await getBoard(db, ownerId));
  return {
    ok: true,
    linesBefore: before.lines,
    linesAfter: after.lines,
    blackout: after.squares === TOTAL_SQUARES && before.squares < TOTAL_SQUARES,
  };
}

export async function unfillSquare(db: Db, ownerId: number, position: number, opts: { asHost?: boolean } = {}) {
  if (!opts.asHost) {
    const game = await getGame(db);
    if (game.status !== "open") throw new GameError("The game isn't open right now.");
  }
  await db.query(
    `UPDATE bingo_squares SET filled_by = NULL, fill_slot = NULL, filled_at = NULL
     WHERE player_id = $1 AND position = $2 AND filled_by IS NOT NULL`,
    [ownerId, position],
  );
}

/** How many squares this person has already filled on the owner's board. */
export async function fillsBy(db: Db, ownerId: number, fillerId: number): Promise<number> {
  const rows = await db.query<{ n: number | string }>(
    `SELECT count(*) AS n FROM bingo_squares WHERE player_id = $1 AND filled_by = $2`,
    [ownerId, fillerId],
  );
  return Number(rows[0].n);
}

// ---------- typed-code rate limit ----------

export async function codeAttemptsAllowed(db: Db, playerId: number): Promise<boolean> {
  const rows = await db.query<{ n: number | string }>(
    `SELECT count(*) AS n FROM bingo_code_attempts WHERE player_id = $1 AND at > now() - interval '1 minute'`,
    [playerId],
  );
  return Number(rows[0].n) < 10;
}

export async function recordFailedCode(db: Db, playerId: number) {
  await db.query(`INSERT INTO bingo_code_attempts (player_id) VALUES ($1)`, [playerId]);
  await db.query(`DELETE FROM bingo_code_attempts WHERE at < now() - interval '10 minutes'`);
}

// ---------- leaderboard ----------

export type Standing = { id: number; name: string } & Progress;

export async function getStandings(db: Db): Promise<Standing[]> {
  const rows = await db.query<{ id: number; name: string; position: number | null; filled_at: Date | string | null }>(
    `SELECT p.id, p.name, s.position, s.filled_at
     FROM bingo_players p LEFT JOIN bingo_squares s ON s.player_id = p.id
     ORDER BY p.id`,
  );
  const byPlayer = new Map<number, { name: string; rows: { position: number; filled_at: Date | string | null }[] }>();
  for (const r of rows) {
    if (!byPlayer.has(r.id)) byPlayer.set(r.id, { name: r.name, rows: [] });
    if (r.position !== null) byPlayer.get(r.id)!.rows.push({ position: r.position, filled_at: r.filled_at });
  }
  return [...byPlayer.entries()].map(([id, v]) => ({ id, name: v.name, ...computeProgress(v.rows) }));
}

export function rankings(standings: Standing[]) {
  const t = (d: Date | null) => (d ? d.getTime() : Infinity);
  const bingo = standings.filter((s) => s.bingoAt).sort((a, b) => t(a.bingoAt) - t(b.bingoAt));
  const blackout = standings.filter((s) => s.blackoutAt).sort((a, b) => t(a.blackoutAt) - t(b.blackoutAt));
  // Most squares; ties go to whoever got there first.
  const squares = [...standings].sort((a, b) => b.squares - a.squares || t(a.lastFillAt) - t(b.lastFillAt) || a.id - b.id);
  return { bingo, blackout, squares };
}

// ---------- host tools ----------

export type PromptRow = { id: number; text: string; tier: Tier; active: boolean; uses: number | string };

export async function listPrompts(db: Db): Promise<PromptRow[]> {
  return db.query<PromptRow>(
    `SELECT pr.id, pr.text, pr.tier, pr.active, count(s.prompt_id) AS uses
     FROM bingo_prompts pr LEFT JOIN bingo_squares s ON s.prompt_id = pr.id
     GROUP BY pr.id
     ORDER BY CASE pr.tier WHEN 'E' THEN 0 WHEN 'M' THEN 1 ELSE 2 END, pr.id`,
  );
}

export function parsePromptLines(raw: string, defaultTier: Tier): { text: string; tier: Tier }[] {
  const out: { text: string; tier: Tier }[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim().replace(/^[-*•]\s*/, "");
    if (!trimmed) continue;
    const m = trimmed.match(/^(E|M|H|easy|medium|hard)\s*[:\-–]\s*(.+)$/i);
    let tier = defaultTier;
    let text = trimmed;
    if (m) {
      tier = m[1][0].toUpperCase() as Tier;
      text = m[2].trim();
    }
    if (text.length > 120) throw new GameError(`Prompt too long (120 characters max): "${text.slice(0, 40)}…"`);
    out.push({ text, tier });
  }
  return out;
}

export async function addPrompts(db: Db, raw: string, defaultTier: Tier): Promise<{ added: number; skipped: number }> {
  const parsed = parsePromptLines(raw, defaultTier);
  const existing = await db.query<{ text: string }>(`SELECT text FROM bingo_prompts`);
  const seen = new Set(existing.map((e) => e.text.trim().toLowerCase()));
  let added = 0;
  let skipped = 0;
  for (const p of parsed) {
    const key = p.text.toLowerCase();
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);
    await db.query(`INSERT INTO bingo_prompts (text, tier) VALUES ($1, $2)`, [p.text, p.tier]);
    added++;
  }
  return { added, skipped };
}

export async function updatePrompt(db: Db, id: number, text: string, tier: Tier, active: boolean) {
  const t = text.trim();
  if (!t) throw new GameError("Prompt text can't be empty.");
  if (t.length > 120) throw new GameError("Keep prompts under 120 characters.");
  if (!["E", "M", "H"].includes(tier)) throw new GameError("Pick a tier.");
  await db.query(`UPDATE bingo_prompts SET text = $2, tier = $3, active = $4 WHERE id = $1`, [id, t, tier, active]);
}

/** Deletes a prompt that's on nobody's board; otherwise turns it off for future boards. */
export async function deletePrompt(db: Db, id: number): Promise<"deleted" | "deactivated"> {
  const used = await db.query<{ n: number | string }>(`SELECT count(*) AS n FROM bingo_squares WHERE prompt_id = $1`, [id]);
  if (Number(used[0].n) > 0) {
    await db.query(`UPDATE bingo_prompts SET active = false WHERE id = $1`, [id]);
    return "deactivated";
  }
  await db.query(`DELETE FROM bingo_prompts WHERE id = $1`, [id]);
  return "deleted";
}

export async function totalFills(db: Db): Promise<number> {
  const rows = await db.query<{ n: number | string }>(`SELECT count(*) AS n FROM bingo_squares WHERE filled_by IS NOT NULL`);
  return Number(rows[0].n);
}

/** Re-deals every board with the current prompts and mix. Only allowed before anyone has filled a square. */
export async function redealAll(db: Db): Promise<number> {
  if ((await totalFills(db)) > 0) throw new GameError("Boards can only be re-dealt before anyone has filled a square.");
  await pickPrompts(db, await getGame(db)); // fail early if the pool is too small
  await db.query(`DELETE FROM bingo_squares`);
  await db.query(`UPDATE bingo_players SET dealt = false`);
  const players = await db.query<{ id: number }>(`SELECT id FROM bingo_players ORDER BY id`);
  for (const p of players) await dealBoard(db, p.id);
  return players.length;
}

/** Deals boards for anyone who joined while there weren't enough prompts. */
export async function dealMissing(db: Db): Promise<number> {
  const players = await db.query<{ id: number }>(`SELECT id FROM bingo_players WHERE dealt = false ORDER BY id`);
  for (const p of players) await dealBoard(db, p.id);
  return players.length;
}

export async function resetGame(db: Db) {
  await db.query(`DELETE FROM bingo_code_attempts`);
  await db.query(`DELETE FROM bingo_squares`);
  await db.query(`DELETE FROM bingo_players`);
  await db.query(`UPDATE bingo_game SET status = 'lobby' WHERE id = 1`);
}

export type PlayerRow = { id: number; name: string; email: string; short_code: string; dealt: boolean; created_at: Date | string };

export async function listPlayers(db: Db): Promise<PlayerRow[]> {
  return db.query<PlayerRow>(`SELECT id, name, email, short_code, dealt, created_at FROM bingo_players ORDER BY name`);
}

export type FillRow = {
  owner_id: number;
  owner_name: string;
  position: number;
  filler_name: string;
  text: string;
  filled_at: Date | string;
};

export async function recentFills(db: Db, limit = 60): Promise<FillRow[]> {
  return db.query<FillRow>(
    `SELECT s.player_id AS owner_id, o.name AS owner_name, s.position, f.name AS filler_name, pr.text, s.filled_at
     FROM bingo_squares s
     JOIN bingo_players o ON o.id = s.player_id
     JOIN bingo_players f ON f.id = s.filled_by
     JOIN bingo_prompts pr ON pr.id = s.prompt_id
     WHERE s.filled_by IS NOT NULL
     ORDER BY s.filled_at DESC
     LIMIT $1`,
    [limit],
  );
}

export async function activeTierCounts(db: Db): Promise<Record<Tier, number>> {
  const rows = await db.query<{ tier: Tier; n: number | string }>(
    `SELECT tier, count(*) AS n FROM bingo_prompts WHERE active = true GROUP BY tier`,
  );
  const out: Record<Tier, number> = { E: 0, M: 0, H: 0 };
  for (const r of rows) out[r.tier as Tier] = Number(r.n);
  return out;
}
