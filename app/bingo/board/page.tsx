import { redirect } from "next/navigation";
import { db, currentPlayer } from "@/lib/bingo/server";
import { getBoard, getGame, computeProgress, dealBoard, GameError } from "@/lib/bingo/game";
import { hostEmail } from "@/lib/bingo/session";
import { Nav } from "@/components/bingo/Nav";
import { StatusBanner } from "@/components/bingo/StatusBanner";
import { BoardGrid } from "@/components/bingo/BoardGrid";
import { CodeEntry } from "@/components/bingo/CodeEntry";
import { Celebrate } from "@/components/bingo/Celebrate";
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
  const game = await getGame(d);
  const progress = computeProgress(board);
  const isHostEmail = me.email === hostEmail();

  return (
    <main>
      <Nav active="/bingo/board" showHost={isHostEmail} />
      <StatusBanner status={game.status} />
      {sp.msg && <p className="mb-3 rounded-xl bg-white/10 px-4 py-2 text-sm">{sp.msg}</p>}

      <div className="mb-3 flex items-end justify-between">
        <div>
          <p className="text-sm text-snow/60">Hi {me.name}</p>
          <p className="text-2xl font-semibold tracking-tight">
            {progress.squares}
            <span className="text-snow/50">/24</span>
            <span className="ml-2 text-base font-medium text-snow/70">squares</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-snow/60">Lines</p>
          <p className={`text-2xl font-semibold ${progress.lines ? "text-gold" : ""}`}>{progress.lines}</p>
        </div>
      </div>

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

      {game.status !== "closed" && (
        <div className="mt-4">
          <CodeEntry />
        </div>
      )}

      <div className="mt-6 text-center">
        <p className="text-xs text-snow/50">Signed in as {me.email}</p>
        <form action={signOutAction} className="mt-1">
          <button className="text-xs text-snow/60 underline underline-offset-4">Not you? Sign out</button>
        </form>
      </div>

      <Celebrate kind={sp.win} by={sp.by} />
    </main>
  );
}
