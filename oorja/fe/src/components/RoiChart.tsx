import type { YearRow } from "../lib/roi";

interface Props {
  years: YearRow[];
  netCost: number;
  payback: number | null;
}

const W = 640, H = 250, L = 64, R = 16, T = 14, B = 30;
const fmt = (v: number) =>
  (v < 0 ? "−" : "") + "₹" + (Math.abs(v) >= 1e5 ? (Math.abs(v) / 1e5).toFixed(1) + "L" : Math.round(Math.abs(v) / 1000) + "k");

export function RoiChart({ years, netCost, payback }: Props) {
  const life = years.length || 1;
  const pts: [number, number][] = [[0, -netCost], ...years.map((y) => [y.year, y.cumulative] as [number, number])];
  const ys = pts.map((p) => p[1]);
  const min = Math.min(0, ...ys), max = Math.max(0, ...ys), span = max - min || 1;
  const X = (x: number) => L + (x / life) * (W - L - R);
  const Y = (y: number) => T + (1 - (y - min) / span) * (H - T - B);
  const step = life > 15 ? 5 : life > 8 ? 2 : 1;
  const xt: number[] = [];
  for (let x = 0; x <= life; x += step) xt.push(x);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cumulative net savings by year" className="roi-chart-svg">
      {[0, 1, 2, 3, 4].map((i) => {
        const v = min + (span * i) / 4;
        return (
          <g key={i}>
            <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
            <text x={L - 8} y={Y(v) + 4} textAnchor="end">{fmt(v)}</text>
          </g>
        );
      })}
      <line x1={L} x2={W - R} y1={Y(0)} y2={Y(0)} stroke="var(--ink)" strokeOpacity={0.5} strokeDasharray="4 4" />
      {xt.map((x) => (
        <text key={x} x={X(x)} y={H - 8} textAnchor="middle">Yr {x}</text>
      ))}
      <polyline
        fill="none"
        stroke="var(--green)"
        strokeWidth={3}
        strokeLinejoin="round"
        points={pts.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ")}
      />
      {payback !== null && (
        <>
          <circle cx={X(payback)} cy={Y(0)} r={6} fill="var(--white)" stroke="var(--green)" strokeWidth={3} />
          <text x={Math.min(X(payback) + 10, W - 90)} y={Y(0) - 12} className="roi-pb-label">
            Payback {payback.toFixed(1)} yrs
          </text>
        </>
      )}
    </svg>
  );
}
