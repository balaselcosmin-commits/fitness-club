import { CLASS_TYPES, plural } from '../utils/labels.js';
import { formatTime } from '../utils/time.js';

/** Starea locurilor din punctul de vedere al utilizatorului curent. */
function availability(c) {
  if (c.status === 'cancelled') return { text: 'Anulată', tone: 'off' };
  if (c.myBooking?.status === 'booked') return { text: 'Rezervată', tone: 'mine' };
  if (c.myBooking) return { text: 'Pe lista de așteptare', tone: 'wait' };
  if (c.freeSpots === 0) {
    return { text: c.waitlistCount ? `Plină, ${c.waitlistCount} în așteptare` : 'Plină', tone: 'full' };
  }
  return { text: plural(c.freeSpots, 'loc liber', 'locuri libere'), tone: 'free' };
}

/** O clasă din orar. Culoarea arată tipul, iar bara arată cât este ocupată. */
export default function ClassCard({ gymClass: c, onSelect, when }) {
  const { text, tone } = availability(c);
  const past = new Date(c.startsAt) <= new Date();
  return (
    <button
      type="button"
      className={`class-card type-${c.type} tone-${tone}${past ? ' past' : ''}`}
      onClick={() => onSelect(c)}
    >
      <span className="class-time">
        {when && <span className="class-when">{when} </span>}
        {formatTime(c.startsAt)}–{formatTime(c.endsAt)}
      </span>
      <span className="class-title">{c.title}</span>
      <span className="class-meta">{c.trainer?.name}</span>
      <span className="class-meta">{c.room}</span>
      <span className="class-spots">{text}</span>
      <span className="class-fill" aria-hidden="true">
        <span style={{ width: `${Math.min(100, (c.bookedCount / c.capacity) * 100)}%` }} />
      </span>
      <span className="sr-only">{CLASS_TYPES[c.type]}</span>
    </button>
  );
}
