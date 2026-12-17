import Link from "next/link";
import { db } from "@/lib/bingo/server";
import { isHost } from "@/lib/bingo/session";
import {
  getGame,
  listPrompts,
  listPlayers,
  recentFills,
  getStandings,
  activeTierCounts,
  totalFills,
} from "@/lib/bingo/game";
import {
  setStatusAction,
  settingsAction,
  addPromptsAction,
  updatePromptAction,
  deletePromptAction,
  redealAction,
  resetAction,
  hostUnfillAction,
  hostLogoutAction,
} from "@/app/bingo/actions";
import { HostLogin } from "@/components/bingo/HostLogin";
import { SubmitButton } from "@/components/bingo/SubmitButton";
import { Wordmark } from "@/components/bingo/SantaHat";

export const dynamic = "force-dynamic";

const TIER_LABEL = { E: "Easy", M: "Medium", H: "Hard" } as const;

function Section({ title, children, sub }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="card p-4">
      <h2 className="text-base font-semibold">{title}</h2>
      {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function time(d: Date | string) {
  return new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });
}

export default async function HostPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams;
  if (!(await isHost())) {
    return (
      <main className="pt-6">
        <div className="mb-6 text-center">
          <Wordmark />
        </div>
        <HostLogin />
        {!process.env.HOST_PASSCODE && (
          <p className="mt-3 text-center text-sm text-snow/70">HOST_PASSCODE isn&apos;t set on the server yet.</p>
        )}
      </main>
    );
  }

  const d = await db();
  const [game, prompts, players, fills, standings, tiers, fillCount] = await Promise.all([
    getGame(d),
    listPrompts(d),
    listPlayers(d),
    recentFills(d),
    getStandings(d),
    activeTierCounts(d),
    totalFills(d),
  ]);
  const squaresById = new Map(standings.map((s) => [s.id, s]));
  const needed = Math.ceil(24 / game.max_per_person);
  const othersAvailable = Math.max(players.length - 1, 0);
  const activeTotal = tiers.E + tiers.M + tiers.H;
  const shortTiers = (["E", "M", "H"] as const).filter(
    (t) => tiers[t] < { E: game.mix_easy, M: game.mix_medium, H: game.mix_hard }[t],
  );

  return (
    <main className="space-y-3">
      <div className="flex items-center justify-between">
        <Wordmark small />
        <div className="flex items-center gap-3 text-sm">
          <Link href="/bingo/host" className="text-snow/70 underline-offset-4 hover:underline">Refresh</Link>
          <Link href="/bingo/board" className="text-snow/70 underline-offset-4 hover:underline">My board</Link>
          <Link href="/bingo/poster" className="text-snow/70 underline-offset-4 hover:underline">Join poster</Link>
          <form action={hostLogoutAction}>
            <button className="text-snow/70 underline-offset-4 hover:underline">Sign out</button>
          </form>
        </div>
      </div>

      {sp.ok && <p className="rounded-xl bg-white/10 px-4 py-2 text-sm">{sp.ok}</p>}
      {sp.err && <p className="rounded-xl bg-santa px-4 py-2 text-sm font-medium text-white">{sp.err}</p>}

      <Section title="Game" sub={`${players.length} joined · ${fillCount} squares filled`}>
        <div className="grid grid-cols-3 gap-2">
          {(["lobby", "open", "closed"] as const).map((s) => (
            <form key={s} action={setStatusAction}>
              <input type="hidden" name="status" value={s} />
              <button
                className={`btn w-full px-2 py-2.5 text-sm ${game.status === s ? "btn-red" : "btn-light"}`}
                aria-pressed={game.status === s}
              >
                {{ lobby: "Lobby", open: "Open", closed: "Closed" }[s]}
              </button>
            </form>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          Lobby: guests can join and see boards, but can&apos;t scan. Open: scanning on. Closed: final results.
        </p>
        {othersAvailable < needed && players.length > 0 && (
          <p className="mt-3 rounded-xl bg-gold/15 px-3 py-2 text-sm text-ink">
            Heads up: with {players.length} players and max {game.max_per_person} per person, a blackout needs {needed + 1}+
            players. It&apos;s not possible yet.
          </p>
        )}
      </Section>

      <Section title="Board settings" sub="Squares per board from each tier (must add up to 24), and the per-person limit.">
        <form action={settingsAction} className="space-y-3">
          <div className="grid grid-cols-4 gap-2 text-sm">
            {[
              ["mix_easy", "Easy", game.mix_easy, tiers.E],
              ["mix_medium", "Medium", game.mix_medium, tiers.M],
              ["mix_hard", "Hard", game.mix_hard, tiers.H],
            ].map(([name, label, value, have]) => (
              <label key={name as string} className="block">
                <span className="mb-1 block text-muted">{label}</span>
                <input className="field px-3" type="number" name={name as string} min={0} max={24} defaultValue={value as number} />
                <span className="mt-1 block text-xs text-muted">{have} active</span>
              </label>
            ))}
            <label className="block">
              <span className="mb-1 block text-muted">Max/person</span>
              <select className="field px-3" name="max_per_person" defaultValue={game.max_per_person}>
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
              </select>
            </label>
          </div>
          {shortTiers.length > 0 && (
            <p className="text-sm text-santa">
              Not enough active {shortTiers.map((t) => TIER_LABEL[t].toLowerCase()).join(" and ")} prompts for this mix.
              Boards will be topped up from other tiers.
            </p>
          )}
          <SubmitButton className="btn btn-red w-full py-2.5" pendingText="Saving…">Save settings</SubmitButton>
          <p className="text-xs text-muted">
            The mix applies to boards dealt from now on. To apply it to existing boards, use Re-deal below (only before anyone has filled a square).
            The per-person limit applies right away.
          </p>
        </form>
      </Section>

      <Section
        title="Add prompts"
        sub="One per line. Start a line with E:, M:, or H: to set its tier, or pick a default below."
      >
        <form action={addPromptsAction} className="space-y-2">
          <textarea
            name="prompts"
            rows={4}
            className="field font-mono text-sm"
            placeholder={"H: Speaks 3+ languages\nM: Has been to Burning Man"}
            required
          />
          <div className="flex gap-2">
            <select name="tier" className="field w-40 px-3" defaultValue="M">
              <option value="E">Default: Easy</option>
              <option value="M">Default: Medium</option>
              <option value="H">Default: Hard</option>
            </select>
            <SubmitButton className="btn btn-red flex-1 py-2.5" pendingText="Adding…">Add prompts</SubmitButton>
          </div>
          <p className="text-xs text-muted">
            New prompts go on boards dealt from now on. Added them after guests joined? Re-deal below before the game opens.
          </p>
        </form>
      </Section>

      <Section title={`Prompts (${activeTotal} active)`} sub={`Easy ${tiers.E} · Medium ${tiers.M} · Hard ${tiers.H}. Fixing a typo updates every board instantly.`}>
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-santa">Show and edit all prompts</summary>
        <ul className="mt-2 divide-y divide-black/5">
          {prompts.map((p) => (
            <li key={p.id} className="py-2">
              <form action={updatePromptAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={p.id} />
                <input name="text" defaultValue={p.text} className="field min-w-0 flex-1 px-3 py-2 text-sm" maxLength={120} />
                <select name="tier" defaultValue={p.tier} className="field w-16 px-2 py-2 text-sm">
                  <option value="E">E</option>
                  <option value="M">M</option>
                  <option value="H">H</option>
                </select>
                <label className="flex items-center gap-1 text-xs text-muted">
                  <input type="checkbox" name="active" defaultChecked={p.active} /> On
                </label>
                <SubmitButton className="btn btn-light px-3 py-1.5 text-xs" pendingText="…">Save</SubmitButton>
                <span className="text-xs text-muted">on {Number(p.uses)} boards</span>
              </form>
              <form action={deletePromptAction} className="mt-1">
                <input type="hidden" name="id" value={p.id} />
                <button className="text-xs text-santa underline-offset-2 hover:underline">
                  {Number(p.uses) > 0 ? "Turn off for new boards" : "Delete"}
                </button>
              </form>
            </li>
          ))}
        </ul>
        </details>
      </Section>

      <Section title={`Players (${players.length})`} sub="Short codes, in case someone's phone dies.">
        {players.length === 0 ? (
          <p className="text-sm text-muted">No one has joined yet.</p>
        ) : (
          <ul className="divide-y divide-black/5 text-sm">
            {players.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="font-medium">{p.name}</span>
                  <span className="block truncate text-xs text-muted">{p.email}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="font-mono font-semibold tracking-widest text-santa">{p.short_code}</span>
                  <span className="block text-xs text-muted">
                    {p.dealt ? `${squaresById.get(p.id)?.squares ?? 0}/24` : "no board yet"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Recent scans" sub="Clear a square if someone filled it by mistake.">
        {fills.length === 0 ? (
          <p className="text-sm text-muted">No squares filled yet.</p>
        ) : (
          <ul className="divide-y divide-black/5 text-sm">
            {fills.map((f) => (
              <li key={`${f.owner_id}-${f.position}`} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="font-medium">{f.filler_name}</span>
                  <span className="text-muted"> → {f.owner_name}</span>
                  <span className="block truncate text-xs text-muted">
                    {time(f.filled_at)} · {f.text}
                  </span>
                </span>
                <form action={hostUnfillAction}>
                  <input type="hidden" name="owner" value={f.owner_id} />
                  <input type="hidden" name="position" value={f.position} />
                  <button className="btn btn-light shrink-0 px-3 py-1.5 text-xs">Clear</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Danger zone">
        <form action={redealAction}>
          <SubmitButton className="btn btn-light w-full py-2.5" pendingText="Re-dealing…" disabled={fillCount > 0}>
            Re-deal all boards
          </SubmitButton>
          <p className="mt-1 text-xs text-muted">
            {fillCount > 0
              ? "Not available once anyone has filled a square."
              : "Gives everyone a fresh board using the current prompts and mix."}
          </p>
        </form>
        <form action={resetAction} className="mt-4 space-y-2 border-t border-black/5 pt-4">
          <p className="text-sm">Reset deletes every player, board, and scan (prompts are kept). Use it after testing.</p>
          <div className="flex gap-2">
            <input name="confirm" className="field flex-1 px-3 py-2" placeholder="Type RESET" autoComplete="off" />
            <SubmitButton className="btn btn-red px-4 py-2 text-sm" pendingText="…">Reset game</SubmitButton>
          </div>
        </form>
      </Section>
    </main>
  );
}
