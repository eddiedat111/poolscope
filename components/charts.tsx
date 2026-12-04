"use client";

/** Lightweight inline-SVG charts (no chart library). */

const W = 640;
const H = 220;
const PAD = { top: 14, right: 14, bottom: 26, left: 56 };

function scale(values: number[], min: number, max: number) {
  const span = max - min || 1;
  return (v: number) => min + ((v - min) / span) * (max - min);
}

export function LineChart({
  points,
  formatY,
  formatX,
  color = "#38bdf8",
  height = H,
}: {
  points: { x: number; y: number }[];
  formatY: (v: number) => string;
  formatX: (v: number) => string;
  color?: string;
  height?: number;
}) {
  if (points.length < 2) return <p className="muted small">Not enough data.</p>;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const yMin = Math.min(...ys);
  const yMax = Math.max(...ys);
  const yPad = (yMax - yMin) * 0.08 || yMax * 0.05 || 1;
  const sx = (x: number) =>
    PAD.left + ((x - xMin) / (xMax - xMin || 1)) * (W - PAD.left - PAD.right);
  const sy = (y: number) =>
    height -
    PAD.bottom -
    ((y - (yMin - yPad)) / (yMax - yMin + 2 * yPad || 1)) *
      (height - PAD.top - PAD.bottom);
  const path = points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ");
  const ticks = [yMin, (yMin + yMax) / 2, yMax];
  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${height}`} role="img">
        {ticks.map((t, i) => (
          <g key={i}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={sy(t)}
              y2={sy(t)}
              stroke="#22304f"
              strokeDasharray="3 4"
            />
            <text x={PAD.left - 6} y={sy(t) + 4} fill="#8ea3c4" fontSize="11" textAnchor="end">
              {formatY(t)}
            </text>
          </g>
        ))}
        <polyline points={path} fill="none" stroke={color} strokeWidth="2" />
        <text x={PAD.left} y={height - 6} fill="#8ea3c4" fontSize="11">
          {formatX(xMin)}
        </text>
        <text x={W - PAD.right} y={height - 6} fill="#8ea3c4" fontSize="11" textAnchor="end">
          {formatX(xMax)}
        </text>
      </svg>
    </div>
  );
}

export function BarChart({
  bars,
  formatY,
  formatX,
  color = "#2dd4bf",
  dimmed,
  height = H,
}: {
  bars: { x: number; y: number }[];
  formatY: (v: number) => string;
  formatX: (v: number) => string;
  color?: string;
  /** indexes rendered dimmed (e.g. out-of-range days) */
  dimmed?: Set<number>;
  height?: number;
}) {
  if (bars.length === 0) return <p className="muted small">No data.</p>;
  const yMax = Math.max(...bars.map((b) => b.y), 0) || 1;
  const innerW = W - PAD.left - PAD.right;
  const bw = innerW / bars.length;
  const sy = (y: number) =>
    height - PAD.bottom - (y / yMax) * (height - PAD.top - PAD.bottom);
  const ticks = [0, yMax / 2, yMax];
  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${height}`} role="img">
        {ticks.map((t, i) => (
          <g key={i}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={sy(t)}
              y2={sy(t)}
              stroke="#22304f"
              strokeDasharray="3 4"
            />
            <text x={PAD.left - 6} y={sy(t) + 4} fill="#8ea3c4" fontSize="11" textAnchor="end">
              {formatY(t)}
            </text>
          </g>
        ))}
        {bars.map((b, i) => (
          <rect
            key={i}
            x={PAD.left + i * bw + 0.5}
            y={sy(b.y)}
            width={Math.max(1, bw - 1)}
            height={height - PAD.bottom - sy(b.y)}
            fill={color}
            opacity={dimmed?.has(i) ? 0.25 : 0.9}
          />
        ))}
        <text x={PAD.left} y={height - 6} fill="#8ea3c4" fontSize="11">
          {formatX(bars[0].x)}
        </text>
        <text x={W - PAD.right} y={height - 6} fill="#8ea3c4" fontSize="11" textAnchor="end">
          {formatX(bars[bars.length - 1].x)}
        </text>
      </svg>
    </div>
  );
}

/**
 * Net-vs-HODL curve across price ratios. X axis is log-spaced by ratio so
 * -50% and +100% sit symmetric around 0%.
 */
export function NetCurveChart({
  points,
  formatY,
  height = H,
}: {
  points: { ratio: number; net: number }[];
  formatY: (v: number) => string;
  height?: number;
}) {
  if (points.length < 2) return <p className="muted small">Not enough data.</p>;
  const logMin = Math.log(Math.min(...points.map((p) => p.ratio)));
  const logMax = Math.log(Math.max(...points.map((p) => p.ratio)));
  const nets = points.map((p) => p.net);
  const yMin = Math.min(...nets, 0);
  const yMax = Math.max(...nets, 0);
  const yPad = (yMax - yMin) * 0.1 || 1;
  const sx = (r: number) =>
    PAD.left + ((Math.log(r) - logMin) / (logMax - logMin || 1)) * (W - PAD.left - PAD.right);
  const sy = (y: number) =>
    height -
    PAD.bottom -
    ((y - (yMin - yPad)) / (yMax - yMin + 2 * yPad || 1)) *
      (height - PAD.top - PAD.bottom);
  const path = points.map((p) => `${sx(p.ratio)},${sy(p.net)}`).join(" ");
  const xTicks = [0.5, 0.75, 1, 1.5, 2].filter(
    (r) => r >= Math.exp(logMin) && r <= Math.exp(logMax),
  );
  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${height}`} role="img">
        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={sy(0)}
          y2={sy(0)}
          stroke="#8ea3c4"
          strokeWidth="1"
        />
        <text x={PAD.left - 6} y={sy(0) + 4} fill="#8ea3c4" fontSize="11" textAnchor="end">
          {formatY(0)}
        </text>
        <text x={PAD.left - 6} y={sy(yMax) + 4} fill="#8ea3c4" fontSize="11" textAnchor="end">
          {formatY(yMax)}
        </text>
        <text x={PAD.left - 6} y={sy(yMin) + 4} fill="#8ea3c4" fontSize="11" textAnchor="end">
          {formatY(yMin)}
        </text>
        <polyline points={path} fill="none" stroke="#2dd4bf" strokeWidth="2" />
        <line
          x1={sx(1)}
          x2={sx(1)}
          y1={PAD.top}
          y2={height - PAD.bottom}
          stroke="#22304f"
          strokeDasharray="3 4"
        />
        {xTicks.map((r) => (
          <text
            key={r}
            x={sx(r)}
            y={height - 6}
            fill="#8ea3c4"
            fontSize="11"
            textAnchor="middle"
          >
            {r === 1 ? "0%" : `${r > 1 ? "+" : ""}${Math.round((r - 1) * 100)}%`}
          </text>
        ))}
      </svg>
    </div>
  );
}
