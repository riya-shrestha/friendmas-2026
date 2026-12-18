"use client";

import { useActionState } from "react";
import { codeAction, type FormState } from "@/app/bingo/actions";
import { SubmitButton } from "./SubmitButton";

export function CodeEntry({ bare = false }: { bare?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(codeAction, undefined);
  return (
    <form action={action} className={bare ? "" : "card p-4"}>
      <label htmlFor="code" className="text-[13px] font-semibold text-ink">
        Camera won&apos;t scan? Type their code
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="code"
          name="code"
          className="field flex-1 text-center font-mono text-lg tracking-[0.35em] uppercase"
          maxLength={7}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="K7QFM"
          required
        />
        <SubmitButton className="btn btn-red shrink-0 px-5" pendingText="…">
          Go
        </SubmitButton>
      </div>
      {state?.error && <p className="mt-2 text-sm font-medium text-santa">{state.error}</p>}
    </form>
  );
}
