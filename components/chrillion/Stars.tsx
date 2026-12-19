"use client";

import { useId } from "react";
import { genSky } from "@/lib/chrillion/sky";
import { TIERS, type TierKey } from "@/lib/chrillion/game";

// One ladder of crystals. Each tier adds to the one before it: a soft point, a rounded 4-point star, a sharp 6-point
// crystal, a crystal with side branches, and the full gold snowflake with three pairs of branches, forked tips and a
// faceted centre. Drawn in a 100 by 100 box, lit from the top left.

const LIGHT = [-0.6, -0.8];
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c: number[]) => `rgb(${c.join(",")})`;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const HI = "#FFF4D6";
const TIP_GOLD = "#F2C46B";

interface ArmSpec {
  lit: number[];
  shade: number[];
  L: number;
  w0: number;
  w1: number;
  br: [number, number][];
  fork: boolean;
  tip?: string;
}

const ARM: Record<"icicle" | "deep_freeze" | "snowflake", ArmSpec> = {
  icicle: { lit: [236, 245, 255], shade: [150, 182, 242], L: 0.46, w0: 0.062, w1: 0.01, br: [], fork: false },
  deep_freeze: { lit: [196, 210, 255], shade: [96, 122, 226], L: 0.46, w0: 0.056, w1: 0.012, br: [[0.5, 0.13]], fork: false, tip: TIP_GOLD },
  snowflake: { lit: [255, 230, 168], shade: [217, 162, 74], L: 0.43, w0: 0.058, w1: 0.02, br: [[0.3, 0.14], [0.52, 0.12], [0.74, 0.08]], fork: true },
};

