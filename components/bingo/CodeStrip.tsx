import Link from "next/link";

/** Compact "your code" card for the top of the board. Tapping opens the full-size badge. */
export function CodeStrip({ svg, code }: { svg: string; code: string }) {
  return (
    <Link
      href="/bingo/code"
      aria-label={`Your code is ${code.split("").join(" ")}. Open it full screen.`}
      className="flex items-center gap-4 rounded-[18px] bg-pine-2 p-3 pr-4 ring-1 ring-white/10 transition-colors hover:bg-pine-3 active:scale-[0.99]"
    >
      <div
        className="h-[76px] w-[76px] shrink-0 rounded-xl bg-white p-1.5 [&>svg]:h-full [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-sage">Your code</p>
        <p className="mt-0.5 font-mono text-[26px] font-bold leading-tight tracking-[0.22em] text-snow">{code}</p>
        <p className="mt-0.5 text-xs text-sage">Let others scan this</p>
      </div>
      <span className="flex shrink-0 flex-col items-center gap-1 text-gold">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
        </svg>
        <span className="text-[11px] font-medium">Enlarge</span>
      </span>
    </Link>
  );
}
