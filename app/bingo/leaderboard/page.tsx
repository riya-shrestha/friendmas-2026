import { db, currentPlayer } from "@/lib/bingo/server";
import { getStandings, rankings, getGame } from "@/lib/bingo/game";
import { hostEmail } from "@/lib/bingo/session";
import { Nav } from "@/components/bingo/Nav";
import { StatusBanner } from "@/components/bingo/StatusBanner";
import { AutoRefresh } from "@/components/bingo/AutoRefresh";
import { Wordmark } from "@/components/bingo/SantaHat";

export const dynamic = "force-dynamic";

function time(d: Date | null) {
  if (!d) return "";
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });
}

const MEDALS = ["🥇", "🥈", "🥉"];

function WinnerList({
  title,
  items,
  meId,
  empty,
}: {
  title: string;
  items: { id: number; name: string; at: Date | null }[];
  meId?: number;
  empty: string;
}) {
  return (
    <section className="card p-4">
      <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{empty}</p>
      ) : (
        <ol className="mt-2 divide-y divide-black/5">
          {items.slice(0, 5).map((s, i) => (
            <li key={s.id} className={`flex items-center justify-between py-2 ${s.id === meId ? "font-semibold" : ""}`}>
              <span className="flex items-center gap-2">
                <span className="w-6 text-center">{MEDALS[i] ?? <span className="text-sm text-muted">{i + 1}</span>}</span>
                <span>
                  {s.name}
                  {s.id === meId && <span className="ml-1 text-xs text-santa">(you)</span>}
                </span>
              </span>
              <span className="text-sm tabular-nums text-muted">{time(s.at)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default async function LeaderboardPage() {
  const d = await db();
  const me = await currentPlayer(d);
  const game = await getGame(d);
  const r = rankings(await getStandings(d));
  const max = 24;

  return (
    <main>
      <AutoRefresh seconds={10} />
      {me ? (
        <Nav active="/bingo/leaderboard" showHost={me.email === hostEmail()} />
      ) : (
        <div className="mb-5 text-center">
          <Wordmark />
        </div>
      )}
      <StatusBanner status={game.status} />

      <div className="space-y-3">
        <WinnerList
          title="First bingo"
          items={r.bingo.map((s) => ({ id: s.id, name: s.name, at: s.bingoAt }))}
          meId={me?.id}
          empty="No bingos yet. Could be you."
        />

        <WinnerList
          title="First blackout"
          items={r.blackout.map((s) => ({ id: s.id, name: s.name, at: s.blackoutAt }))}
          meId={me?.id}
          empty="No one has filled all 24 squares yet."
        />
        <section className="card p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">Most squares</h2>
            <span className="text-xs text-muted">{r.squares.length} playing</span>
          </div>
          {r.squares.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No one has joined yet.</p>
          ) : (
            <ol className="mt-3 space-y-2.5">
              {r.squares.map((s, i) => (
                <li key={s.id}>
                  <div className={`flex items-center justify-between text-sm ${s.id === me?.id ? "font-semibold" : ""}`}>
                    <span className="flex items-center gap-2">
                      <span className="w-5 text-right tabular-nums text-muted">{i + 1}</span>
                      <span>
                        {s.name}
                        {s.id === me?.id && <span className="ml-1 text-xs text-santa">(you)</span>}
                      </span>
                    </span>
                    <span className="tabular-nums">
                      {s.squares}
                      <span className="text-muted">/24</span>
                      {s.lines > 0 && <span className="ml-2 text-xs text-gold">★{s.lines}</span>}
                    </span>
                  </div>
                  <div className="ml-7 mt-1 h-1.5 overflow-hidden rounded-full bg-black/5">
                    <div
                      className={`h-full rounded-full ${s.squares === 24 ? "bg-gold" : "bg-santa"}`}
                      style={{ width: `${(s.squares / max) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      <p className="mt-4 text-center text-xs text-snow/50">Updates every 10 seconds · ★ = completed lines</p>
    </main>
  );
}