function taper(x0: number, y0: number, x1: number, y1: number, w0: number, w1: number): string {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l = Math.hypot(dx, dy);
  const nx = -dy / l;
  const ny = dx / l;
  return [
    [x0 + (nx * w0) / 2, y0 + (ny * w0) / 2],
    [x1 + (nx * w1) / 2, y1 + (ny * w1) / 2],
    [x1 - (nx * w1) / 2, y1 - (ny * w1) / 2],
    [x0 - (nx * w0) / 2, y0 - (ny * w0) / 2],
  ]
    .map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`)
    .join(" ");
}

function Arm({ sp, th }: { sp: ArmSpec; th: number }) {
  const S = 100;
  const c = 50;
  const L = S * sp.L;
  const a = (th * Math.PI) / 180;
  const d = [Math.sin(a), -Math.cos(a)];
  const lit = clamp01((d[0] * LIGHT[0] + d[1] * LIGHT[1]) * 0.5 + 0.5);
  const col = rgb(mix(sp.shade, sp.lit, lit));
  const w0 = Math.max(1.5, S * sp.w0);
  const w1 = Math.max(0.9, S * sp.w1);
  const y0 = c - S * 0.06;
  const parts: React.ReactNode[] = [<polygon key="m" points={taper(c, y0, c, c - L, w0, w1)} fill={col} />];
  if (sp.tip) {
    const f = 0.8;
    parts.push(<polygon key="t" points={taper(c, y0 + (c - L - y0) * f, c, c - L, w0 + (w1 - w0) * f, w1)} fill={sp.tip} />);
  }
  sp.br.forEach(([f, bl], i) => {
    const by = y0 - (L - S * 0.06) * f;
    const len = S * bl;
    [-1, 1].forEach((sg) => parts.push(<polygon key={`b${i}${sg}`} points={taper(c, by, c + sg * len * 0.62, by - len * 0.78, w0 * 0.62 * (1 - f * 0.4), w1 * 0.8)} fill={col} />));
  });
  if (sp.fork) [-1, 1].forEach((sg) => parts.push(<polygon key={`f${sg}`} points={taper(c, c - L * 0.8, c + sg * S * 0.045, c - L * 0.8 - S * 0.06, w0 * 0.5, w1 * 0.8)} fill={col} />));
  if (lit > 0.45) parts.push(<line key="h" x1={c - w0 * 0.4} y1={y0} x2={c - w1 * 0.4} y2={c - L} stroke={HI} strokeWidth={0.5} />);
  return <g transform={`rotate(${th} 50 50)`}>{parts}</g>;
}

function HexPlate({ r, litC, shadeC }: { r: number; litC: number[]; shadeC: number[] }) {
  const c = 50;
  return (
    <>
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const a0 = ((k * 60 - 120) * Math.PI) / 180;
        const a1 = a0 + Math.PI / 3;
        const am = (a0 + a1) / 2;
        const lit = clamp01((Math.cos(am) * LIGHT[0] + Math.sin(am) * LIGHT[1]) * 0.5 + 0.5);
        return (
          <polygon
            key={k}
            points={`${c},${c} ${c + Math.cos(a0) * r},${c + Math.sin(a0) * r} ${c + Math.cos(a1) * r},${c + Math.sin(a1) * r}`}
            fill={rgb(mix(shadeC, litC, lit))}
          />
        );
      })}
    </>
  );
}

/** The art for one tier in a 100 by 100 box. `id` makes gradient ids unique on the page. */
export function StarArt({ tier, id }: { tier: TierKey; id: string }) {
  if (tier === "slush") {
    return (
      <g>
        <defs>
          <radialGradient id={`${id}h`}>
            <stop offset="0" stopColor="#9AA6C4" stopOpacity=".34" />
            <stop offset=".45" stopColor="#9AA6C4" stopOpacity=".1" />
            <stop offset="1" stopColor="#9AA6C4" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}c`} cx=".4" cy=".35" r=".75">
            <stop offset="0" stopColor="#F1F4FB" />
            <stop offset=".45" stopColor="#B4BED6" />
            <stop offset="1" stopColor="#9AA6C4" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="42" fill={`url(#${id}h)`} />
        {[0, 1, 2, 3].map((k) => (
          <line key={k} x1="50" y1="38" x2="50" y2="28" stroke="rgba(201,211,238,.45)" strokeWidth="2" strokeLinecap="round" transform={`rotate(${k * 90} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="13" fill={`url(#${id}c)`} />
      </g>
    );
  }
  if (tier === "snowball") {
    const c = 50;
    const L = 34;
    const q = 7;
    let d = "";
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 - Math.PI / 2;
      const b = a + Math.PI / 4;
      const a2 = a + Math.PI / 2;
      const tx = c + Math.cos(a) * L;
      const ty = c + Math.sin(a) * L;
      d += `${k ? "" : `M${tx},${ty}`} Q${c + Math.cos(b) * q * 1.4},${c + Math.sin(b) * q * 1.4} ${c + Math.cos(a2) * L},${c + Math.sin(a2) * L}`;
    }
    return (
      <g>
        <defs>
          <radialGradient id={`${id}h`}>
            <stop offset="0" stopColor="#EEF0F7" stopOpacity=".24" />
            <stop offset=".5" stopColor="#EEF0F7" stopOpacity=".07" />
            <stop offset="1" stopColor="#EEF0F7" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="1" stopColor="#C3CCE4" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="44" fill={`url(#${id}h)`} />
        <path d={`${d} Z`} fill={`url(#${id}g)`} stroke="rgba(238,240,247,.95)" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="50" cy="50" r="7.5" fill="#FFFFFF" />
      </g>
    );
  }
  const sp = ARM[tier];
  const halo = tier === "snowflake" ? "242,196,107" : tier === "deep_freeze" ? "124,151,255" : "168,212,255";
  return (
    <g>
      <defs>
        <radialGradient id={`${id}h`}>
          <stop offset="0" stopColor={`rgb(${halo})`} stopOpacity=".3" />
          <stop offset=".5" stopColor={`rgb(${halo})`} stopOpacity=".1" />
          <stop offset="1" stopColor={`rgb(${halo})`} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill={`url(#${id}h)`} />
      {[0, 60, 120, 180, 240, 300].map((th) => (
        <Arm key={th} sp={sp} th={th} />
      ))}
      <HexPlate r={tier === "snowflake" ? 11.5 : tier === "deep_freeze" ? 8 : 7} litC={sp.lit} shadeC={sp.shade} />
      <circle cx="50" cy="50" r={tier === "snowflake" ? 3.2 : 2.6} fill="#FFFFFF" opacity=".92" />
    </g>
  );
}

const safeId = (s: string) => s.replace(/[^a-zA-Z0-9]/g, "");

/** A single tier star as its own SVG. A null tier draws the unlit ring (an answer that scored nothing). */
export function TierStar({ tier, size = 40, label }: { tier: TierKey | null; size?: number; label?: string }) {
  const id = safeId(useId());
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false" style={{ flex: "none", display: "block" }}>
      {tier ? <StarArt tier={tier} id={id} /> : <UnlitRing />}
    </svg>
  );
}

