'use client';

import { useEffect, useRef, useState } from 'react';
import { fmtEur } from '@/lib/money';
import { fmtMonth } from '@/lib/dates';

const RANGES = [
  ['tot', 'Tot istoricul'],
  ['ytd', 'Anul ăsta'],
  ['12', 'Ultimele 12 luni'],
];
const SERIES = [
  ['income', 'Venit', 'var(--chart-1)'],
  ['costs', 'Cheltuieli', 'var(--chart-2)'],
];
const H = 260;
const PAD = { top: 14, right: 16, bottom: 28, left: 62 };

// Trepte rotunde pentru axă: 0, 500, 1.000…
function ticksFor(max) {
  const raw = Math.max(max, 10000) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const s = [1, 2, 2.5, 5, 10].find((k) => k * mag >= raw) * mag;
  const n = Math.max(1, Math.ceil(max / s));
  return Array.from({ length: n + 1 }, (_, i) => i * s);
}
const monthYear = (m) => `${fmtMonth(m)} ${m.slice(0, 4)}`;

// Venitul și cheltuielile pe luni: `data` = [{ month, income, costs }], de la prima lună cu bani până azi.
// Treci cu mouse-ul (sau cu săgețile) peste o lună și îi vezi sumele. Tabelul de sub grafic are toate lunile.
export default function HistoryChart({ data, year }) {
  const [range, setRange] = useState('tot');
  const [on, setOn] = useState(null);
  const [w, setW] = useState(0);
  const box = useRef(null);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const rows = range === 'ytd' ? data.filter((d) => d.month.startsWith(String(year))) : range === '12' ? data.slice(-12) : data;
  const ticks = ticksFor(Math.max(0, ...rows.flatMap((d) => [d.income, d.costs])));
  const top = ticks.at(-1);
  const innerW = Math.max(1, w - PAD.left - PAD.right);
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i) => PAD.left + (rows.length === 1 ? innerW / 2 : (i / (rows.length - 1)) * innerW);
  const y = (v) => PAD.top + innerH - (v / top) * innerH;
  const every = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor(innerW / 76))));
  const hover = on !== null && rows[on] ? on : null;

  function track(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - PAD.left) / innerW) * (rows.length - 1));
    setOn(Math.min(rows.length - 1, Math.max(0, i || 0)));
  }
  function onKey(e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const from = hover ?? rows.length;
    setOn(Math.min(rows.length - 1, Math.max(0, from + (e.key === 'ArrowLeft' ? -1 : 1))));
  }

  return (
    <div>
      <div className="adm-filters">
        <div className="adm-tabs" role="group" aria-label="Perioada">
          {RANGES.map(([k, l]) => (
            <button key={k} type="button" className="chip" aria-pressed={range === k} onClick={() => (setRange(k), setOn(null))}>
              {l}
            </button>
          ))}
        </div>
        <ul className="adm-legend">
          {SERIES.map(([k, l, c]) => (
            <li key={k}>
              <i style={{ background: c }} />
              {l}
            </li>
          ))}
        </ul>
      </div>
      <div
        className="adm-plot"
        ref={box}
        style={{ height: H }}
        role="group"
        tabIndex={0}
        aria-label="Venit și cheltuieli pe luni. Săgețile stânga și dreapta trec prin luni."
        onPointerMove={track}
        onPointerDown={track}
        onPointerLeave={() => setOn(null)}
        onBlur={() => setOn(null)}
        onKeyDown={onKey}
      >
        {w > 0 && (
          <svg width={w} height={H} aria-hidden="true">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={w - PAD.right} y1={y(t)} y2={y(t)} className="adm-plot__grid" />
                <text x={PAD.left - 10} y={y(t) + 4} textAnchor="end">
                  {fmtEur(t)}
                </text>
              </g>
            ))}
            {rows.map((d, i) =>
              (rows.length - 1 - i) % every === 0 ? (
                <text key={d.month} x={x(i)} y={H - 8} textAnchor={rows.length > 1 && i === rows.length - 1 ? 'end' : i === 0 && rows.length > 1 ? 'start' : 'middle'}>
                  {monthYear(d.month)}
                </text>
              ) : null,
            )}
            {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} className="adm-plot__cross" />}
            {SERIES.map(([k, , c]) => (
              <g key={k}>
                <polyline points={rows.map((d, i) => `${x(i)},${y(d[k])}`).join(' ')} fill="none" stroke={c} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {(hover !== null || rows.length === 1) && <circle cx={x(hover ?? 0)} cy={y(rows[hover ?? 0][k])} r="5" fill={c} stroke="var(--surface)" strokeWidth="2" />}
              </g>
            ))}
          </svg>
        )}
        {hover !== null && (
          <div className="adm-plot__tip" role="status" style={x(hover) > w / 2 ? { right: w - x(hover) + 12 } : { left: x(hover) + 12 }}>
            <strong>{monthYear(rows[hover].month)}</strong>
            {SERIES.map(([k, l, c]) => (
              <span key={k}>
                <i style={{ background: c }} />
                {l} <b>{fmtEur(rows[hover][k])}</b>
              </span>
            ))}
          </div>
        )}
      </div>
      <details className="adm-more">
        <summary>Vezi cifrele pe luni</summary>
        <table className="adm-fin">
          <thead>
            <tr>
              <th>Luna</th>
              <th>Venit</th>
              <th>Cheltuieli</th>
              <th>Profit</th>
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((d) => (
              <tr key={d.month}>
                <td>{monthYear(d.month)}</td>
                <td>{fmtEur(d.income)}</td>
                <td>{fmtEur(d.costs)}</td>
                <td className={d.income < d.costs ? 'is-bad' : ''}>{fmtEur(d.income - d.costs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
