// Each player's seven stars form a random constellation seeded from their player id.
// Ported from the approved "Your Constellation" mockup. Pure and deterministic, safe in the browser.

export const SKY_W = 300;
export const SKY_H = 220;
const SKY_GAP = 56;

export type Pt = [number, number];
export interface Sky {
  pts: Pt[];
  edges: [number, number][];
}

function rng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashId(s: string | number): number {
  let h = 2166136261;
  for (const ch of String(s)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const cache = new Map<string, Sky>();
const D = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const orient = (p: Pt, q: Pt, s: Pt) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
const ang = (o: Pt, a: Pt, b: Pt) => {
  const u = [a[0] - o[0], a[1] - o[1]];
  const v = [b[0] - o[0], b[1] - o[1]];
  const c = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]));
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
};

function attempt(r: () => number): Sky | null {
  const P: Pt[] = [];
  let guard = 0;
  while (P.length < 7 && guard++ < 300) {
    const p: Pt = [r() * SKY_W, r() * SKY_H];
    if (P.every((q) => D(p, q) >= SKY_GAP)) P.push(p);
  }
  if (P.length < 7) return null;
  const crossing = (e: number[], f: number[]) => {
    if (e.some((v) => f.includes(v))) return false;
    const [a, b, c, d] = [P[e[0]], P[e[1]], P[f[0]], P[f[1]]];
    return orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0;
  };
  // the stars must spread out: convex hull covers at least 35% of the box
  const s = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const hull: Pt[] = [];
  for (const h of [s, s.slice().reverse()]) {
    const st: Pt[] = [];
    for (const p of h) {
      while (st.length > 1 && orient(st[st.length - 2], st[st.length - 1], p) <= 0) st.pop();
      st.push(p);
    }
    st.pop();
    hull.push(...st);
  }
  let area = 0;
  hull.forEach((p, i) => {
    const q = hull[(i + 1) % hull.length];
    area += p[0] * q[1] - q[0] * p[1];
  });
  if (Math.abs(area) / 2 < 0.35 * SKY_W * SKY_H) return null;
  // no three stars close to a straight line
  for (let a = 0; a < 7; a++)
    for (let b = 0; b < 7; b++)
      for (let c = b + 1; c < 7; c++) if (a !== b && a !== c && ang(P[a], P[b], P[c]) > 172) return null;
  // minimum spanning tree, then one extra edge, at most 3 lines per star
  const inT = [0];
  const E: [number, number][] = [];
  const deg = Array(7).fill(0);
  while (inT.length < 7) {
    let best: [number, number, number] | null = null;
    for (const a of inT)
      for (let b = 0; b < 7; b++)
        if (!inT.includes(b)) {
          const d = D(P[a], P[b]);
          if (!best || d < best[0]) best = [d, a, b];
        }
    if (!best) return null;
    E.push([best[1], best[2]]);
    deg[best[1]]++;
    deg[best[2]]++;
    inT.push(best[2]);
  }
  if (deg.some((d) => d > 3)) return null;
  const cand: [number, number, number][] = [];
  for (let a = 0; a < 7; a++)
    for (let b = a + 1; b < 7; b++)
      if (!E.some((e) => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))) cand.push([D(P[a], P[b]), a, b]);
  cand.sort((x, y) => x[0] - y[0]);
  const ex = cand.find(([, a, b]) => deg[a] < 3 && deg[b] < 3 && !E.some((e) => crossing(e, [a, b])));
  if (!ex) return null;
  E.push([ex[1], ex[2]]);
  // lines at one star are at least 25 degrees apart
  for (let v = 0; v < 7; v++) {
    const nb = E.filter((e) => e.includes(v)).map((e) => P[e[0] === v ? e[1] : e[0]]);
    for (let i = 0; i < nb.length; i++) for (let j = i + 1; j < nb.length; j++) if (ang(P[v], nb[i], nb[j]) < 25) return null;
  }
  // star order: walk the figure from its left-most star so the next star is usually next to a lit one
  const adj = P.map((_, v) =>
    E.filter((e) => e.includes(v))
      .map((e) => (e[0] === v ? e[1] : e[0]))
      .sort((a, b) => D(P[v], P[a]) - D(P[v], P[b])),
  );
  const start = P.reduce((m, p, i) => (p[0] < P[m][0] ? i : m), 0);
  const ord: number[] = [];
  const seen = new Set<number>();
  const walk = (v: number) => {
    seen.add(v);
    ord.push(v);
    adj[v].forEach((w) => {
      if (!seen.has(w)) walk(w);
    });
  };
  walk(start);
  const ix: Record<number, number> = {};
  ord.forEach((o, i) => (ix[o] = i));
  return {
    pts: ord.map((o) => [Math.round(P[o][0] * 10) / 10, Math.round(P[o][1] * 10) / 10] as Pt),
    edges: E.map((e) => [ix[e[0]], ix[e[1]]] as [number, number]),
  };
}

/** Fixed layout used only if 20000 random tries find no figure (never seen in practice). */
function fallback(r: () => number): Sky {
  const pts: Pt[] = [];
  for (let i = 0; i < 7; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    pts.push([30 + col * 120 + r() * 30, 25 + row * 85 + r() * 30]);
  }
  return { pts, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]] };
}

export function genSky(id: string | number): Sky {
  const key = String(id);
  const hit = cache.get(key);
  if (hit) return hit;
  const r = rng(hashId(key));
  let sky: Sky | null = null;
  for (let tries = 0; tries < 20000 && !sky; tries++) sky = attempt(r);
  const out = sky ?? fallback(r);
  cache.set(key, out);
  return out;
}
