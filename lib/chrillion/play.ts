import type { Db } from "../db";
import { DEFAULT_ROUND_SECONDS, PROMPT_COUNT, isTierKey, type TierKey } from "./game";
import { gradePrompt, cleanInputs } from "./grade";
import type { JudgeFn } from "./judge";
import { PROMPTS, promptLine } from "./prompts";
import { bucketIndex, distribution, higherThanPct, median, rankPlayers } from "./stats";
import type { AnswerOut, BoardOut, PromptInfo, ResultsOut, SlotResult, Source, StateOut } from "./types";

export class PlayError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export const PROMPT_INFOS: PromptInfo[] = PROMPTS.map((p) => ({ id: p.id, line: promptLine(p), ...(p.detail ? { detail: p.detail } : {}) }));

/** Round length in ms. CHRILLION_ROUND_SECONDS shortens it for tests. */
export function roundMs(): number {
  const n = Number(process.env.CHRILLION_ROUND_SECONDS);
  return (Number.isFinite(n) && n >= 2 && n <= 600 ? n : DEFAULT_ROUND_SECONDS) * 1000;
}

/**
 * Test guests (the E2E run on the live site) have names that start with "__e2e". They play normally but never count in tonight's numbers.
 * A test guest named "__e2e-<runid>-<name>" sees shared numbers over the finished guests of the same run only, so the guests of one run form their own small party.
 */
export const TEST_NAME_PREFIX = "__e2e";
export const isTestName = (name: string): boolean => name.startsWith(TEST_NAME_PREFIX);
// SQL twin of isTestName. left() avoids LIKE, where "_" is a wildcard.
const REAL_PLAYER_SQL = `left(p.name, ${TEST_NAME_PREFIX.length}) <> '${TEST_NAME_PREFIX}'`;

export const RUN_ID_RE = /^[a-z0-9]{4,16}$/;
/** The run id in a name like "__e2e-<runid>-<name>", or null. */
export function testRunId(name: string): string | null {
  const m = /^__e2e-([a-z0-9]{4,16})-/.exec(name);
  return m ? m[1] : null;
}
/** Which finished guests a view counts. `run` is a test run id (only that run's guests). Without it, real guests only, plus `includeId` (a test guest with no valid run id sees their own result among them). */
export interface Pool {
  run?: string | null;
  includeId?: number | null;
}
/** SQL condition over p.name and p.id for a pool. Its parameters start at $`first`. */
function poolSql(pool: Pool, first: number): { sql: string; params: unknown[] } {
  if (pool.run) return { sql: `left(p.name, char_length($${first}::text)) = $${first}::text`, params: [`${TEST_NAME_PREFIX}-${pool.run}-`] };
  return { sql: `(${REAL_PLAYER_SQL} OR p.id = $${first})`, params: [pool.includeId ?? 0] };
}
/** Validate a run id from a query string. Returns null for none, throws for a bad one. */
export function parseRunParam(raw: string | null): string | null {
  if (raw === null || raw === "") return null;
  if (!RUN_ID_RE.test(raw)) throw new PlayError("That run id is not valid.", 400);
  return raw;
}

export function cleanName(raw: unknown): string {
  const s = typeof raw === "string" ? raw : "";
  return s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 24).trim();
}

interface AnswerRow {
  prompt_idx: number;
  prompt_id: string;
  tier: string | null;
  points: number;
  depth: number;
  answer: string | null;
  counted_index: number;
  source: string | null;
  slots: SlotResult[] | string;
}

function toAnswer(r: AnswerRow): AnswerOut {
  const slots = typeof r.slots === "string" ? (JSON.parse(r.slots) as SlotResult[]) : r.slots;
  return {
    index: r.prompt_idx,
    promptId: r.prompt_id,
    tier: isTierKey(r.tier) ? r.tier : null,
    points: r.points,
    answer: r.answer,
    countedIndex: r.counted_index,
    source: (r.source as Source | null) ?? null,
    slots,
  };
}

const ANSWER_COLS = `prompt_idx, prompt_id, tier, points, depth, answer, counted_index, source, slots`;

async function myAnswers(db: Db, playerId: number): Promise<AnswerOut[]> {
  const rows = await db.query<AnswerRow>(`SELECT ${ANSWER_COLS} FROM chrillion_answers WHERE player_id = $1 ORDER BY prompt_idx`, [playerId]);
  return rows.map(toAnswer);
}

