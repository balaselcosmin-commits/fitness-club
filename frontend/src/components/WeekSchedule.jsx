import { useState } from 'react';
import ClassCard from './ClassCard.jsx';
import { WEEKDAYS, local, nowLocal } from '../utils/time.js';

const DAY_PARTS = [
  { name: 'Dimineață', until: 12 },
  { name: 'Prânz', until: 17 },
  { name: 'Seară', until: 24 },
];

/**
 * Orarul săptămânal în CSS Grid: o coloană pentru fiecare zi și un rând pentru fiecare parte a zilei.
 * Pe ecrane înguste rămâne vizibilă doar ziua aleasă din bara de zile.
 */
export default function WeekSchedule({ weekStart, classes, onSelect }) {
  const today = nowLocal();
  const todayIndex = today.hasSame(weekStart, 'week') ? today.weekday - 1 : -1;
  const [day, setDay] = useState(Math.max(0, todayIndex));
  const cell = (dayIndex, part) =>
    classes.filter((c) => {
      const start = local(c.startsAt);
      const partIndex = DAY_PARTS.findIndex((p) => start.hour < p.until);
      return start.weekday - 1 === dayIndex && partIndex === part;
    });
  const dayEmpty = !classes.some((c) => local(c.startsAt).weekday - 1 === day);

  return (
    <div className="week" data-day={day}>
      <span className="week-corner" />
      {WEEKDAYS.map((name, i) => (
        <button
          key={name}
          type="button"
          aria-label={`${name}, ${weekStart.plus({ days: i }).day}`}
          aria-pressed={i === day}
          onClick={() => setDay(i)}
          className={`week-day${i === todayIndex ? ' today' : ''}`}
          style={{ gridColumn: i + 2 }}
        >
          <span className="week-day-name">
            {name.slice(0, 3)}
            <span className="week-day-rest">{name.slice(3)}</span>
          </span>
          <span className="week-day-num">{weekStart.plus({ days: i }).day}</span>
        </button>
      ))}
      {DAY_PARTS.map((part, p) => (
        <section key={part.name} className="week-part" aria-label={part.name}>
          <h3 className="week-part-name">{part.name}</h3>
          {WEEKDAYS.map((name, i) => (
            <div key={name} className="week-cell" data-shown={i === day} data-empty={!cell(i, p).length}>
              {cell(i, p).map((c) => (
                <ClassCard key={c._id} gymClass={c} onSelect={onSelect} />
              ))}
            </div>
          ))}
        </section>
      ))}
      {dayEmpty && <p className="week-day-empty">Nicio clasă în această zi.</p>}
    </div>
  );
}
