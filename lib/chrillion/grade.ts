import type { Db } from "../db";
import { findAnswer, normalize } from "./match";
import { isTierKey, tierInfo, UNLISTED_TIER, MAX_ANSWER_CHARS, SLOT_COUNT, type TierKey } from "./game";
import { defaultJudge, JUDGE_DEADLINE_MS, type JudgeFn, type Verdict } from "./judge";
import type { Prompt } from "./prompts";
import type { SlotResult, Source } from "./types";

export type GradePrompt = Pick<Prompt, "id" | "text" | "detail" | "answers">;

export interface Graded {
  /** Index (0-2) of the slot that counted, or -1. */
  countedIndex: number;
  answer: string | null;
  tier: TierKey | null;
  points: number;
  depth: number;
  source: Source | null;
  slots: SlotResult[];
}

/** Trim, cut each answer to 60 characters and pad to 3 slots. */
export function cleanInputs(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : [];
  const out: string[] = [];
  for (let i = 0; i < SLOT_COUNT; i++) {
    const v = typeof list[i] === "string" ? (list[i] as string) : "";
    out.push(v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, MAX_ANSWER_CHARS).trim());
  }
  return out;
}

/** Depth for an unlisted valid answer: the rarest listed Deep Freeze answer on that prompt. */
export function unlistedDepth(answers: GradePrompt["answers"]): number {
  let d = 0;
  for (const r of answers) if (r[1] === UNLISTED_TIER) d = Math.max(d, Number(r[3]) || 0);
  return d;
}

/**
 * Read a cached judge verdict, or ask the judge and store the verdict. Returns null when the judge could not decide
 * (error, throw, timeout, no key). Those unchecked results are never stored.
 */
export async function judgeCached(db: Db, prompt: GradePrompt, text: string, judge: JudgeFn, signal?: AbortSignal): Promise<Verdict | null> {
  const norm = normalize(text);
  if (!norm) return { valid: false, canonical: null };
  const hit = await db.query<{ valid: boolean; canonical: string | null }>(
    `SELECT valid, canonical FROM chrillion_judgements WHERE prompt_id = $1 AND norm = $2`,
    [prompt.id, norm],
  );
  if (hit.length) return { valid: hit[0].valid, canonical: hit[0].canonical };
  let verdict: Verdict | null = null;
  try {
    verdict = await judge(prompt, text, signal);
  } catch {
    verdict = null;
  }
  // A verdict that arrives after the deadline is dropped, so the guest's score never depends on it.
  if (!verdict || signal?.aborted) return null;
  await db.query(
    `INSERT INTO chrillion_judgements (prompt_id, norm, valid, canonical) VALUES ($1, $2, $3, $4) ON CONFLICT (prompt_id, norm) DO NOTHING`,
    [prompt.id, norm, verdict.valid, verdict.canonical],
  );
  return verdict;
}

function listed(row: GradePrompt["answers"][number], source: Source): { answer: string; tier: TierKey; depth: number; source: Source } {
  const tierKey = String(row[1]);
  return { answer: String(row[0]), tier: isTierKey(tierKey) ? tierKey : "slush", depth: Number(row[3]) || 0, source };
}

/**
 * Grade up to 3 ordered answers on the server. The first box that counts wins, in box order.
 * 1. A match against the frozen list counts at that row's tier.
 * 2. Otherwise the judge decides. An alias counts as its list row. A valid unlisted answer scores Deep Freeze. An invalid box is skipped.
 * 3. If the judge cannot decide (no key, error, timeout), the box is "unchecked". It counts as Deep Freeze, the same as an accepted
 *    unlisted answer, so a judge outage never tells a guest their answer was wrong. Unchecked results are not cached.
 * All off-list boxes are judged in parallel under one deadline, so the request never waits longer than `deadlineMs` for the judge.
 */
export async function gradePrompt(
  db: Db,
  prompt: GradePrompt,
  rawInputs: unknown,
  judge: JudgeFn = defaultJudge(),
  deadlineMs: number = JUDGE_DEADLINE_MS,
): Promise<Graded> {
  const inputs = cleanInputs(rawInputs);
  const rows = inputs.map((t) => (t ? findAnswer(prompt.answers, t) : null));
  // Boxes after the first list match are never used, so they are not judged.
  const firstListed = rows.findIndex((r) => r);
  const upto = firstListed === -1 ? inputs.length : firstListed;
  const controller = new AbortController();
  let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    deadlineTimer = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, deadlineMs);
  });
  const verdicts: Promise<Verdict | null>[] = inputs.map((text, i) =>
    text && !rows[i] && i < upto
      ? Promise.race([judgeCached(db, prompt, text, judge, controller.signal).catch(() => null), deadline])
      : Promise.resolve(null),
  );
  const settled = await Promise.all(verdicts);
  // Stop the timer once every box is settled, so it does not hold the request.
  clearTimeout(deadlineTimer);

  const slots: SlotResult[] = [];
  let found: ReturnType<typeof listed> | null = null;
  let countedIndex = -1;
  for (let i = 0; i < inputs.length; i++) {
    const text = inputs[i];
    if (!text) {
      slots.push({ text, status: "empty" });
      continue;
    }
    if (found) {
      slots.push({ text, status: "unused" });
      continue;
    }
    const row = rows[i];
    if (row) {
      found = listed(row, "list");
    } else {
      const verdict = settled[i];
      if (!verdict) {
        found = { answer: text, tier: UNLISTED_TIER, depth: unlistedDepth(prompt.answers), source: "unchecked" };
      } else if (verdict.valid) {
        const alias = verdict.canonical ? findAnswer(prompt.answers, verdict.canonical) : null;
        found = alias ? listed(alias, "alias") : { answer: text, tier: UNLISTED_TIER, depth: unlistedDepth(prompt.answers), source: "unlisted" };
      }
    }
    if (found) {
      countedIndex = i;
      slots.push({ text, status: "counted" });
    } else {
      slots.push({ text, status: "skipped" });
    }
  }
  if (!found) return { countedIndex: -1, answer: null, tier: null, points: 0, depth: 0, source: null, slots };
  return { countedIndex, answer: found.answer, tier: found.tier, points: tierInfo(found.tier).points, depth: found.depth, source: found.source, slots };
}
