"use client";

import { useEffect, useState } from "react";
import type { BoardOut } from "@/lib/chrillion/types";
import { api } from "./api";
import { Distribution } from "./Distribution";
import { Shell } from "./Shell";
import { Constellation } from "./Stars";
import { usePoll } from "./usePoll";

/** Large-screen board: live top 3 with their constellations, the distribution and the player count. Polls every 5 s. */
export function Tv() {
  const { data, error } = usePoll<BoardOut>(() => api.board(new URLSearchParams(window.location.search).get("e2e")), 5000);
  // Read after hydration so the server and the browser render the same first HTML.
  // NEXT_PUBLIC_SITE_URL, when set, is the address guests type. Else use the host this page was opened on.
  const [host, setHost] = useState("");
  useEffect(() => setHost(siteHost(process.env.NEXT_PUBLIC_SITE_URL) || window.location.host), []);
  return (
    <Shell wide>
      <main className="chr-tv" data-testid="tv">
        <header className="chr-tv-head">
          <div>
            <h1 className="chr-tv-title">Chrillion, live</h1>
            {host ? (
              <p className="chr-tv-join" data-testid="tv-join" data-key="">
                Play on your phone: {host}/chrillion
              </p>
            ) : null}
          </div>
          <p className="chr-tv-count" data-key="">
            <b data-testid="tv-count">{data ? data.count : 0}</b> {data?.count === 1 ? "player has" : "players have"} finished
          </p>
        </header>
        <section className="chr-tv-main" aria-label="Top 3">
          {data && data.top3.length ? (
            <ol className="chr-tv-list" data-key="" style={{ listStyle: "none" }}>
              {data.top3.map((p, i) => (
                <li key={p.id} className={`chr-tv-row${i === 0 ? " r1" : ""}`} data-testid={`tv-top-row-${i}`}>
                  <span className="chr-tv-rank">{p.rank}</span>
                  <span className="chr-tv-name" data-testid="tv-name">
                    {p.name}
                  </span>
                  <span className="chr-tv-sky">
                    <Constellation seed={p.id} tiers={p.tiers} height={150} starSize={74} label={`${p.name}'s constellation`} />
                  </span>
                  <span className="chr-tv-total" data-testid="tv-total">
                    {p.total}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <div className="chr-tv-wait" data-testid="tv-empty" data-key="">
              <p className="chr-tv-wait-big">Play on your phone</p>
              {host ? (
                <p className="chr-tv-wait-big chr-tv-wait-url">
                  <span className="chr-tv-host">{host}</span>
                  <span className="chr-tv-path">/chrillion</span>
                </p>
              ) : null}
              <p className="chr-tv-wait-small">{data ? "Waiting for the first guest to finish." : "Loading the board."}</p>
            </div>
          )}
        </section>
        <section className="chr-tv-side" aria-labelledby="chr-tv-dist-h">
          <h2 className="chr-h2" id="chr-tv-dist-h">
            Tonight&apos;s totals
          </h2>
          <Distribution buckets={data?.buckets ?? emptyBuckets()} tv />
          <p className="chr-tv-note">Total points, in groups of 100. {error ? "Connection lost. Trying again." : "Updates every 5 seconds."}</p>
        </section>
      </main>
    </Shell>
  );
}

/** "https://example.com/" becomes "example.com". */
function siteHost(url: string | undefined): string {
  return (url ?? "").trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/\/.*$/, "");
}

function emptyBuckets() {
  return Array.from({ length: 7 }, (_, i) => ({ from: i * 100, to: i === 6 ? 700 : i * 100 + 99, count: 0 }));
}
