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
      <div className="grid grid-cols-5 gap-1.5 rounded-[22px] bg-pine-2 p-1.5 ring-1 ring-white/10">
        {cells.map((c) => {
          if (c.position === 12)
            return (
              <div key={c.position} className="flex aspect-square items-center justify-center rounded-xl bg-pine-3/60">
                <SantaHat className="h-7 w-7 opacity-60" />
              </div>
            );
          if (c.fillerName)
            return (
              <div
                key={c.position}
                className="flex aspect-square flex-col justify-between overflow-hidden rounded-xl bg-santa/45 p-1 text-white/70"
              >
                <span className="line-clamp-3 text-[9px] leading-[1.15]">{c.text}</span>
                <span className="truncate text-[9px] font-bold">{c.fillerName}</span>
              </div>
            );
          const isSel = selected === c.position;
          return (
            <button
              key={c.position}
              type="button"
              onClick={() => setSelected(isSel ? null : c.position)}
              className={`flex aspect-square overflow-hidden rounded-xl p-1 text-left transition-all active:scale-95 ${
                isSel ? "bg-gold text-pine ring-2 ring-white" : "bg-snow text-ink"
              }`}
            >
              <span className="line-clamp-5 break-words text-[9.5px] leading-[1.15] font-medium [hyphens:auto]" lang="en">
                {c.text}
              </span>
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-0 -mx-4 mt-3 bg-gradient-to-t from-pine via-pine to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="card p-4">
          {sel ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">{otherName} fills</p>
              <p className="mt-1 text-[17px] font-semibold leading-snug">{sel.text}</p>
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
