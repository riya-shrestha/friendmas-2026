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
          <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5" />
          </svg>
        </span>
      ))}
      <div className="pointer-events-auto absolute inset-x-4 top-[18%] mx-auto max-w-sm">
        <div className="pop rounded-3xl bg-santa px-6 py-7 text-center text-white shadow-2xl ring-4 ring-gold/70">
          <p className="font-display text-5xl font-semibold italic tracking-tight">{c.title}</p>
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
    <div className="pop fixed inset-x-4 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+76px)] z-40 mx-auto max-w-sm rounded-full bg-snow px-5 py-3 text-center text-sm font-semibold text-pine shadow-xl">
      <span className="inline-flex items-center gap-2">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        {text}
      </span>
    </div>
  );
}
