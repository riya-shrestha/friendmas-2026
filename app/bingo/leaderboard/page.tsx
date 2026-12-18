import { db, currentPlayer } from "@/lib/bingo/server";
import { getStandings, rankings, getGame } from "@/lib/bingo/game";
import { hostEmail } from "@/lib/bingo/session";
import { Nav } from "@/components/bingo/Nav";
import { StatusBanner } from "@/components/bingo/StatusBanner";
import { AutoRefresh } from "@/components/bingo/AutoRefresh";
import { LeaderboardPanel } from "@/components/bingo/LeaderboardPanel";
import { Wordmark } from "@/components/bingo/SantaHat";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const d = await db();
  const me = await currentPlayer(d);
  const game = await getGame(d);
  const r = rankings(await getStandings(d));

  return (
    <main>
      <AutoRefresh seconds={10} />
      {me ? (
        <Nav active="/bingo/leaderboard" showHost={me.email === hostEmail()} />
      ) : (
        <div className="mb-5 pt-2 text-center">
          <Wordmark />
        </div>
      )}
      <StatusBanner status={game.status} />
      <h1 className="font-display mb-3 text-[28px] font-semibold tracking-[-0.01em]">Leaderboard</h1>
      <LeaderboardPanel r={r} meId={me?.id} />
      <p className="mt-4 text-center text-xs text-sage">Updates every 10 seconds</p>
    </main>
  );
}
