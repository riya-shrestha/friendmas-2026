"use client";

import { useState } from "react";
import Link from "next/link";
import { CodeEntry } from "./CodeEntry";

/** Sticky bottom bar: Scan someone (opens scan help + typed code) and My code. */
export function ActionBar({ canScan }: { canScan: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="sticky bottom-0 z-30 -mx-4 mt-6 bg-pine px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
      {open && (
        <div className="card pop mb-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-lg font-semibold leading-tight">Scan their code</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                Open your phone&apos;s <span className="font-semibold text-ink">Camera</span> app and point it at their QR code,
                then tap the link that pops up.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-snow-2"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <div className="mt-3 border-t border-snow-2 pt-3">
            <CodeEntry bare />
          </div>
        </div>
      )}
      <div className="flex gap-2.5">
        {canScan ? (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="btn btn-red h-[52px] flex-1 text-[15px]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" />
            </svg>
            Scan someone
          </button>
        ) : (
          <span className="flex h-[52px] flex-1 items-center justify-center rounded-full bg-pine-3 text-[14px] font-medium text-sage">
            Scanning opens when the game starts
          </span>
        )}
        <Link href="/bingo/code" className="btn h-[52px] w-[120px] bg-pine-3 text-[15px] text-snow hover:bg-[#245a47]">
          My code
        </Link>
      </div>
    </div>
  );
}