export async function getPlayer(db: Db, id: number) {
  const rows = await db.query<{ id: number; name: string; elapsed_ms: number | null; finished: boolean }>(
    `SELECT id, name, (EXTRACT(EPOCH FROM (now() - prompt_started_at)) * 1000)::float8 AS elapsed_ms, (finished_at IS NOT NULL) AS finished
     FROM chrillion_players WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

/** Create the guest's one player row. A guest with a valid cookie gets the existing player back, whatever name is sent. */
export async function joinPlayer(db: Db, existingId: number | null, rawName: unknown): Promise<number> {
  if (existingId && (await getPlayer(db, existingId))) return existingId;
  const name = cleanName(rawName);
  if (!name) throw new PlayError("Type a name to start.", 400);
  const rows = await db.query<{ id: number }>(`INSERT INTO chrillion_players (name, prompt_started_at) VALUES ($1, now()) RETURNING id`, [name]);
  return rows[0].id;
}

export async function getState(db: Db, playerId: number | null): Promise<StateOut> {
  const base = { prompts: PROMPT_INFOS, durationMs: roundMs() };
  const player = playerId ? await getPlayer(db, playerId) : null;
  if (!player) return { ...base, player: null, phase: "join", index: 0, remainingMs: null, total: 0, answers: [] };
  const answers = await myAnswers(db, player.id);
  const total = answers.reduce((s, a) => s + a.points, 0);
  const common = { ...base, player: { id: player.id, name: player.name }, index: answers.length, total, answers };
  if (answers.length >= PROMPT_COUNT) return { ...common, phase: "done", remainingMs: null };
  if (player.elapsed_ms === null) return { ...common, phase: "between", remainingMs: null };
  return { ...common, phase: "answering", remainingMs: Math.max(0, Math.round(base.durationMs - player.elapsed_ms)) };
}

/** Start the timer for the next prompt. Does nothing if a prompt is already running. */
export async function startPrompt(db: Db, playerId: number): Promise<void> {
  await db.query(
    `UPDATE chrillion_players SET prompt_started_at = now()
     WHERE id = $1 AND prompt_started_at IS NULL AND finished_at IS NULL`,
    [playerId],
  );
}

export async function submitAnswer(
  db: Db,
  playerId: number,
  index: unknown,
  inputs: unknown,
  judge?: JudgeFn,
): Promise<{ answer: AnswerOut; total: number; done: boolean }> {
  if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= PROMPT_COUNT) throw new PlayError("That prompt does not exist.", 400);
  const player = await getPlayer(db, playerId);
  if (!player) throw new PlayError("Start the game first.", 401);
  const done = await myAnswers(db, playerId);
  if (done.length >= PROMPT_COUNT || index < done.length) throw new PlayError("You already answered that prompt.", 409);
  if (index > done.length) throw new PlayError("Answer the prompts in order.", 409);

  const prompt = PROMPTS[index];
  const g = await gradePrompt(db, prompt, cleanInputs(inputs), judge);
  const inserted = await db.query(
    `INSERT INTO chrillion_answers (player_id, prompt_idx, prompt_id, tier, points, depth, answer, counted_index, source, slots)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
     ON CONFLICT (player_id, prompt_idx) DO NOTHING RETURNING prompt_idx`,
    [playerId, index, prompt.id, g.tier, g.points, g.depth, g.answer, g.countedIndex, g.source, JSON.stringify(g.slots)],
  );
  if (!inserted.length) throw new PlayError("You already answered that prompt.", 409);
  if (index === PROMPT_COUNT - 1) {
    await db.query(`UPDATE chrillion_players SET finished_at = now(), prompt_started_at = NULL WHERE id = $1 AND finished_at IS NULL`, [playerId]);
  } else {
    await db.query(`UPDATE chrillion_players SET prompt_started_at = NULL WHERE id = $1`, [playerId]);
  }
  const all = await myAnswers(db, playerId);
  return { answer: all[index], total: all.reduce((s, a) => s + a.points, 0), done: all.length >= PROMPT_COUNT };
}

interface FinishedRow {
  id: number;
  name: string;
  total: number;
  depth: number;
}

/** Finished players in a pool. Real guests by default. */
async function finishedPlayers(db: Db, pool: Pool = {}): Promise<FinishedRow[]> {
  const w = poolSql(pool, 1);
  return db.query<FinishedRow>(
    `SELECT p.id, p.name, COALESCE(SUM(a.points), 0)::int AS total, COALESCE(SUM(a.depth), 0)::float8 AS depth
     FROM chrillion_players p JOIN chrillion_answers a ON a.player_id = p.id
     WHERE p.finished_at IS NOT NULL AND ${w.sql} GROUP BY p.id, p.name`,
    w.params,
  );
}

function boardFrom(finished: FinishedRow[], tiersByPlayer: Map<number, (TierKey | null)[]>): BoardOut {
  const ranked = rankPlayers(finished);
  return {
    count: finished.length,
    top3: ranked.slice(0, 3).map((p) => ({ rank: p.rank, id: p.id, name: p.name, total: p.total, tiers: tiersByPlayer.get(p.id) ?? Array(PROMPT_COUNT).fill(null) })),
    buckets: distribution(finished.map((f) => f.total)),
    median: median(finished.map((f) => f.total)),
  };
}

async function tiersFor(db: Db, ids: number[]): Promise<Map<number, (TierKey | null)[]>> {
  const map = new Map<number, (TierKey | null)[]>();
  if (!ids.length) return map;
  const rows = await db.query<{ player_id: number; prompt_idx: number; tier: string | null }>(
    `SELECT player_id, prompt_idx, tier FROM chrillion_answers WHERE player_id IN (${ids.map((_, i) => `$${i + 1}`).join(", ")})`,
    ids,
  );
  for (const id of ids) map.set(id, Array(PROMPT_COUNT).fill(null));
  for (const r of rows) map.get(r.player_id)![r.prompt_idx] = isTierKey(r.tier) ? r.tier : null;
  return map;
}

/** Live board for the TV page and the results screens. Shows names, totals and tiers. Never answer text. `run` shows one test run's guests instead of the real ones. */
export async function getBoard(db: Db, run: string | null = null): Promise<BoardOut> {
  return boardForPool(db, { run });
}

async function boardForPool(db: Db, pool: Pool): Promise<BoardOut> {
  const finished = await finishedPlayers(db, pool);
  const top = rankPlayers(finished).slice(0, 3);
  return boardFrom(finished, await tiersFor(db, top.map((t) => t.id)));
}

/** Results for a guest who finished. Returns null until the 7th answer is in. */
export async function getResults(db: Db, playerId: number): Promise<ResultsOut | null> {
  const player = await getPlayer(db, playerId);
  if (!player || !player.finished) return null;
  const mine = await myAnswers(db, playerId);
  // A real guest sees real guests only. A test guest named __e2e-<runid>-<name> sees only the guests of that run.
  const run = testRunId(player.name);
  const pool: Pool = run ? { run } : { includeId: playerId };
  const finished = await finishedPlayers(db, pool);
  const me = rankPlayers(finished).find((p) => p.id === playerId);
  if (!me) return null;
  const others = finished.filter((p) => p.id !== playerId);
  // Per-answer percents use the same guests as the player count, without this guest.
  const w = poolSql(pool, 2);
  const everyone = await db.query<{ prompt_idx: number; points: number }>(
    `SELECT a.prompt_idx, a.points FROM chrillion_answers a JOIN chrillion_players p ON p.id = a.player_id
     WHERE p.finished_at IS NOT NULL AND ${w.sql} AND a.player_id <> $1`,
    [playerId, ...w.params],
  );
  // An answer is higher only on points. The same tier is a tie, so it does not count as higher.
  const answers = mine.map((a) => {
    const rest = everyone.filter((e) => e.prompt_idx === a.index).map((e) => [e.points] as const);
    return { ...a, higherThanPct: higherThanPct([a.points], rest) };
  });
  const board = await boardForPool(db, pool);
  return {
    me: { id: me.id, name: me.name, total: me.total, rank: me.rank, higherThanPct: higherThanPct([me.total, me.depth], others.map((o) => [o.total, o.depth] as const)) },
    answers,
    board,
  };
}

export { bucketIndex };
