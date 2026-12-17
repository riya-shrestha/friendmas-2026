import Link from "next/link";
import { SantaHat } from "@/components/bingo/SantaHat";

function Sparkle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M32 4 L37 27 L60 32 L37 37 L32 60 L27 37 L4 32 L27 27 Z" fill="#d9a441" />
      <circle cx="50" cy="14" r="4" fill="#fbf7f1" />
      <circle cx="14" cy="50" r="3" fill="#fbf7f1" />
    </svg>
  );
}

function GameCard({
  href,
  title,
  tagline,
  icon,
  accent,
}: {
  href: string;
  title: string;
  tagline: string;
  icon: React.ReactNode;
  accent: "red" | "gold";
}) {
  return (
    <Link
      href={href}
      className={`group flex items-center gap-4 rounded-3xl p-5 transition-transform active:scale-[0.98] ${
        accent === "red" ? "bg-santa text-white hover:bg-santa-dark" : "bg-snow text-pine hover:bg-snow-2"
      }`}
    >
      <span
        className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ${
          accent === "red" ? "bg-white/15" : "bg-pine"
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight">{title}</span>
        <span className={`mt-0.5 block text-sm ${accent === "red" ? "text-white/85" : "text-muted"}`}>{tagline}</span>
      </span>
      <span aria-hidden="true" className="text-2xl opacity-70 transition-transform group-hover:translate-x-1">
        →
      </span>
    </Link>
  );
}

export default function Home() {
  return (
    <main className="flex min-h-[85dvh] flex-col justify-center py-8">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">Friday, December 18</p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-5xl font-semibold tracking-tight">
          Friend<span className="italic text-gold">mas</span>
        </h1>
        <p className="mt-1 font-[family-name:var(--font-display)] text-xl text-snow/70">2026</p>
        <p className="mx-auto mt-5 max-w-xs text-[15px] leading-relaxed text-snow/80">Pick a game. Make a friend. Win bragging rights.</p>
      </div>

      <div className="mt-10 space-y-3">
        <GameCard
          href="/bingo"
          title="Santa Bingo"
          tagline="Find people who match your squares"
          icon={<SantaHat className="h-11 w-11" />}
          accent="red"
        />
        <GameCard
          href="/chrillion"
          title="Chrillion"
          tagline="Christmas Krillion"
          icon={<Sparkle className="h-10 w-10" />}
          accent="gold"
        />
      </div>
    </main>
  );
}
