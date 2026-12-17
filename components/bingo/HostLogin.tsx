"use client";

import { useActionState } from "react";
import { hostLoginAction, type FormState } from "@/app/bingo/actions";
import { SubmitButton } from "./SubmitButton";

export function HostLogin() {
  const [state, action] = useActionState<FormState, FormData>(hostLoginAction, undefined);
  return (
    <form action={action} className="card space-y-3 p-5">
      <p className="font-semibold">Host sign-in</p>
      <input className="field" type="password" name="passcode" placeholder="Host passcode" autoComplete="current-password" required />
      {state?.error && <p className="text-sm font-medium text-santa">{state.error}</p>}
      <SubmitButton>Open host page</SubmitButton>
    </form>
  );
}
