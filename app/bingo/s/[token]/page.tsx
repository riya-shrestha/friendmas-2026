import Link from "next/link";
import { db, currentPlayer } from "@/lib/bingo/server";
import { getPlayerByToken, getBoard, getGame, fillsBy, FREE } from "@/lib/bingo/game";
import { hostEmail } from "@/lib/bingo/session";
import { Nav } from "@/components/bingo/Nav";
import { JoinForm } from "@/components/bingo/JoinForm";
import { ScanPicker } from "@/components/bingo/ScanPicker";
import { Wordmark } from "@/components/bingo/SantaHat";

export const dynamic = "force-dynamic";

function Notice({ title, body }: { title: string; body: React.ReactNode }) {
  return (
    <div className="card p-6 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <div className="mt-2 text-sm text-muted">{body}</div>
      <Link href="/bingo/board" className="btn btn-red mt-5 w-full">
        Back to my board
      </Link>
    </div>
  );
}

export default async function ScanPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const d = await db();
  const me = await currentPlayer(d);
  const other = await getPlayerByToken(d, token);

  if (!me) {
    return (
      <main className="pt-6">
        <div className="text-center">
          <Wordmark />
          <p className="mx-auto mt-3 max-w-xs text-[15px] text-snow/80">
            {other ? `You scanned ${other.name}'s code. ` : ""}Sign in to get your board, then we&apos;ll bring you right back.
          </p>
        </div>
        <div className="card mt-6 p-5">
          <JoinForm next={`/bingo/s/${token}`} />
        </div>
      </main>
    );
  }

  const game = await getGame(d);
  const nav = <Nav showHost={me.email === hostEmail()} />;

  if (!other) return <main>{nav}<Notice title="That code isn't valid" body="Ask them to open their My code screen and try again." /></main>;
  if (other.id === me.id)
    return <main>{nav}<Notice title="That's your own code!" body="Show it to other people so they can scan you onto their boards." /></main>;
  if (game.status === "lobby")
    return <main>{nav}<Notice title="Not yet!" body="The game hasn't started. Scanning opens when the host kicks things off." /></main>;
  if (game.status === "closed")
    return <main>{nav}<Notice title="The game is over" body="Scanning is closed. Check the leaderboard for winners." /></main>;

  const board = await getBoard(d, me.id);
  if (board.length === 0)
    return <main>{nav}<Notice title="Your board isn't ready yet" body="Go to your board first, then scan again." /></main>;

  const used = await fillsBy(d, me.id, other.id);
  const open = board.filter((s) => s.position !== FREE && !s.filler_name).length;

  return (
    <main>
      {nav}
      <div className="mb-4 text-center">
        <p className="text-sm text-snow/60">You found</p>
        <p className="font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight">{other.name}!</p>
        <p className="mt-1 text-sm text-snow/60">
          {used === 0
            ? `They can fill up to ${game.max_per_person} square${game.max_per_person === 1 ? "" : "s"} on your board.`
            : `Already on your board ${used} time${used === 1 ? "" : "s"} (max ${game.max_per_person}).`}
        </p>
      </div>
      {used >= game.max_per_person ? (
        <Notice
          title={`${other.name} is maxed out on your board`}
          body={`They've already filled ${used} square${used === 1 ? "" : "s"}. Go find someone new!`}
        />
      ) : open === 0 ? (
        <Notice title="Your board is full!" body="Every square is filled. Nice work." />
      ) : (
        <ScanPicker
          token={token}
          otherName={other.name}
          cells={board.map((s) => ({ position: s.position, text: s.text, fillerName: s.filler_name }))}
        />
      )}
    </main>
  );
}
