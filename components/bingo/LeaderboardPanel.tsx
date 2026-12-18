import type { Standing } from "@/lib/bingo/game";

type Rankings = { bingo: Standing[]; blackout: Standing[]; squares: Standing[] };

function time(d: Date | null) {
  if (!d) return "";
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });
}

function Rank({ n }: { n: number }) {
  const medal = n <= 3;
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
        medal ? "bg-gold text-ink" : "bg-snow-2 text-muted"
      }`}
    >
      {n}
    </span>
  );
}

function You() {
  return <span className="ml-1.5 text-xs font-medium text-berry">you</span>;
}

function Winners({
  title,
  items,
  meId,
  empty,
  limit,
}: {
  title: string;
  items: { id: number; name: string; at: Date | null }[];
  meId?: number;
  empty: string;
  limit: number;
}) {
  return (
    <section className="card p-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{empty}</p>
      ) : (
        <ol className="mt-2 space-y-2">
          {items.slice(0, limit).map((s, i) => (
            <li key={s.id} className="flex items-center gap-2.5 text-sm">
              <Rank n={i + 1} />
              <span className="min-w-0 flex-1">
                <span className={`block truncate ${s.id === meId ? "font-semibold" : ""}`}>
                  {s.name}
                  {s.id === meId && <You />}
                </span>
                <span className="block text-xs tabular-nums text-muted">{time(s.at)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function LeaderboardPanel({
  r,
  meId,
  compact = false,
}: {
  r: Rankings;
  meId?: number;
  compact?: boolean;
}) {
  const limit = compact ? 3 : 5;
  const maxRows = compact ? 10 : r.squares.length;
  const top = r.squares.slice(0, maxRows);
  const meIndex = r.squares.findIndex((s) => s.id === meId);
  const showMeBelow = compact && meIndex >= maxRows;

  return (
    <div className="space-y-3">
      <div className={compact ? "grid grid-cols-2 gap-3" : "space-y-3"}>
        <Winners
          title="First bingo"
          items={r.bingo.map((s) => ({ id: s.id, name: s.name, at: s.bingoAt }))}
          meId={meId}
          empty="No bingos yet."
          limit={limit}
        />
        <Winners
          title="First blackout"
          items={r.blackout.map((s) => ({ id: s.id, name: s.name, at: s.blackoutAt }))}
          meId={meId}
          empty="No blackouts yet."
          limit={limit}
        />
      </div>

      <section className="card p-4">
        <div className="flex items-baseline justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Most squares</h3>
          <span className="text-xs text-muted">{r.squares.length} playing</span>
        </div>
        {r.squares.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No one has joined yet.</p>
        ) : (
          <ol className="mt-3 space-y-2.5">
            {top.map((s, i) => (
              <SquaresRow key={s.id} s={s} rank={i + 1} isMe={s.id === meId} />
            ))}
            {showMeBelow && (
              <>
                <li aria-hidden="true" className="pl-9 text-xs text-muted">
                  ···
                </li>
                <SquaresRow s={r.squares[meIndex]} rank={meIndex + 1} isMe />
              </>
            )}
          </ol>
        )}
      </section>
    </div>
  );
}

function SquaresRow({ s, rank, isMe }: { s: Standing; rank: number; isMe: boolean }) {
  return (
    <li>
      <div className="flex items-center gap-2.5 text-sm">
        <Rank n={rank} />
        <span className={`min-w-0 flex-1 truncate ${isMe ? "font-semibold" : ""}`}>
          {s.name}
          {isMe && <You />}
        </span>
        {s.lines > 0 && (
          <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[11px] font-semibold text-[#7a5a12]">
            {s.lines} line{s.lines === 1 ? "" : "s"}
          </span>
        )}
        <span className="w-11 text-right tabular-nums">
          {s.squares}
          <span className="text-muted">/24</span>
        </span>
      </div>
      <div className="ml-[34px] mt-1.5 h-1 overflow-hidden rounded-full bg-snow-2">
        <div
          className={`h-full rounded-full ${s.squares === 24 ? "bg-gold" : "bg-santa"}`}
          style={{ width: `${(s.squares / 24) * 100}%` }}
        />
      </div>
    </li>
  );
}
