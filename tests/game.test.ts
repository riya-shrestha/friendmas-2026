import { describe, it, expect, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import type { Db } from "@/lib/db";
import { ensureSchema, resetSchemaCacheForTests, DEFAULT_PROMPTS } from "@/lib/bingo/schema";
import {
  joinPlayer,
  getBoard,
  fillSquare,
  unfillSquare,
  setStatus,
  updateSettings,
  computeProgress,
  getStandings,
  rankings,
  addPrompts,
  redealAll,
  getPlayerByCode,
  deletePrompt,
  listPrompts,
  resetGame,
  FREE,
  LINES,
  GameError,
} from "@/lib/bingo/game";

async function makeDb(): Promise<Db> {
  const pg = new PGlite();
  const db: Db = { query: async (text, params = []) => (await pg.query(text, params as never[])).rows as never };
  resetSchemaCacheForTests();
  await ensureSchema(db);
  return db;
}

let db: Db;
beforeEach(async () => {
  db = await makeDb();
});

async function players(n: number) {
  const out = [];
  for (let i = 0; i < n; i++) out.push((await joinPlayer(db, `p${i}@test.com`, `Player ${i}`)).player);
  return out;
}

describe("setup", () => {
  it("seeds the 37 default prompts once", async () => {
    resetSchemaCacheForTests();
    await ensureSchema(db); // second run must not duplicate
    const rows = await db.query<{ n: string }>(`SELECT count(*) AS n FROM bingo_prompts`);
    expect(Number(rows[0].n)).toBe(DEFAULT_PROMPTS.length);
  });
});

describe("joining", () => {
  it("normalizes email and returns the same player on re-join, keeping the first name", async () => {
    const a = await joinPlayer(db, "  Maya@Gmail.com ", "Maya");
    const b = await joinPlayer(db, "maya@gmail.com", "Someone Else");
    expect(a.created).toBe(true);
    expect(b.created).toBe(false);
    expect(b.player.id).toBe(a.player.id);
    expect(b.player.name).toBe("Maya");
  });

  it("rejects bad emails and empty names", async () => {
    await expect(joinPlayer(db, "nope", "X")).rejects.toThrow(GameError);
    await expect(joinPlayer(db, "a@b.com", "   ")).rejects.toThrow(GameError);
  });

  it("gives each player a unique 5-character code without confusable characters", async () => {
    const ps = await players(30);
    const codes = new Set(ps.map((p) => p.short_code));
    expect(codes.size).toBe(30);
    for (const c of codes) expect(c).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{5}$/);
    const found = await getPlayerByCode(db, ` ${ps[3].short_code.toLowerCase()} `);
    expect(found?.id).toBe(ps[3].id);
  });
});

describe("board dealing", () => {
  it("deals 24 distinct prompts plus a free center, following the 9/11/4 mix", async () => {
    const [p] = await players(1);
    const board = await getBoard(db, p.id);
    expect(board).toHaveLength(25);
    const free = board.find((s) => s.position === FREE)!;
    expect(free.prompt_id).toBeNull();
    const prompts = board.filter((s) => s.position !== FREE);
    expect(new Set(prompts.map((s) => s.prompt_id)).size).toBe(24);
    const tiers = { E: 0, M: 0, H: 0 } as Record<string, number>;
    for (const s of prompts) tiers[s.tier!]++;
    expect(tiers).toEqual({ E: 9, M: 11, H: 4 });
  });

  it("gives different players different boards", async () => {
    const [a, b] = await players(2);
    const sig = async (id: number) => (await getBoard(db, id)).map((s) => s.prompt_id).join(",");
    expect(await sig(a.id)).not.toBe(await sig(b.id));
  });

  it("does not double-deal when join is called twice at once", async () => {
    await Promise.all([joinPlayer(db, "x@y.com", "X"), joinPlayer(db, "x@y.com", "X")]);
    const rows = await db.query<{ n: string }>(`SELECT count(*) AS n FROM bingo_squares`);
    expect(Number(rows[0].n)).toBe(25);
  });

  it("re-deals with newly added prompts before the game starts, but not after a fill", async () => {
    const [a, b] = await players(2);
    const res = await addPrompts(db, "H: Speaks 3+ languages\nH: Has been to Burning Man\nEggnog hater", "M");
    expect(res).toEqual({ added: 2, skipped: 1 });
    expect(await redealAll(db)).toBe(2);
    expect(await getBoard(db, a.id)).toHaveLength(25);
    await setStatus(db, "open");
    const pos = (await getBoard(db, a.id)).find((s) => s.position !== FREE)!.position;
    expect((await fillSquare(db, a.id, b.id, pos)).ok).toBe(true);
    await expect(redealAll(db)).rejects.toThrow(GameError);
  });
});

