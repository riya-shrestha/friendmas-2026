import type { Status } from "@/lib/bingo/game";

export function StatusBanner({ status }: { status: Status }) {
  if (status === "open") return null;
  const text =
    status === "lobby"
      ? "The game starts soon. Get your code ready and look over your board."
      : "That's a wrap! The game is closed. Check the leaderboard for winners.";
  return (
    <div className="mb-4 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-snow">
      <span className="font-semibold text-gold">{status === "lobby" ? "Hang tight" : "Game over"}</span> · {text}
    </div>
  );
}
