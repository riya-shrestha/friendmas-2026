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
      <div className="grid grid-cols-5 gap-1.5 rounded-[22px] bg-pine-2 p-1.5 ring-1 ring-white/10">
        {cells.map((c) => {
          if (c.position === FREE)
            return (
              <div
                key={c.position}
                className={`flex aspect-square flex-col items-center justify-center rounded-xl bg-pine-3 ${
                  inLine.has(FREE) ? "ring-2 ring-gold" : ""
                }`}
              >
                <SantaHat className="h-8 w-8" />
                <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-snow/80">Free</span>
              </div>
            );
          const isFilled = !!c.fillerName;
          return (
            <button
              key={c.position}
              type="button"
              onClick={() => setSelected(selected === c.position ? null : c.position)}
              className={`relative flex aspect-square flex-col justify-between overflow-hidden rounded-xl p-1 text-left transition-transform active:scale-95 ${
                isFilled ? "bg-santa text-white" : "bg-snow text-ink"
              } ${inLine.has(c.position) ? "ring-2 ring-gold" : ""} ${
                selected === c.position ? "outline-2 outline-offset-1 outline-white" : ""
              } ${justFilled === c.position ? "pop" : ""}`}
            >
              <span
                className={`line-clamp-4 break-words text-[9.5px] leading-[1.15] font-medium [hyphens:auto] ${
                  isFilled ? "text-white/75" : ""
                }`}
                lang="en"
              >
                {c.text}
              </span>
              {isFilled && (
                <span className="mt-0.5 truncate rounded-md bg-white/15 px-1 py-px text-[9.5px] font-bold leading-tight">
                  {c.fillerName}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3 min-h-[92px]">
        {sel ? (
          <div className="card p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              {sel.fillerName ? "Filled" : "Find someone who…"}
            </p>
            <p className="mt-1 text-[17px] font-semibold leading-snug">{sel.text}</p>
            {sel.fillerName ? (
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  Filled by <span className="font-semibold text-ink">{sel.fillerName}</span>
                </p>
                {canEdit && (
                  <form action={unfillAction} onSubmit={() => setSelected(null)}>
                    <input type="hidden" name="position" value={sel.position} />
                    <SubmitButton className="btn btn-light px-4 py-2 text-sm" pendingText="Clearing…">
                      Clear square
                    </SubmitButton>
                  </form>
                )}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">
                Found them? Scan their QR code with your camera, or type their code below.
              </p>
            )}
          </div>
        ) : (
          <p className="pt-2 text-center text-sm text-snow/60">Tap any square to read it in full.</p>
        )}
      </div>
    </div>
  );
}
