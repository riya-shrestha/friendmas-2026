import Link from "next/link";
import { Wordmark } from "./SantaHat";

const linkCls = "py-3 text-[13px] font-medium text-gold no-underline hover:text-[#f0c46a]";

/** Board page: wordmark + Leaderboard (scrolls down) + Host. Other pages: wordmark + Back to board. */
export function Nav({ active, showHost = false }: { active?: string; showHost?: boolean }) {
  const onBoard = active === "/bingo/board";
  return (
    <header className="mb-3 flex h-10 items-center justify-between">
      <Link href="/bingo/board" aria-label="Santa Bingo board">
        <Wordmark small />
      </Link>
      <div className="flex items-center gap-4">
        {showHost && (
          <Link href="/bingo/host" className={linkCls}>
            Host
          </Link>
        )}
        {onBoard ? (
          <a href="#leaderboard" className={linkCls}>
            Leaderboard
          </a>
        ) : (
          <Link href="/bingo/board" className={linkCls}>
            Back to board
          </Link>
        )}
      </div>
    </header>
  );
}
