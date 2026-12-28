import { useState } from 'react';

const W = 640;
const H = 240;
const PAD = { top: 16, right: 20, bottom: 28, left: 44 };

/** Alege un pas „rotund” pentru axa verticală. */
function ticks(min, max) {
  const raw = (max - min) / 3 || 1;
  const step = [0.5, 1, 2, 5, 10, 20, 50, 100].find((s) => s >= raw) || raw;
  const from = Math.floor(min / step) * step;
  const to = Math.max(Math.ceil(max / step) * step, from + step);
  return Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
}

/** Grafic de evoluție în timp. `points`: [{ time: milisecunde, value, label }], ordonate după timp. */
export default function LineChart({ points, unit, title }) {
  const [active, setActive] = useState(null);
  const values = points.map((p) => p.value);
  const scale = ticks(Math.min(...values), Math.max(...values));
  const [lo, hi] = [scale[0], scale.at(-1)];
  const [t0, t1] = [points[0].time, points.at(-1).time];
  const x = (t) => (t1 === t0 ? W / 2 : PAD.left + ((t - t0) / (t1 - t0)) * (W - PAD.left - PAD.right));
  const y = (v) => H - PAD.bottom - ((v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);

  const onMove = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.time) - px) < Math.abs(x(points[best].time) - px)) best = i;
    });
    setActive(best);
  };
  const shown = active === null ? null : points[active];

  return (
    <figure className="line-chart">
      <figcaption>
        {title}
        <span className="line-readout">
          {shown ? `${shown.label}: ${shown.value} ${unit}` : `Ultima valoare: ${points.at(-1).value} ${unit}`}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${title}, de la ${points[0].value} la ${points.at(-1).value} ${unit}`}
        onPointerMove={onMove}
        onPointerLeave={() => setActive(null)}
      >
        {scale.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="grid" />
            <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <text x={x(t0)} y={H - 6} textAnchor={t0 === t1 ? 'middle' : 'start'}>
          {points[0].label}
        </text>
        {t0 !== t1 && (
          <text x={x(t1)} y={H - 6} textAnchor="end">
            {points.at(-1).label}
          </text>
        )}
        {shown && <line x1={x(shown.time)} x2={x(shown.time)} y1={PAD.top} y2={H - PAD.bottom} className="crosshair" />}
        <polyline points={points.map((p) => `${x(p.time)},${y(p.value)}`).join(' ')} className="line" />
        {points.map((p, i) => (
          <circle key={i} cx={x(p.time)} cy={y(p.value)} r={i === active ? 6 : 4} className="dot" />
        ))}
      </svg>
    </figure>
  );
}
