// Night sky behind every Chrillion screen. Decorative only.

function dots(n: number, seed: number) {
  let s = seed;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  return Array.from({ length: n }, () => ({ x: r() * 100, y: r() * 100, r: 0.5 + r() * 1.1, o: 0.25 + r() * 0.6 }));
}

const DOTS = dots(90, 20261218);

export function Backdrop() {
  return (
    <svg className="chr-sky" data-decor="" aria-hidden="true" focusable="false" width="100%" height="100%">
      {DOTS.map((d, i) => (
        <circle key={i} cx={`${d.x}%`} cy={`${d.y}%`} r={d.r} fill="#EEF0F7" opacity={d.o} />
      ))}
    </svg>
  );
}

/** A row of rooftops with lit windows at the foot of the page. */
export function Roof() {
  const lit = [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1];
  return (
    <svg className="chr-roof" data-decor="" viewBox="0 0 390 64" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M0 64V34L60 14L125 32H170L200 22L250 36V6H264V36L300 26L330 34L390 24V64Z" fill="#03050D" />
      {lit.map((on, i) => (
        <rect key={i} x={20 + i * 30} y={46} width={9} height={9} fill={on ? "#FFC46B" : "#0A1226"} />
      ))}
    </svg>
  );
}
