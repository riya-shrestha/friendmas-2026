"use client";

import { useActionState, useState } from "react";
import { fillAction, type FormState } from "@/app/bingo/actions";
import { SantaHat } from "./SantaHat";
import { SubmitButton } from "./SubmitButton";

type Cell = { position: number; text: string | null; fillerName: string | null };

export function ScanPicker({ cells, token, otherName }: { cells: Cell[]; token: string; otherName: string }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [state, action] = useActionState<FormState, FormData>(fillAction, undefined);
  const sel = cells.find((c) => c.position === selected);

  return (
    <form action={action}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="position" value={selected ?? ""} />
      <div className="grid grid-cols-5 gap-1.5">
        {cells.map((c) => {
          if (c.position === 12)
            return (
              <div key={c.position} className="flex aspect-square items-center justify-center rounded-[10px] bg-pine-3">
                <SantaHat className="h-[26px] w-[26px] opacity-70" />
              </div>
            );
          if (c.fillerName)
            return (
              <div
                key={c.position}
                aria-label={`${c.text}, already filled by ${c.fillerName}`}
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-[10px] bg-berry/55 p-1 text-white/85"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-snow/80 text-[11px] font-semibold text-berry">
                  {c.fillerName.slice(0, 1).toUpperCase()}
                </span>
                <span className="w-full truncate text-[11px] font-semibold leading-tight">{c.fillerName}</span>
              </div>
            );
          const isSel = selected === c.position;
          return (
            <button
              key={c.position}
              type="button"
              onClick={() => setSelected(isSel ? null : c.position)}
              aria-pressed={isSel}
              className={`flex aspect-square items-center justify-center overflow-hidden rounded-[10px] p-1 text-center transition-transform active:scale-95 ${
                isSel ? "bg-gold text-ink outline-2 outline-offset-2 outline-snow" : "bg-snow text-ink"
              }`}
            >
              <span className="line-clamp-5 text-[11px] font-medium leading-[1.18] [hyphens:auto]" lang="en">{c.text}</span>
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-0 -mx-4 mt-3 bg-gradient-to-t from-pine via-pine to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="card p-4">
          {sel ? (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{otherName} fills</p>
              <p className="font-display mt-1 text-[21px] font-semibold leading-[1.2]">{sel.text}</p>
            </>
          ) : (
            <p className="text-[15px] font-medium">Tap the square that {otherName} matches.</p>
          )}
          {state?.error && <p className="mt-2 text-sm font-medium text-santa">{state.error}</p>}
          <div className="mt-3">
            <SubmitButton disabled={selected === null} pendingText="Filling…">
              {sel ? `Fill with ${otherName}` : "Pick a square"}
            </SubmitButton>
          </div>
        </div>
      </div>
    </form>
  );
}
