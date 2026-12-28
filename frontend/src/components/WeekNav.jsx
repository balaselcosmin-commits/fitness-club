import { nowLocal, weekLabel } from '../utils/time.js';

export default function WeekNav({ weekStart, onChange }) {
  const current = nowLocal().startOf('week');
  return (
    <div className="week-nav" role="group" aria-label="Alege săptămâna">
      <button
        type="button"
        className="btn btn-quiet"
        aria-label="Săptămâna anterioară"
        onClick={() => onChange(weekStart.minus({ weeks: 1 }))}
      >
        ←
      </button>
      <strong aria-live="polite">{weekLabel(weekStart)}</strong>
      <button
        type="button"
        className="btn btn-quiet"
        aria-label="Săptămâna următoare"
        onClick={() => onChange(weekStart.plus({ weeks: 1 }))}
      >
        →
      </button>
      {!weekStart.hasSame(current, 'day') && (
        <button type="button" className="btn btn-quiet" onClick={() => onChange(current)}>
          Săptămâna aceasta
        </button>
      )}
    </div>
  );
}
