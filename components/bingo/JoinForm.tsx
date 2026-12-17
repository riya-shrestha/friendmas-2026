"use client";

import { useActionState } from "react";
import { joinAction, type FormState } from "@/app/bingo/actions";
import { SubmitButton } from "./SubmitButton";

export function JoinForm({ next }: { next?: string }) {
  const [state, action] = useActionState<FormState, FormData>(joinAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next ?? "/bingo/board"} />
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-muted">Email</span>
        <input
          className="field"
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@gmail.com"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-muted">Your name</span>
        <input className="field" type="text" name="name" maxLength={30} autoComplete="given-name" placeholder="Maya" />
        <span className="mt-1 block text-xs text-muted">How you&apos;ll show up on other people&apos;s boards.</span>
      </label>
      {state?.error && <p className="text-sm font-medium text-santa">{state.error}</p>}
      <SubmitButton pendingText="Dealing your board…">Get my board</SubmitButton>
      <p className="text-center text-xs text-muted">Already played on another phone? Use the same email to get your board back.</p>
    </form>
  );
}
