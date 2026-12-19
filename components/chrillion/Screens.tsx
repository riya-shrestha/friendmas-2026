"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MAX_ANSWER_CHARS, SLOT_COUNT, TIERS, tierInfo, type TierKey } from "@/lib/chrillion/game";
import type { AnswerOut, PromptInfo } from "@/lib/chrillion/types";
import { api, ApiError } from "./api";
import { Constellation, TierLegend, TierStar } from "./Stars";

const SLOTS = [{ placeholder: "Your best answer" }, { placeholder: "Backup if it misses" }, { placeholder: "Another backup" }] as const;

export function JoinScreen({ onJoined }: { onJoined: () => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setError("Type a name to start.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.join(name);
      onJoined();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <main className="chr-page" data-testid="join-screen">
      <p className="chr-cap">Friendmas 2026</p>
      <h1 className="chr-title" data-key="">
        Chrillion
      </h1>
      <p className="chr-lede">
        Name 7 things. The rarer your answer, the more it scores. Every answer lights a star in your own constellation.
      </p>
      <TierLegend />
      <form onSubmit={start} className="chr-form" noValidate>
        <label className="chr-label" htmlFor="chr-name">
          Your name
        </label>
        <input
          id="chr-name"
          className="chr-input"
          data-testid="join-name"
          data-key=""
          value={name}
          maxLength={24}
          autoComplete="given-name"
          autoCapitalize="words"
          enterKeyHint="go"
          placeholder="First name or nickname"
          onChange={(e) => setName(e.target.value)}
        />
        <p className="chr-error" role="alert" data-testid="join-error">
          {error}
        </p>
        <button type="submit" className="chr-btn" data-testid="join-start" data-key="" disabled={busy}>
          {busy ? "Starting..." : "Start"}
        </button>
      </form>
      <p className="chr-small">One play per guest. 7 prompts, 30 seconds each.</p>
    </main>
  );
}

const SHORT_VIEW_PX = 600;

function fmt(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function AnswerScreen({
  index,
  prompt,
  total,
  tiers,
  seed,
  remainingMs,
  durationMs,
  onSubmit,
}: {
  index: number;
  prompt: PromptInfo;
  total: number;
  tiers: (TierKey | null)[];
  seed: number;
  remainingMs: number;
  durationMs: number;
  /** Sends the typed text. The parent shows the grading screen and the reveal. */
  onSubmit: (inputs: string[]) => void;
}) {
  const [inputs, setInputs] = useState<string[]>(["", "", ""]);
  const deadline = useRef(Date.now() + remainingMs);
  const [now, setNow] = useState(() => Date.now());
  const sent = useRef(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const inputsRef = useRef(inputs);
  inputsRef.current = inputs;
  // True while an answer box has focus (the phone keyboard is up). The constellation preview shrinks then, so the timer and Lock in stay on screen.
  const [typing, setTyping] = useState(false);
  // True on a short visible area (keyboard up, or a small phone in landscape). On a tall screen the preview stays and the boxes do not jump.
  const [short, setShort] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    const update = () => setShort((vv ? vv.height : window.innerHeight) < SHORT_VIEW_PX);
    update();
    vv?.addEventListener("resize", update);
    window.addEventListener("resize", update);
    return () => {
      vv?.removeEventListener("resize", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const left = Math.max(0, deadline.current - now);
  function send() {
    if (sent.current) return;
    sent.current = true;
    refs.current.forEach((el) => el?.blur());
    onSubmit(inputsRef.current);
  }
  useEffect(() => {
    if (left <= 0) send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  // Short screen with a box in focus and the full heading scrolled out of view: the question moves into the sticky bar as one line, and the hint goes away.
  // titleSeen is true while any part of the heading shows below the sticky bar, so the line and the heading are never on screen together.
  const [titleSeen, setTitleSeen] = useState(true);
  const stickyRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const compact = typing && short && !titleSeen;
  useEffect(() => {
    const title = titleRef.current;
    const bar = stickyRef.current;
    if (!title || !bar || typeof IntersectionObserver === "undefined") return;
    // The bar covers the top of the page, so "in view" means below the bar's current height. The observer is rebuilt when the compact line
    // changes that height, so showing the line cannot flip the answer back and forth.
    const io = new IntersectionObserver(([e]) => setTitleSeen(e.isIntersecting), { rootMargin: `-${Math.ceil(bar.getBoundingClientRect().height)}px 0px 0px 0px` });
    io.observe(title);
    return () => io.disconnect();
  }, [compact, typing, short]);
  const canLock = inputs.some((v) => v.trim());
  const low = left <= 10000;
  // Return locks in on the last box, and on an empty box once something is typed. Everywhere else it goes to the next box.
  const returnLocks = (i: number) => i >= SLOT_COUNT - 1 || (canLock && !inputs[i].trim());
  const shown: (TierKey | null | undefined)[] = Array.from({ length: 7 }, (_, i) => (i < tiers.length ? tiers[i] : undefined));

  return (
    <main className="chr-page" data-testid="answer-screen" data-index={index} data-prompt-id={prompt.id}>
      <div className="chr-sticky" data-testid="answer-sticky" ref={stickyRef}>
        <div className="chr-top">
          <span className={`chr-timer${low ? " low" : ""}`} data-testid="timer" data-key="" aria-label="Time left">
            {fmt(left)}
          </span>
          <span className="chr-pts" data-key="">
            <b data-testid="running-total">{total}</b> pts
          </span>
        </div>
        <div className={`chr-bar${low ? " low" : ""}`} aria-hidden="true">
          <span style={{ width: `${Math.min(100, (left / durationMs) * 100)}%` }} />
        </div>
        {compact ? (
          <p className="chr-compact-q" data-testid="compact-question">
            {prompt.line}
          </p>
        ) : null}
      </div>
      <p className="chr-cap">
        Prompt {index + 1} of 7
      </p>
      <h1 className="chr-prompt" data-testid="prompt-title" data-key="" ref={titleRef}>
        {prompt.line}
      </h1>
      {prompt.detail ? <p className="chr-detail">{prompt.detail}</p> : null}
      <div className={`chr-preview${typing && short ? " collapsed" : ""}`} data-testid="answer-preview">
        <Constellation seed={seed} tiers={shown} current={index} height={150} starSize={56} />
      </div>
      <div
        className="chr-slots"
        role="group"
        aria-label="Your answers, in order"
        onFocus={() => setTyping(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTyping(false);
        }}
      >
        {SLOTS.slice(0, SLOT_COUNT).map((slot, i) => (
          <div className="chr-slot" key={i}>
            <span className="chr-slot-n" aria-hidden="true">
              {i + 1}
            </span>
            <input
              ref={(el) => {
                refs.current[i] = el;
              }}
              className="chr-input"
              data-testid={`answer-${i}`}
              data-key=""
              aria-label={i === 0 ? "Main answer" : `Backup ${i}`}
              value={inputs[i]}
              maxLength={MAX_ANSWER_CHARS}
              placeholder={slot.placeholder}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="words"
              spellCheck={false}
              enterKeyHint={returnLocks(i) ? "go" : "next"}
              onChange={(e) => setInputs((cur) => cur.map((x, j) => (j === i ? e.target.value : x)))}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                // Return goes to the next box. On the last box, or on an empty box once something is typed, it locks in.
                const last = i >= SLOT_COUNT - 1;
                const emptyHere = !inputsRef.current[i].trim();
                if (canLock && (last || emptyHere)) send();
                else if (!last) refs.current[i + 1]?.focus();
              }}
            />
          </div>
        ))}
      </div>
      {compact ? null : (
        <p className="chr-small" data-testid="answer-hint">
          Return goes to the next backup. Return on an empty backup locks in. Your first valid answer counts.
        </p>
      )}
      <div className="chr-lockbar">
        <button
          type="button"
          className="chr-btn"
          data-testid="lock-in"
          data-key=""
          disabled={!canLock}
          // Keep focus in the answer box so the keyboard stays up and the page does not jump before the tap lands.
          onMouseDown={(e) => e.preventDefault()}
          onClick={send}
        >
          Lock in
        </button>
      </div>
    </main>
  );
}

export function GradingScreen({ error = "", onRetry }: { error?: string; onRetry?: () => void }) {
  return (
    <main className="chr-page center" data-testid="grading">
      <div className="chr-pulse" data-key="">
        <TierStar tier="snowball" size={96} />
      </div>
      <p className="chr-lede center">{error ? "Your answer is saved on this screen." : "Checking your answer."}</p>
      <p className="chr-error" role="alert">
        {error}
      </p>
      {error && onRetry ? (
        <button type="button" className="chr-btn" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </main>
  );
}

function revealNote(a: AnswerOut): string {
  const typed = a.slots.filter((s) => s.text);
  if (!a.tier) return typed.length ? "None of your answers fit this prompt." : "Time ran out and nothing was typed.";
  const n = a.countedIndex + 1;
  const lead = n > 1 ? `Answer ${n} counted. ` : "";
  if (a.tier === "snowflake") return `${lead}You found the one hidden answer for this prompt.`;
  if (a.source === "unchecked") return `${lead}We couldn't check this one, so it counts as very rare.`;
  if (a.source === "unlisted") return `${lead}It is not on our list, so it is very rare.`;
  return `${lead}${tierInfo(a.tier).blurb}.`;
}

export function RevealScreen({
  index,
  prompt,
  answer,
  total,
  tiers,
  seed,
  last,
  busy,
  error,
  onNext,
}: {
  index: number;
  prompt: PromptInfo;
  answer: AnswerOut;
  total: number;
  tiers: (TierKey | null)[];
  seed: number;
  last: boolean;
  busy: boolean;
  error: string;
  onNext: () => void;
}) {
  const info = answer.tier ? tierInfo(answer.tier) : null;
  const shown = useMemo(() => Array.from({ length: 7 }, (_, i) => (i < tiers.length ? tiers[i] : undefined)), [tiers]);
  return (
    <main className="chr-page" data-testid="reveal" data-tier={answer.tier ?? "none"} data-points={answer.points} data-index={index}>
      <div className="chr-top">
        <span className="chr-cap">
          Prompt {index + 1} of 7
        </span>
        <span className="chr-pts" data-key="">
          <b data-testid="reveal-total">{total}</b> pts
        </span>
      </div>
      <p className="chr-asked">{prompt.line}</p>
      <div className={`chr-hero${answer.tier ? " pop" : ""}`} data-key="">
        <TierStar tier={answer.tier} size={answer.tier ? 190 : 120} label={info ? `${info.name} star` : "No star"} />
      </div>
      <p className={`chr-tiername${answer.tier === "snowflake" ? " gold" : ""}`} data-testid="reveal-tier">
        {info ? info.name : "No star this time"}
      </p>
      <p className="chr-big" data-testid="reveal-points" data-key="">
        +{answer.points}
      </p>
      <p className="chr-ans" data-testid="reveal-answer" data-key="">
        {answer.answer ?? "No answer counted"}
      </p>
      <p className="chr-note" data-testid="reveal-note">
        {revealNote(answer)}
      </p>
      <div className="chr-preview small">
        <Constellation seed={seed} tiers={shown} height={130} starSize={56} />
      </div>
      <p className="chr-error" role="alert">
        {error}
      </p>
      <button type="button" className="chr-btn" data-testid="reveal-next" data-key="" disabled={busy} onClick={onNext}>
        {last ? "See results" : "Next prompt"}
      </button>
    </main>
  );
}

export function tierRank(t: TierKey | null): number {
  return t ? TIERS.findIndex((x) => x.key === t) : -1;
}
