import Link from "next/link";
import { redirect } from "next/navigation";
import { db, currentPlayer } from "@/lib/bingo/server";
import { getBoard, getGame, computeProgress, dealBoard, getStandings, rankings, GameError } from "@/lib/bingo/game";
import { hostEmail } from "@/lib/bingo/session";
import { Nav } from "@/components/bingo/Nav";
import { StatusBanner } from "@/components/bingo/StatusBanner";
import { BoardGrid } from "@/components/bingo/BoardGrid";
import { ActionBar } from "@/components/bingo/ActionBar";
import { LeaderboardPanel } from "@/components/bingo/LeaderboardPanel";
import { AutoRefresh } from "@/components/bingo/AutoRefresh";
import { Celebrate } from "@/components/bingo/Celebrate";
import { CodeStrip } from "@/components/bingo/CodeStrip";
import { playerQrSvg } from "@/lib/bingo/qr";
import { signOutAction } from "@/app/bingo/actions";

export const dynamic = "force-dynamic";

export default async function BoardPage({
  searchParams,
}: {
  searchParams: Promise<{ filled?: string; by?: string; win?: string; msg?: string }>;
}) {
  const sp = await searchParams;
  const d = await db();
  const me = await currentPlayer(d);
  if (!me) redirect("/bingo");

  let board = await getBoard(d, me.id);
  let dealError: string | null = null;
  if (board.length === 0) {
    try {
      await dealBoard(d, me.id);
      board = await getBoard(d, me.id);
    } catch (e) {
      if (!(e instanceof GameError)) throw e;
      dealError = e.message;
    }
  }
  const [game, standings, qrSvg] = await Promise.all([getGame(d), getStandings(d), playerQrSvg(me.qr_token)]);
  const progress = computeProgress(board);
  const r = rankings(standings);

  const chip =
    progress.squares === 24
      ? "Blackout!"
      : progress.lines > 0
        ? `${progress.lines} line${progress.lines === 1 ? "" : "s"} · Bingo!`
        : null;

  return (
    <main>
      <AutoRefresh seconds={20} />
      <Nav active="/bingo/board" showHost={me.email === hostEmail()} />
      <StatusBanner status={game.status} />
      {sp.msg && <p className="mb-3 rounded-xl bg-white/10 px-4 py-2 text-sm">{sp.msg}</p>}

      {game.status !== "closed" && <CodeStrip svg={qrSvg} code={me.short_code} />}

      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-sage">{me.name}&apos;s board</p>
          <p className="font-display mt-1.5 text-[40px] font-semibold leading-none tracking-[-0.02em]">
            {progress.squares} <span className="text-xl font-normal text-sage">of 24</span>
          </p>
        </div>
        {chip && <span className="mb-1 rounded-full bg-gold px-3 py-1.5 text-xs font-semibold text-ink">{chip}</span>}
      </div>
      <div className="mt-3.5 h-1 overflow-hidden rounded-full bg-pine-3" aria-hidden="true">
        <div className="h-full rounded-full bg-gold" style={{ width: `${(progress.squares / 24) * 100}%` }} />
      </div>

      <div className="mt-5">
        {dealError ? (
          <div className="card p-5 text-center">
            <p className="font-semibold">Your board is almost ready</p>
            <p className="mt-1 text-sm text-muted">{dealError} Refresh in a minute.</p>
          </div>
        ) : (
          <BoardGrid
            cells={board.map((s) => ({ position: s.position, text: s.text, fillerName: s.filler_name }))}
            canEdit={game.status === "open"}
            justFilled={sp.filled ? Number(sp.filled) : undefined}
          />
        )}
      </div>

      <section id="leaderboard" className="mt-8 scroll-mt-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.01em]">Leaderboard</h2>
          <Link href="/bingo/leaderboard" className="py-2 text-[13px] font-medium text-gold">
            Full screen
          </Link>
        </div>
        <LeaderboardPanel r={r} meId={me.id} compact />
        <p className="mt-2 text-center text-xs text-sage">Updates every 20 seconds</p>
      </section>

      <div className="mt-6 text-center">
        <p className="text-xs text-sage">Signed in as {me.email}</p>
        <form action={signOutAction}>
          <button className="py-2 text-xs text-sage underline underline-offset-4">Not you? Sign out</button>
        </form>
      </div>

      {game.status !== "closed" && <ActionBar canScan={game.status === "open"} />}

      <Celebrate kind={sp.win} by={sp.by} />
    </main>
  );
}
