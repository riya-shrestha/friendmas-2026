import { describe, it, expect, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import type { Db } from "@/lib/db";
import { ensureSchema, resetSchemaCacheForTests } from "@/lib/chrillion/schema";
import { getBoard, getResults, getState, isTestName, joinPlayer, parseRunParam, PlayError, startPrompt, submitAnswer, testRunId } from "@/lib/chrillion/play";
import { mockJudge } from "@/lib/chrillion/judge";
import { PROMPTS } from "@/lib/chrillion/prompts";

async function makeDb(): Promise<Db> {
  const pg = new PGlite();
  const db: Db = { query: async (text, params = []) => (await pg.query(text, params as never[])).rows as never };
  resetSchemaCacheForTests();
  await ensureSchema(db);
  return db;
}

const pick = (promptIdx: number, tier: string) => String(PROMPTS[promptIdx].answers.find((r) => r[1] === tier)![0]);

/** Join and play all 7 prompts with one answer per prompt. */
async function playGame(db: Db, name: string, tiers: string[]): Promise<number> {
  const id = await joinPlayer(db, null, name);
  for (let i = 0; i < 7; i++) {
    await submitAnswer(db, id, i, tiers[i] ? [pick(i, tiers[i])] : [""], mockJudge);
    if (i < 6) await startPrompt(db, id);
  }
  return id;
}

const SLUSH = Array(7).fill("slush");
const FLAKE = Array(7).fill("snowflake");
const ICICLE = Array(7).fill("icicle");

let db: Db;
beforeEach(async () => {
  db = await makeDb();
});

describe("chrillion one play per guest", () => {
  it("returns the same player for a guest who already has one", async () => {
    const id = await joinPlayer(db, null, "Aria");
    expect(await joinPlayer(db, id, "Mallory")).toBe(id);
    const rows = await db.query(`SELECT 1 FROM chrillion_players`);
    expect(rows).toHaveLength(1);
  });

  it("refuses an empty name", async () => {
    await expect(joinPlayer(db, null, "   ")).rejects.toBeInstanceOf(PlayError);
  });

  it("refuses a repeat, an out-of-order prompt and a prompt after the 7th", async () => {
    const id = await joinPlayer(db, null, "Aria");
    await submitAnswer(db, id, 0, [pick(0, "slush")], mockJudge);
    await expect(submitAnswer(db, id, 0, [pick(0, "snowflake")], mockJudge)).rejects.toMatchObject({ status: 409 });
    await expect(submitAnswer(db, id, 2, ["Elf"], mockJudge)).rejects.toMatchObject({ status: 409 });
    for (let i = 1; i < 7; i++) await submitAnswer(db, id, i, [pick(i, "slush")], mockJudge);
    await expect(submitAnswer(db, id, 6, ["Elf"], mockJudge)).rejects.toMatchObject({ status: 409 });
    await expect(submitAnswer(db, id, 7, ["Elf"], mockJudge)).rejects.toMatchObject({ status: 400 });
    const st = await getState(db, id);
    expect(st.phase).toBe("done");
    expect(st.total).toBe(70);
  });

  it("keeps the timer state: answering after join, between after an answer", async () => {
    const id = await joinPlayer(db, null, "Aria");
    expect((await getState(db, id)).phase).toBe("answering");
    await submitAnswer(db, id, 0, [], mockJudge);
    expect((await getState(db, id)).phase).toBe("between");
    await startPrompt(db, id);
    expect((await getState(db, id)).phase).toBe("answering");
  });
});

describe("chrillion results and board", () => {
  it("shows no result until the 7th answer", async () => {
    const id = await joinPlayer(db, null, "Aria");
    expect(await getResults(db, id)).toBeNull();
  });

  it("ranks players and computes the percentages", async () => {
    const a = await playGame(db, "Aria", ["slush", "snowball", "icicle", "deep_freeze", "snowflake", "", ""]);
    const alone = await getResults(db, a);
    expect(alone!.me.total).toBe(285);
    expect(alone!.me.higherThanPct).toBeNull();
    const b = await playGame(db, "Ben", ICICLE);
    const c = await playGame(db, "Cleo", SLUSH);
    const res = await getResults(db, a);
    expect(res!.me.higherThanPct).toBe(50);
    expect(res!.board.count).toBe(3);
    expect(res!.board.top3.map((p) => [p.name, p.total])).toEqual([
      ["Ben", 420],
      ["Aria", 285],
      ["Cleo", 70],
    ]);
    expect(res!.answers[0].higherThanPct).toBe(0); // ties with Cleo, below Ben
    expect(res!.answers[3].higherThanPct).toBe(100);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });
});

describe("chrillion per-answer percents", () => {
  it("compares on points only: the same tier is a tie, whatever the hidden depth", async () => {
    // Two different slush answers can have different hidden depth. Both score 10, so neither is higher.
    const slushes = PROMPTS.map((p) => p.answers.filter((r) => r[1] === "slush"));
    expect(slushes.every((r) => r.length >= 2)).toBe(true);
    const play = async (name: string, k: number) => {
      const id = await joinPlayer(db, null, name);
      for (let i = 0; i < 7; i++) {
        await submitAnswer(db, id, i, [String(slushes[i][k][0])], mockJudge);
        if (i < 6) await startPrompt(db, id);
      }
      return id;
    };
    const a = await play("Aria", 1);
    await play("Ben", 0);
    const res = await getResults(db, a);
    expect(res!.answers.every((x) => x.higherThanPct === 0)).toBe(true);
  });

  it("leaves players who have not finished out of the pool", async () => {
    const a = await playGame(db, "Aria", SLUSH);
    const half = await joinPlayer(db, null, "Half");
    await submitAnswer(db, half, 0, [""], mockJudge); // 0 points on prompt 1, still playing
    const alone = await getResults(db, a);
    expect(alone!.answers[0].higherThanPct).toBeNull();
    expect(alone!.me.higherThanPct).toBeNull();
    await playGame(db, "Ben", ICICLE);
    const res = await getResults(db, a);
    expect(res!.answers[0].higherThanPct).toBe(0);
  });
});

describe("chrillion test guests stay out of tonight's numbers", () => {
  it("recognises the prefix", () => {
    expect(isTestName("__e2e-abc-Aria")).toBe(true);
    expect(isTestName("Aria")).toBe(false);
    expect(isTestName("a__e2e")).toBe(false);
  });

  it("leaves __e2e players out of the count, distribution, top 3 and every percentile", async () => {
    const real1 = await playGame(db, "Real One", SLUSH);
    const real2 = await playGame(db, "Real Two", ICICLE);
    const test = await playGame(db, "__e2e-run1-Aria", FLAKE);
    await playGame(db, "__e2e-run1-Ben", FLAKE);

    const board = await getBoard(db);
    expect(board.count).toBe(2);
    expect(board.top3.map((p) => p.name)).toEqual(["Real Two", "Real One"]);
    expect(board.buckets.reduce((s, b) => s + b.count, 0)).toBe(2);
    expect(board.buckets[6].count).toBe(0);
    expect(board.median).toBe(245);

    const r1 = await getResults(db, real1);
    expect(r1!.me.higherThanPct).toBe(0);
    expect(r1!.answers.every((a) => a.higherThanPct === 0)).toBe(true);
    expect(r1!.board.count).toBe(2);
    const r2 = await getResults(db, real2);
    expect(r2!.me.higherThanPct).toBe(100);
    expect(r2!.answers.every((a) => a.higherThanPct === 100)).toBe(true);
    expect(r2!.me.rank).toBe(1);

    // A test guest sees only the guests of their own run, never the real players.
    const rt = await getResults(db, test);
    expect(rt!.me.total).toBe(700);
    expect(rt!.me.name).toBe("__e2e-run1-Aria");
    expect(rt!.me.higherThanPct).toBe(0);
    expect(rt!.me.rank).toBe(1);
    expect(rt!.answers.every((a) => a.higherThanPct === 0)).toBe(true);
    expect(rt!.board.count).toBe(2);
    expect(rt!.board.top3.map((p) => p.name)).toEqual(["__e2e-run1-Aria", "__e2e-run1-Ben"]);
  });

  it("shows an empty board when only test guests have played", async () => {
    await playGame(db, "__e2e-x-A", SLUSH);
    const board = await getBoard(db);
    expect(board.count).toBe(0);
    expect(board.top3).toEqual([]);
  });
});

describe("chrillion run-scoped test pools", () => {
  it("parses run ids from names and query values", () => {
    expect(testRunId("__e2e-ab12cd-Aria")).toBe("ab12cd");
    expect(testRunId("__e2e-abc-Aria")).toBeNull();
    expect(testRunId("__e2e-ABCD-Aria")).toBeNull();
    expect(testRunId("Aria")).toBeNull();
    expect(parseRunParam(null)).toBeNull();
    expect(parseRunParam("ab12cd")).toBe("ab12cd");
    expect(() => parseRunParam("a")).toThrow(PlayError);
    expect(() => parseRunParam("x'; drop")).toThrow(PlayError);
    expect(() => parseRunParam("a".repeat(17))).toThrow(PlayError);
  });

  it("real players never see any test player in any number", async () => {
    const real = await playGame(db, "Real", SLUSH);
    await playGame(db, "__e2e-run1-Aria", FLAKE);
    await playGame(db, "__e2e-run2-Ben", FLAKE);
    const r = await getResults(db, real);
    expect(r!.board.count).toBe(1);
    expect(r!.me.higherThanPct).toBeNull();
    expect(r!.answers.every((a) => a.higherThanPct === null)).toBe(true);
    expect(r!.board.top3.map((p) => p.name)).toEqual(["Real"]);
    expect((await getBoard(db)).count).toBe(1);
  });

  it("a test player sees only the finished players of the same run", async () => {
    await playGame(db, "Real", FLAKE);
    const a = await playGame(db, "__e2e-run1-Aria", ICICLE);
    await playGame(db, "__e2e-run1-Ben", SLUSH);
    await playGame(db, "__e2e-run1-Cleo", FLAKE);
    const r = await getResults(db, a);
    expect(r!.board.count).toBe(3);
    expect(r!.board.top3.map((p) => p.name)).toEqual(["__e2e-run1-Cleo", "__e2e-run1-Aria", "__e2e-run1-Ben"]);
    expect(r!.board.buckets.reduce((s, b) => s + b.count, 0)).toBe(3);
    expect(r!.me.rank).toBe(2);
    expect(r!.me.higherThanPct).toBe(50);
    expect(r!.answers.every((x) => x.higherThanPct === 50)).toBe(true);
  });

  it("two runs do not mix, and an unfinished run guest is not counted", async () => {
    const a = await playGame(db, "__e2e-run1-Aria", ICICLE);
    const b = await playGame(db, "__e2e-run2-Ben", SLUSH);
    await joinPlayer(db, null, "__e2e-run1-Ghost");
    const ra = await getResults(db, a);
    const rb = await getResults(db, b);
    expect(ra!.board.count).toBe(1);
    expect(ra!.me.higherThanPct).toBeNull();
    expect(rb!.board.count).toBe(1);
    expect(rb!.board.top3.map((p) => p.name)).toEqual(["__e2e-run2-Ben"]);
    expect((await getBoard(db, "run1")).top3.map((p) => p.name)).toEqual(["__e2e-run1-Aria"]);
    expect((await getBoard(db, "run2")).count).toBe(1);
    expect((await getBoard(db, "run3")).count).toBe(0);
    expect((await getBoard(db)).count).toBe(0);
  });
});

describe("chrillion schema", () => {
  it("can be created twice and by two callers at once", async () => {
    const pg = new PGlite();
    const fresh: Db = { query: async (text, params = []) => (await pg.query(text, params as never[])).rows as never };
    resetSchemaCacheForTests();
    await Promise.all([ensureSchema(fresh), ensureSchema(fresh)]);
    resetSchemaCacheForTests();
    await ensureSchema(fresh);
    expect(await fresh.query(`SELECT 1 FROM chrillion_players`)).toEqual([]);
  });
});
