"use client";

import { useEffect, useState } from "react";

const COPY: Record<string, { title: string; body: string }> = {
  bingo: { title: "BINGO!", body: "You're on the leaderboard. Keep going for the blackout." },
  line: { title: "Another line!", body: "Nice. Every square counts toward most squares." },
  blackout: { title: "BLACKOUT!", body: "Every square filled. Go find the host and claim your prize." },
};

export function Celebrate({ kind, by }: { kind?: string; by?: string }) {
  const [show, setShow] = useState(true);
  const [flakes, setFlakes] = useState<
    { left: number; size: number; dur: number; delay: number; drift: string; key: number }[]
  >([]);

  useEffect(() => {
    if (!kind) return;
    // Random positions are generated on the client only, so server and client HTML match.
    setFlakes(
      Array.from({ length: 48 }, (_, i) => ({
        left: Math.random() * 100,
        size: 10 + Math.random() * 16,
        dur: 3 + Math.random() * 3.5,
        delay: Math.random() * 1.8,
        drift: `${(Math.random() - 0.5) * 120}px`,
        key: i,
      })),
    );
    // Clean the URL so a refresh doesn't replay the celebration.
    window.history.replaceState(null, "", "/bingo/board");
    const t = setTimeout(() => setShow(false), 7500);
    return () => clearTimeout(t);
  }, [kind]);

  if (!kind) {
    if (by) return <Toast text={`${by} added to your board`} />;
    return null;
  }
  const c = COPY[kind] ?? COPY.bingo;
  if (!show) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {flakes.map((f) => (
        <span
          key={f.key}
          className="flake"
          style={
            {
              left: `${f.left}%`,
              fontSize: f.size,
              animationDuration: `${f.dur}s`,
              animationDelay: `${f.delay}s`,
              "--drift": f.drift,
            } as React.CSSProperties
          }
        >
          ❄
        </span>
      ))}
      <div className="pointer-events-auto absolute inset-x-4 top-[18%] mx-auto max-w-sm">
        <div className="pop rounded-3xl bg-santa px-6 py-7 text-center text-white shadow-2xl ring-4 ring-gold/70">
          <p className="font-[family-name:var(--font-display)] text-5xl font-semibold italic tracking-tight">{c.title}</p>
          <p className="mt-2 text-sm text-white/90">{c.body}</p>
          <button type="button" className="btn mt-4 bg-white/15 px-5 py-2 text-sm text-white" onClick={() => setShow(false)}>
            Back to my board
          </button>
        </div>
      </div>
    </div>
  );
}

function Toast({ text }: { text: string }) {
  const [show, setShow] = useState(true);
  useEffect(() => {
    window.history.replaceState(null, "", "/bingo/board");
    const t = setTimeout(() => setShow(false), 3500);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="pop fixed inset-x-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-sm rounded-full bg-snow px-5 py-3 text-center text-sm font-semibold text-pine shadow-xl">
      ✓ {text}
    </div>
  );
}
