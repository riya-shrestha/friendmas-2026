"use client";

import Link from "next/link";
import { TIERS, type TierKey } from "@/lib/chrillion/game";
import type { PromptInfo, ResultsOut } from "@/lib/chrillion/types";
import { api } from "./api";
import { Distribution } from "./Distribution";
import { Constellation, TierStar } from "./Stars";
import { usePoll } from "./usePoll";

export function higherLine(pct: number | null): string {
  return pct == null ? "You are the first to finish tonight." : `Higher than ${pct}% of the other players`;
}

/** The percent compares this answer's points with the other finished players' answers to the same prompt. The guest's own answer is not in that pool. */
export function answerPctLine(pct: number | null, tier: TierKey | null): string {
  if (!tier) return "No points on this prompt";
  return pct == null ? "First answer tonight" : `Higher than ${pct}% of the other players' answers`;
}

function Minis({ tiers }: { tiers: (TierKey | null)[] }) {
  return (
    <span className="chr-minis" aria-hidden="true">
      {tiers.map((t, i) => (
        <TierStar key={i} tier={t} size={22} />
      ))}
    </span>
  );
}

/** Final screen. Polls every 5 s so the numbers move as other guests finish. */
export function ResultsScreen({
  prompts,
  seed,
  fallbackTotal,
  returning = false,
}: {
  prompts: PromptInfo[];
  seed: number;
  fallbackTotal: number;
  /** True when the guest opened the page again after finishing, false on the first arrival from the last reveal. */
  returning?: boolean;
}) {
  const { data, error } = usePoll<ResultsOut>(api.results, 5000);
  if (!data) {
    return (
      <main className="chr-page center" data-testid="results-loading">
        <p className="chr-cap">Final score</p>
        <p className="chr-title">{fallbackTotal}</p>
        <p className="chr-lede center">{error ? "Could not load the results. Trying again." : "Counting up tonight's scores."}</p>
      </main>
    );
  }
  const { me, answers, board } = data;
  const tiers = answers.map((a) => a.tier);
  return (
    <main className="chr-page" data-testid="results">
      <p className="chr-cap">{me.name}, your Chrillion</p>
      {returning ? (
        <p className="chr-returning" data-testid="returning-note">
          You&apos;ve played tonight. Your answers are locked in.
        </p>
      ) : null}
      <div className="chr-final" data-key="" data-testid="final-box">
        <b data-testid="final-total">{me.total}</b>
        <span className="chr-cap">points</span>
      </div>
      <div className="chr-preview">
        <Constellation seed={seed} tiers={tiers} height={150} starSize={46} />
      </div>
      <p className="chr-higher" data-testid="higher-players" data-key="">
        {higherLine(me.higherThanPct)}
      </p>

      <section className="chr-panel" aria-labelledby="chr-dist-h">
        <h2 className="chr-h2" id="chr-dist-h">
          Tonight&apos;s totals
        </h2>
        <Distribution buckets={board.buckets} youTotal={me.total} />
        <p className="chr-dist-axis">Total points, in groups of 100</p>
        <p className="chr-count">
          <b data-testid="player-count">{board.count}</b> {board.count === 1 ? "player has" : "players have"} finished
        </p>
      </section>

      <section className="chr-panel" aria-labelledby="chr-ans-h">
        <h2 className="chr-h2" id="chr-ans-h">
          Your 7 answers
        </h2>
        <ol className="chr-rows" style={{ listStyle: "none" }}>
          {answers.map((a, i) => (
            <li className="chr-row" key={a.index} data-testid={`answer-row-${i}`} data-tier={a.tier ?? "none"}>
              <TierStar tier={a.tier} size={44} label={a.tier ? `${TIERS.find((t) => t.key === a.tier)?.name} star` : "No star"} />
              <div className="chr-row-body">
                <p className="chr-row-q">{prompts[i]?.line}</p>
                <p className="chr-row-a">{a.answer ?? "No answer counted"}</p>
                <p className="chr-row-pct" data-testid={`answer-pct-${i}`}>
                  {answerPctLine(a.higherThanPct, a.tier)}
                </p>
              </div>
              <span className="chr-row-pts">+{a.points}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="chr-panel" aria-labelledby="chr-top-h">
        <h2 className="chr-h2" id="chr-top-h">
          Top 3 tonight
        </h2>
        {board.top3.length === 0 ? (
          <p className="chr-small">Nobody has finished yet.</p>
        ) : (
          <ol className="chr-rows" style={{ listStyle: "none" }} data-key="" data-testid="top3">
            {board.top3.map((p, i) => (
              <li className="chr-row" key={p.id} data-testid={`top3-row-${i}`}>
                <span className={`chr-rank${i === 0 ? " r1" : ""}`}>{p.rank}</span>
                <div className="chr-row-body">
                  <p className="chr-top-name">
                    <span data-testid="top3-name">{p.name}</span>
                    {p.id === me.id ? <span className="chr-me-tag">You</span> : null}
                  </p>
                  <Minis tiers={p.tiers} />
                </div>
                <span className="chr-row-pts" data-testid="top3-total">
                  {p.total}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="chr-small">This page updates by itself every 5 seconds.</p>
      <Link href="/" className="chr-link">
        Back to Friendmas
      </Link>
    </main>
  );
}
