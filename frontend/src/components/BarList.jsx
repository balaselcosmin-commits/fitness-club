import { formatPercent, plural } from '../utils/labels.js';

/** Grad de ocupare pe categorii: bare orizontale pe o scară fixă 0–100%, cu valoarea scrisă lângă ele. */
export default function BarList({ title, label, rows }) {
  return (
    <table className="bars" aria-label={title}>
      <thead className="sr-only">
        <tr>
          <th>{label}</th>
          <th aria-hidden="true" />
          <th>Ocupare</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr
            key={r.label}
            title={`${plural(r.classes, 'clasă', 'clase')}, ${plural(r.booked, 'rezervare', 'rezervări')} din ${plural(r.capacity, 'loc', 'locuri')}`}
          >
            <th scope="row">{r.label}</th>
            <td className="bar-cell" aria-hidden="true">
              <span className="bar" style={{ width: `${r.rate * 100}%` }} />
            </td>
            <td className="bar-value">
              {formatPercent(r.rate)}
              <small>
                {r.booked}/{r.capacity}
              </small>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
