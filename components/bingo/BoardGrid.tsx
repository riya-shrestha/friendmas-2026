"use client";

import { useState } from "react";
import { unfillAction } from "@/app/bingo/actions";
import { SantaHat } from "./SantaHat";
import { SubmitButton } from "./SubmitButton";

export type Cell = {
  position: number;
  text: string | null;
  fillerName: string | null;
};

const FREE = 12;
const LETTERS = ["B", "I", "N", "G", "O"];
const LINES = [
  ...[0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => r * 5 + c)),
  ...[0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((r) => r * 5 + c)),
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

export function BoardGrid({ cells, canEdit, justFilled }: { cells: Cell[]; canEdit: boolean; justFilled?: number }) {
  const [selected, setSelected] = useState<number | null>(null);
  const filled = new Set(cells.filter((c) => c.position === FREE || c.fillerName).map((c) => c.position));
  const inLine = new Set(LINES.filter((l) => l.every((p) => filled.has(p))).flat());
  const sel = selected !== null ? cells.find((c) => c.position === selected) : null;

  return (
    <div>
      <div className="grid grid-cols-5 gap-1.5 text-center" aria-hidden="true">
        {LETTERS.map((l) => (
          <span key={l} className="font-display text-[15px] font-semibold tracking-[0.04em] text-gold">
            {l}
          </span>
        ))}
      </div>

      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {cells.map((c) => {
          const ring = inLine.has(c.position) ? "shadow-[inset_0_0_0_2px_#d9a441]" : "";
          const isSel = selected === c.position;
          const selCls = isSel ? "outline-2 outline-offset-2 outline-snow" : "";
          if (c.position === FREE)
            return (
              <div
                key={c.position}
                className="flex aspect-square flex-col items-center justify-center gap-0.5 rounded-[10px] bg-pine-3 shadow-[inset_0_0_0_2px_#d9a441]"
              >
                <SantaHat className="h-[26px] w-[26px]" />
                <span className="text-[10px] font-semibold tracking-[0.12em]">FREE</span>
              </div>
            );
          if (c.fillerName)
            return (
              <button
                key={c.position}
                type="button"
                aria-label={`${c.text}, filled by ${c.fillerName}`}
                aria-pressed={isSel}
                onClick={() => setSelected(isSel ? null : c.position)}
                className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-[10px] bg-berry p-1 text-white transition-transform active:scale-95 ${ring} ${selCls} ${
                  justFilled === c.position ? "pop" : ""
                }`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-snow text-xs font-semibold text-berry">
                  {c.fillerName.slice(0, 1).toUpperCase()}
                </span>
                <span className="w-full truncate px-0.5 text-[11px] font-semibold leading-tight">{c.fillerName}</span>
              </button>
            );
          return (
            <button
              key={c.position}
              type="button"
              aria-pressed={isSel}
              onClick={() => setSelected(isSel ? null : c.position)}
              className={`flex aspect-square items-center justify-center overflow-hidden rounded-[10px] bg-snow p-1 text-center text-[11px] font-medium leading-[1.18] text-ink transition-transform active:scale-95 ${selCls}`}
            >
              <span className="line-clamp-5 [hyphens:auto]" lang="en">{c.text}</span>
            </button>
          );
        })}
      </div>

      <div className="card mt-4 min-h-[92px] px-4 py-3.5">
        {sel ? (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              {sel.fillerName ? `Filled by ${sel.fillerName}` : "Find someone who"}
            </p>
            <p className="font-display mt-1 text-[21px] font-semibold leading-[1.2]">{sel.text}</p>
            {sel.fillerName ? (
              canEdit && (
                <form action={unfillAction} onSubmit={() => setSelected(null)} className="mt-2">
                  <input type="hidden" name="position" value={sel.position} />
                  <SubmitButton className="text-[13px] font-medium text-berry underline underline-offset-4" pendingText="Clearing…">
                    Filled by mistake? Clear this square
                  </SubmitButton>
                </form>
              )
            ) : (
              <p className="mt-1.5 text-[13px] text-muted">Found them? Tap Scan someone.</p>
            )}
          </>
        ) : (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">How to play</p>
            <p className="font-display mt-1 text-[19px] font-semibold leading-[1.25]">Tap a square to read it, then find someone who matches.</p>
          </>
        )}
      </div>
    </div>
  );
}