function UnlitRing() {
  return (
    <g fill="none" stroke="#7F8BB0" strokeWidth="2.4">
      <circle cx="50" cy="50" r="26" strokeDasharray="4 5" />
      <circle cx="50" cy="50" r="3" fill="#7F8BB0" stroke="none" />
    </g>
  );
}

/** Each player's own constellation. Star i is prompt i. undefined = not answered yet, null = scored nothing, else the tier. */
export function Constellation({
  seed,
  tiers,
  height = 140,
  starSize = 44,
  current,
  lines = true,
  testId = "constellation",
  dataKey = false,
  label = "Your constellation. Each star shows the tier of one answer.",
}: {
  seed: string | number;
  tiers: (TierKey | null | undefined)[];
  height?: number;
  starSize?: number;
  current?: number;
  lines?: boolean;
  testId?: string;
  dataKey?: boolean;
  label?: string;
}) {
  const sky = genSky(seed);
  const id = safeId(useId());
  const pad = 30;
  return (
    <svg
      data-testid={testId}
      data-key={dataKey ? "" : undefined}
      viewBox={`${-pad} ${-pad} ${300 + pad * 2} ${220 + pad * 2}`}
      width="100%"
      height={height}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={label}
      focusable="false"
      style={{ display: "block", overflow: "visible" }}
    >
      {lines &&
        sky.edges.map(([a, b], i) => {
          const both = tiers[a] && tiers[b];
          return (
            <line
              key={i}
              x1={sky.pts[a][0]}
              y1={sky.pts[a][1]}
              x2={sky.pts[b][0]}
              y2={sky.pts[b][1]}
              stroke={both ? "rgba(201,211,238,.55)" : "rgba(143,184,255,.2)"}
              strokeWidth={both ? 1.6 : 1.2}
              strokeDasharray={both ? undefined : "3 5"}
            />
          );
        })}
      {sky.pts.map(([x, y], i) => {
        const t = tiers[i];
        return (
          <g key={i} data-star={i} data-tier={t ?? (t === null ? "none" : "open")} transform={`translate(${x - starSize / 2} ${y - starSize / 2}) scale(${starSize / 100})`}>
            {t ? (
              <StarArt tier={t} id={`${id}s${i}`} />
            ) : t === null ? (
              <UnlitRing />
            ) : i === current ? (
              <g>
                <circle cx="50" cy="50" r="30" fill="rgba(238,240,247,.18)" />
                <circle cx="50" cy="50" r="14" fill="#EEF0F7" stroke="#C9D3EE" strokeWidth="4" />
              </g>
            ) : (
              <g fill="none" stroke="rgba(159,180,255,.75)" strokeWidth="4">
                <circle cx="50" cy="50" r="22" />
                <circle cx="50" cy="50" r="4" fill="rgba(159,180,255,.75)" stroke="none" />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function TierLegend() {
  return (
    <ul className="chr-ladder" aria-label="Tiers and points">
      {TIERS.map((t) => (
        <li key={t.key} data-tier={t.key}>
          <TierStar tier={t.key} size={44} />
          <span className="chr-ladder-name">
            {t.name}
            <small>{t.blurb}</small>
          </span>
          <span className="chr-ladder-pts">{t.points}</span>
        </li>
      ))}
    </ul>
  );
}
