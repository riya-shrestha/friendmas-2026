"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PROMPT_COUNT, type TierKey } from "@/lib/chrillion/game";
import type { AnswerOut, StateOut } from "@/lib/chrillion/types";
import { api, ApiError } from "./api";
import { AnswerScreen, GradingScreen, JoinScreen, RevealScreen } from "./Screens";
import { ResultsScreen } from "./Results";
import { Shell } from "./Shell";

type View =
  | { kind: "loading" }
  | { kind: "join" }
  | { kind: "answer"; remainingMs: number }
  | { kind: "grading"; inputs: string[]; error: string }
  | { kind: "reveal"; answer: AnswerOut }
  | { kind: "results"; returning: boolean };

/** The solo game. The server holds all state, so a reload lands on the right screen. */
export function Game() {
  const [st, setSt] = useState<StateOut | null>(null);
  const [view, setView] = useState<View>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const submitting = useRef(false);

  const show = useCallback((s: StateOut) => {
    setSt(s);
    if (!s.player) setView({ kind: "join" });
    else if (s.phase === "done") setView({ kind: "results", returning: true });
    else if (s.phase === "answering") setView({ kind: "answer", remainingMs: s.remainingMs ?? s.durationMs });
    else if (s.answers.length) setView({ kind: "reveal", answer: s.answers[s.answers.length - 1] });
    else setView({ kind: "loading" });
  }, []);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const s = await api.state();
      show(s);
      if (s.player && s.phase === "between" && !s.answers.length) show(await api.start());
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "Could not reach the game.");
    }
  }, [show]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = useCallback(
    async (index: number, inputs: string[]) => {
      if (submitting.current) return;
      submitting.current = true;
      setView({ kind: "grading", inputs, error: "" });
      try {
        let res: Awaited<ReturnType<typeof api.answer>> | null = null;
        for (let attempt = 0; !res; attempt++) {
          try {
            res = await api.answer(index, inputs);
          } catch (e) {
            // A dropped connection gets two quiet retries. The server refuses a repeat of an answer it already has.
            if (e instanceof ApiError && e.status === 409) {
              const s = await api.state();
              show(s);
              // The server already has this answer. When that was the last one, show the results as a first visit, not a returning guest.
              if (s.phase === "done") setView({ kind: "results", returning: false });
              return;
            }
            if (attempt >= 2 || (e instanceof ApiError && e.status !== 0 && e.status < 500)) throw e;
            await new Promise((r) => setTimeout(r, 700));
          }
        }
        const { answer, total, done } = res;
        setSt((cur) => (cur ? { ...cur, index: index + 1, total, phase: done ? "done" : "between", answers: [...cur.answers.filter((a) => a.index !== index), answer] } : cur));
        setView({ kind: "reveal", answer });
      } catch (e) {
        setView({ kind: "grading", inputs, error: e instanceof ApiError ? e.message : "Something went wrong. Try again." });
      } finally {
        submitting.current = false;
      }
    },
    [show],
  );

  const next = useCallback(async () => {
    if (!st || busy) return;
    setBusy(true);
    setError("");
    try {
      if (st.answers.length >= PROMPT_COUNT) {
        setView({ kind: "results", returning: false });
      } else {
        show(await api.start());
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }, [st, busy, show]);

  let body: React.ReactNode;
  if (view.kind === "loading" || !st) {
    body = (
      <main className="chr-page center" data-testid="loading">
        <p className="chr-lede center">{loadError || "Opening Chrillion."}</p>
        {loadError ? (
          <button type="button" className="chr-btn" onClick={load}>
            Try again
          </button>
        ) : null}
      </main>
    );
  } else if (view.kind === "join") {
    body = <JoinScreen onJoined={load} />;
  } else {
    const tiers: (TierKey | null)[] = st.answers.map((a) => a.tier);
    const seed = st.player?.id ?? 0;
    if (view.kind === "answer") {
      body = (
        <AnswerScreen
          key={st.index}
          index={st.index}
          prompt={st.prompts[st.index]}
          total={st.total}
          tiers={tiers}
          seed={seed}
          remainingMs={view.remainingMs}
          durationMs={st.durationMs}
          onSubmit={(inputs) => submit(st.index, inputs)}
        />
      );
    } else if (view.kind === "grading") {
      body = <GradingScreen error={view.error} onRetry={() => submit(st.index, view.inputs)} />;
    } else if (view.kind === "reveal") {
      const a = view.answer;
      body = (
        <RevealScreen
          index={a.index}
          prompt={st.prompts[a.index]}
          answer={a}
          total={st.answers.filter((x) => x.index <= a.index).reduce((s, x) => s + x.points, 0)}
          tiers={st.answers.filter((x) => x.index <= a.index).map((x) => x.tier)}
          seed={seed}
          last={a.index >= PROMPT_COUNT - 1}
          busy={busy}
          error={error}
          onNext={next}
        />
      );
    } else {
      body = <ResultsScreen prompts={st.prompts} seed={seed} fallbackTotal={st.total} returning={view.returning} />;
    }
  }
  return <Shell>{body}</Shell>;
}
