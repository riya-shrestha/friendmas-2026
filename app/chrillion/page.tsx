// Placeholder for Chrillion (Christmas Krillion).
// Replace this file with the real game. See "Adding Chrillion" in README.md.
import Link from "next/link";

export const metadata = { title: "Chrillion · Friendmas 2026" };

export default function ChrillionPlaceholder() {
  return (
    <main className="flex min-h-[80dvh] flex-col items-center justify-center text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">Coming soon</p>
      <h1 className="mt-3 font-[family-name:var(--font-display)] text-5xl font-semibold tracking-tight">Chrillion</h1>
      <p className="mt-2 text-snow/70">Christmas Krillion is still being wrapped.</p>
      <Link href="/" className="btn btn-ghost mt-8">
        Back to Friendmas
      </Link>
    </main>
  );
}