describe("filling squares", () => {
  it("blocks fills unless the game is open", async () => {
    const [a, b] = await players(2);
    expect(await fillSquare(db, a.id, b.id, 0)).toMatchObject({ ok: false, reason: "closed" });
    await setStatus(db, "closed");
    expect(await fillSquare(db, a.id, b.id, 0)).toMatchObject({ ok: false, reason: "closed" });
  });

  it("blocks scanning yourself, the free square, and taken squares", async () => {
    const [a, b, c] = await players(3);
    await setStatus(db, "open");
    expect(await fillSquare(db, a.id, a.id, 0)).toMatchObject({ ok: false, reason: "self" });
    expect(await fillSquare(db, a.id, b.id, FREE)).toMatchObject({ ok: false, reason: "bad-square" });
    expect((await fillSquare(db, a.id, b.id, 0)).ok).toBe(true);
    expect(await fillSquare(db, a.id, c.id, 0)).toMatchObject({ ok: false, reason: "taken", detail: b.name });
  });

  it("enforces max 2 squares per person per board", async () => {
    const [a, b] = await players(2);
    await setStatus(db, "open");
    expect((await fillSquare(db, a.id, b.id, 0)).ok).toBe(true);
    expect((await fillSquare(db, a.id, b.id, 1)).ok).toBe(true);
    expect(await fillSquare(db, a.id, b.id, 2)).toMatchObject({ ok: false, reason: "cap" });
  });

  it("enforces the cap even under simultaneous scans", async () => {
    const [a, b] = await players(2);
    await setStatus(db, "open");
    const results = await Promise.all([0, 1, 2, 3, 4, 5].map((pos) => fillSquare(db, a.id, b.id, pos)));
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    const rows = await db.query<{ n: string }>(
      `SELECT count(*) AS n FROM bingo_squares WHERE player_id = $1 AND filled_by = $2`,
      [a.id, b.id],
    );
    expect(Number(rows[0].n)).toBe(2);
  });

  it("lets only one person win a race for the same square", async () => {
    const [a, b, c, d] = await players(4);
    await setStatus(db, "open");
    const results = await Promise.all([b, c, d].map((p) => fillSquare(db, a.id, p.id, 7)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("frees a slot on undo", async () => {
    const [a, b] = await players(2);
    await setStatus(db, "open");
    await fillSquare(db, a.id, b.id, 0);
    await fillSquare(db, a.id, b.id, 1);
    await unfillSquare(db, a.id, 0);
    expect((await fillSquare(db, a.id, b.id, 2)).ok).toBe(true);
  });

  it("respects a lowered cap mid-game and a raised one", async () => {
    const [a, b] = await players(2);
    await setStatus(db, "open");
    await fillSquare(db, a.id, b.id, 0);
    await updateSettings(db, { mix_easy: 9, mix_medium: 11, mix_hard: 4, max_per_person: 1 });
    expect(await fillSquare(db, a.id, b.id, 1)).toMatchObject({ ok: false, reason: "cap" });
    await updateSettings(db, { mix_easy: 9, mix_medium: 11, mix_hard: 4, max_per_person: 3 });
    expect((await fillSquare(db, a.id, b.id, 1)).ok).toBe(true);
    expect((await fillSquare(db, a.id, b.id, 2)).ok).toBe(true);
    expect(await fillSquare(db, a.id, b.id, 3)).toMatchObject({ ok: false, reason: "cap" });
  });

  it("rejects bad settings", async () => {
    await expect(updateSettings(db, { mix_easy: 10, mix_medium: 10, mix_hard: 10, max_per_person: 2 })).rejects.toThrow(GameError);
    await expect(updateSettings(db, { mix_easy: 9, mix_medium: 11, mix_hard: 4, max_per_person: 4 })).rejects.toThrow(GameError);
  });

  it("database refuses a self-fill even if app checks were bypassed", async () => {
    const [a] = await players(1);
    await expect(
      db.query(`UPDATE bingo_squares SET filled_by = $1, fill_slot = 1, filled_at = now() WHERE player_id = $1 AND position = 0`, [a.id]),
    ).rejects.toThrow();
  });
});

describe("bingo detection", () => {
  it("detects a row, a diagonal through the free square, and blackout", async () => {
    const t = (s: number) => new Date(2026, 11, 18, 20, 0, s);
    const row = [0, 1, 2, 3, 4].map((p, i) => ({ position: p, filled_at: t(i) }));
    expect(computeProgress(row)).toMatchObject({ squares: 5, lines: 1 });
    expect(computeProgress(row).bingoAt).toEqual(t(4));

    const diag = [0, 6, 18, 24].map((p, i) => ({ position: p, filled_at: t(i) }));
    expect(computeProgress(diag).lines).toBe(1);

    const all = Array.from({ length: 25 }, (_, p) => ({ position: p, filled_at: p === FREE ? null : t(p) }));
    const prog = computeProgress(all);
    expect(prog.squares).toBe(24);
    expect(prog.lines).toBe(12);
    expect(prog.blackoutAt).toEqual(t(24));
  });

  it("reports a new bingo from fillSquare", async () => {
    const ps = await players(4);
    const [a] = ps;
    await setStatus(db, "open");
    const fillers = [ps[1], ps[1], ps[2], ps[2], ps[3]];
    let last;
    for (let i = 0; i < 5; i++) last = await fillSquare(db, a.id, fillers[i].id, i);
    expect(last).toMatchObject({ ok: true, linesBefore: 0, linesAfter: 1 });
  });
});

describe("prompts admin", () => {
  it("deactivates a prompt that's on a board instead of deleting it", async () => {
    await players(1);
    const prompts = await listPrompts(db);
    const used = prompts.find((p) => Number(p.uses) > 0)!;
    expect(await deletePrompt(db, used.id)).toBe("deactivated");
    await addPrompts(db, "E: Brand new prompt", "E");
    const fresh = (await listPrompts(db)).find((p) => p.text === "Brand new prompt")!;
    expect(await deletePrompt(db, fresh.id)).toBe("deleted");
  });
});

describe("full party simulation", () => {
  it("20 guests scan randomly until nothing more can be filled; all rules hold", async () => {
    const ps = await players(20);
    await setStatus(db, "open");
    let fills = 0;
    for (const owner of ps) {
      const others = ps.filter((p) => p.id !== owner.id).sort(() => Math.random() - 0.5);
      const board = await getBoard(db, owner.id);
      const open = board.filter((s) => s.position !== FREE).map((s) => s.position);
      for (const pos of open) {
        for (const o of others) {
          const r = await fillSquare(db, owner.id, o.id, pos);
          if (r.ok) {
            fills++;
            break;
          }
        }
      }
    }
    // 19 others * 2 = 38 slots >= 24 squares, so every board should black out
    expect(fills).toBe(20 * 24);
    const counts = await db.query<{ max: number }>(
      `SELECT max(n)::int AS max FROM (SELECT count(*) AS n FROM bingo_squares WHERE filled_by IS NOT NULL GROUP BY player_id, filled_by) t`,
    );
    expect(counts[0].max).toBeLessThanOrEqual(2);
    const self = await db.query<{ n: string }>(`SELECT count(*) AS n FROM bingo_squares WHERE filled_by = player_id`);
    expect(Number(self[0].n)).toBe(0);

    const r = rankings(await getStandings(db));
    expect(r.blackout).toHaveLength(20);
    expect(r.bingo).toHaveLength(20);
    expect(r.squares[0].squares).toBe(24);
    expect(LINES).toHaveLength(12);

    await resetGame(db);
    expect(await getStandings(db)).toHaveLength(0);
  });

  it("with only 12 guests, a blackout is impossible at cap 2", async () => {
    const ps = await players(12);
    await setStatus(db, "open");
    const owner = ps[0];
    const board = await getBoard(db, owner.id);
    let fills = 0;
    for (const s of board.filter((s) => s.position !== FREE)) {
      for (const o of ps.slice(1)) {
        if ((await fillSquare(db, owner.id, o.id, s.position)).ok) {
          fills++;
          break;
        }
      }
    }
    expect(fills).toBe(22); // 11 others * 2
  });
});
