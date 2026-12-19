import type { Bucket } from "@/lib/chrillion/types";
import { bucketIndex } from "@/lib/chrillion/stats";

/** Bars of tonight's totals in groups of 100 points. `youTotal` marks the viewer's group. */
export function Distribution({ buckets, youTotal, tv = false }: { buckets: Bucket[]; youTotal?: number | null; tv?: boolean }) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const you = youTotal == null ? -1 : bucketIndex(youTotal);
  return (
    <div className={`chr-dist${tv ? " tv" : ""}`} data-testid={tv ? "tv-dist" : "dist"} data-key="" role="img" aria-label={`Totals tonight: ${buckets.map((b) => `${b.count} players at ${b.from} to ${b.to}`).join(", ")}`}>
      <div className="chr-dist-cols">
        {buckets.map((b, i) => (
          <div key={b.from} className={`chr-dist-col${i === you ? " you" : ""}`}>
            {i === you ? (
              <span className="chr-you-pill" data-testid="you-marker">
                You
              </span>
            ) : null}
            <span className="chr-dist-n" style={{ visibility: b.count ? "visible" : "hidden" }}>
              {b.count}
            </span>
            <span className="chr-dist-bar" style={{ height: `calc(${(b.count / max).toFixed(3)} * var(--bar-max))`, minHeight: b.count ? 6 : 2 }} />
            <span className="chr-dist-x">{b.from}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
