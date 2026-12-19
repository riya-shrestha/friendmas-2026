import { describe, it, expect, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import type { Db } from "@/lib/db";
import { ensureSchema, resetSchemaCacheForTests } from "@/lib/chrillion/schema";
import { gradePrompt, cleanInputs } from "@/lib/chrillion/grade";
import { mockJudge, type JudgeFn } from "@/lib/chrillion/judge";
import { PROMPTS } from "@/lib/chrillion/prompts";

async function makeDb(): Promise<Db> {
  const pg = new PGlite();
  const db: Db = { query: async (text, params = []) => (await pg.query(text, params as never[])).rows as never };
  resetSchemaCacheForTests();
  await ensureSchema(db);
  return db;
}

const movie = PROMPTS.find((p) => p.id === "xmas_movie")!;
const rowOf = (tier: string) => movie.answers.find((r) => r[1] === tier)!;

/** A judge that counts its calls and answers from a script. */
function countingJudge(reply: (text: string) => { valid: boolean; canonical: string | null } | null) {
  const calls: string[] = [];
  const judge: JudgeFn = async (_p, text) => {
    calls.push(text);
    return reply(text);
  };
  return { judge, calls };
}

let db: Db;
beforeEach(async () => {
  db = await makeDb();
});

describe("chrillion grading", () => {
  it("scores a list match at that row's tier without calling the judge", async () => {
    const { judge, calls } = countingJudge(() => null);
    const row = rowOf("slush");
    const g = await gradePrompt(db, movie, [row[0]], judge);
    expect(g.tier).toBe("slush");
    expect(g.points).toBe(10);
    expect(g.source).toBe("list");
    expect(g.countedIndex).toBe(0);
    expect(calls).toHaveLength(0);
  });

  it("scores one answer in every tier", async () => {
    for (const [tier, pts] of [["slush", 10], ["snowball", 30], ["icicle", 60], ["deep_freeze", 85], ["snowflake", 100]] as const) {
      const g = await gradePrompt(db, movie, [rowOf(tier)[0]], mockJudge);
      expect([g.tier, g.points]).toEqual([tier, pts]);
    }
  });

  it("counts an alias that the judge maps to a list row at that row's tier", async () => {
    const target = rowOf("snowball");
    const { judge, calls } = countingJudge(() => ({ valid: true, canonical: String(target[0]) }));
    const g = await gradePrompt(db, movie, ["a nickname the list does not know qzx"], judge);
    expect(calls).toHaveLength(1);
    expect(g.tier).toBe("snowball");
    expect(g.source).toBe("alias");
    expect(g.answer).toBe(target[0]);
  });

  it("scores a valid unlisted answer as Deep Freeze", async () => {
    const g = await gradePrompt(db, movie, ["Spiced pear compote"], mockJudge);
    expect(g.tier).toBe("deep_freeze");
    expect(g.points).toBe(85);
    expect(g.source).toBe("unlisted");
    expect(g.answer).toBe("Spiced pear compote");
  });

  it("asks the judge once per prompt and answer, then reads the cache", async () => {
    const { judge, calls } = countingJudge(() => ({ valid: true, canonical: null }));
    await gradePrompt(db, movie, ["Moonlit Sleigh Rodeo"], judge);
    await gradePrompt(db, movie, ["the moonlit sleigh rodeo!"], judge);
    await gradePrompt(db, movie, ["  MOONLIT SLEIGH RODEO "], judge);
    expect(calls).toHaveLength(1);
    const rows = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM chrillion_judgements`);
    expect(rows[0].n).toBe(1);
    // The same text on another prompt is judged again.
    const other = PROMPTS.find((p) => p.id === "xmas_song")!;
    await gradePrompt(db, other, ["Moonlit Sleigh Rodeo"], judge);
    expect(calls).toHaveLength(2);
  });

  it("caches an invalid verdict too", async () => {
    const { judge, calls } = countingJudge(() => ({ valid: false, canonical: null }));
    await gradePrompt(db, movie, ["my birthday"], judge);
    const g = await gradePrompt(db, movie, ["my birthday"], judge);
    expect(calls).toHaveLength(1);
    expect(g.points).toBe(0);
  });

  it("tries the next backup when the first answer is invalid", async () => {
    const row = rowOf("icicle");
    const g = await gradePrompt(db, movie, ["invalid answer one", row[0]], mockJudge);
    expect(g.countedIndex).toBe(1);
    expect(g.tier).toBe("icicle");
    expect(g.slots.map((s) => s.status)).toEqual(["skipped", "counted", "empty"]);
  });

  it("marks later answers unused once one counts", async () => {
    const g = await gradePrompt(db, movie, [rowOf("slush")[0], rowOf("snowflake")[0], "x"], mockJudge);
    expect(g.tier).toBe("slush");
    expect(g.slots.map((s) => s.status)).toEqual(["counted", "unused", "unused"]);
  });

  it("scores 0 when all answers are invalid", async () => {
    const g = await gradePrompt(db, movie, ["this is invalid", "invalid ".repeat(10)], mockJudge);
    expect(g).toMatchObject({ tier: null, points: 0, countedIndex: -1, answer: null });
  });

  it("scores 0 on a timeout with nothing typed, and never calls the judge", async () => {
    const { judge, calls } = countingJudge(() => ({ valid: true, canonical: null }));
    const g = await gradePrompt(db, movie, ["", "", ""], judge);
    expect(g.points).toBe(0);
    expect(g.tier).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("scores 0 and does not crash when the judge cannot decide (no key, error)", async () => {
    const g = await gradePrompt(db, movie, ["Spiced pear compote"], async () => null);
    expect(g.points).toBe(0);
    const rows = await db.query(`SELECT 1 FROM chrillion_judgements`);
    expect(rows).toHaveLength(0);
  });

  it("falls back to the next backup when the judge is down but a later answer is listed", async () => {
    const g = await gradePrompt(db, movie, ["Spiced pear compote", rowOf("slush")[0]], async () => null);
    expect(g.countedIndex).toBe(1);
    expect(g.tier).toBe("slush");
  });

  it("cuts each answer to 60 characters and ignores extra slots", () => {
    const out = cleanInputs(["x".repeat(100), "b", "c", "d"]);
    expect(out).toHaveLength(3);
    expect(out[0]).toHaveLength(60);
    expect(cleanInputs("nope")).toEqual(["", "", ""]);
  });
});

describe("chrillion mock judge", () => {
  it("is valid unless the text contains invalid", async () => {
    expect(await mockJudge(movie, "Anything")).toEqual({ valid: true, canonical: null });
    expect((await mockJudge(movie, "so INVALID"))?.valid).toBe(false);
  });
});

describe("chrillion live judge without a key", () => {
  it("returns null instead of throwing", async () => {
    const { callLiveJudge } = await import("@/lib/chrillion/judge");
    const saved = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      expect((await callLiveJudge(movie, "Moonlit Sleigh Rodeo")).verdict).toBeNull();
    } finally {
      if (saved) process.env.ANTHROPIC_API_KEY = saved;
    }
  });
});
