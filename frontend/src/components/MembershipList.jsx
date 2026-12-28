import { MEMBERSHIP_STATUS, plural } from '../utils/labels.js';
import { formatDate } from '../utils/time.js';

/** Abonamentele unui membru, cu starea calculată de server. */
export default function MembershipList({ items }) {
  return (
    <ul className="rows">
      {items.map((m) => (
        <li key={m._id}>
          <span>
            <strong>{m.planName}</strong>
            <small>
              {formatDate(m.startsAt)} – {formatDate(m.endsAt)}
            </small>
          </span>
          <span>
            {m.entriesLeft === null ? 'Nelimitat' : plural(m.entriesLeft, 'intrare rămasă', 'intrări rămase')}
          </span>
          <span className={`tag tag-${m.state}`}>{MEMBERSHIP_STATUS[m.state]}</span>
        </li>
      ))}
    </ul>
  );
}
