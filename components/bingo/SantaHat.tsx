export function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M10 46 C 14 24, 30 8, 46 12 C 52 14, 56 22, 54 30 C 50 24, 44 22, 40 26 C 36 32, 36 40, 36 46 Z" fill="#c8202f" />
      <path d="M46 12 C 52 14, 56 22, 54 30 C 51 26, 48 24, 45 24 Z" fill="#9c1724" />
      <rect x="6" y="44" width="40" height="11" rx="5.5" fill="#fbf7f1" stroke="#e2d9cb" strokeWidth="1.5" />
      <circle cx="55" cy="33" r="6" fill="#fbf7f1" stroke="#e2d9cb" strokeWidth="1.5" />
    </svg>
  );
}

export function Wordmark({ small = false }: { small?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <SantaHat className={small ? "h-6 w-6" : "h-9 w-9"} />
      <span className={`font-[family-name:var(--font-display)] tracking-tight ${small ? "text-lg" : "text-3xl"}`}>
        Santa <span className="italic text-gold">Bingo</span>
      </span>
    </span>
  );
}
