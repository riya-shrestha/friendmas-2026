import Link from "next/link";
import { Wordmark } from "./SantaHat";

const items = [
  { href: "/bingo/board", label: "Board" },
  { href: "/bingo/code", label: "My code" },
  { href: "/bingo/leaderboard", label: "Leaderboard" },
];

export function Nav({ active, showHost = false }: { active?: string; showHost?: boolean }) {
  return (
    <header className="mb-4">
      <div className="flex items-center justify-between">
        <Link href="/bingo/board" aria-label="Santa Bingo home">
          <Wordmark small />
        </Link>
        {showHost && (
          <Link href="/bingo/host" className="text-xs font-medium text-snow/60 underline-offset-4 hover:underline">
            Host
          </Link>
        )}
      </div>
      <nav className="mt-3 grid grid-cols-3 gap-1 rounded-full bg-white/8 p-1 text-sm">
        {items.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            className={`rounded-full px-3 py-2 text-center font-medium transition-colors ${
              active === it.href ? "bg-snow text-pine" : "text-snow/80 hover:text-snow"
            }`}
          >
            {it.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
