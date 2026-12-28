import { useCallback, useState } from 'react';
import BookingDialog from '../components/BookingDialog.jsx';
import Loadable from '../components/Loadable.jsx';
import WeekNav from '../components/WeekNav.jsx';
import WeekSchedule from '../components/WeekSchedule.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { loadClasses } from '../utils/bookings.js';
import { CLASS_TYPES } from '../utils/labels.js';
import { nowLocal, weekRange } from '../utils/time.js';

export default function SchedulePage() {
  const { user, checking } = useAuth();
  const [weekStart, setWeekStart] = useState(() => nowLocal().startOf('week'));
  const [type, setType] = useState('');
  const [selected, setSelected] = useState(null);
  const load = useCallback(
    () => (checking ? new Promise(() => {}) : loadClasses(user, weekRange(weekStart))),
    [weekStart, user, checking],
  );
  const state = useLoad(load);

  return (
    <>
      <h1>Orarul claselor</h1>
      <div className="toolbar">
        <WeekNav weekStart={weekStart} onChange={setWeekStart} />
        <div className="chips" role="group" aria-label="Filtrează după tip">
          {[['', 'Toate'], ...Object.entries(CLASS_TYPES)].map(([value, name]) => (
            <button key={value} type="button" aria-pressed={type === value} onClick={() => setType(value)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <Loadable
        state={state}
        isEmpty={(d) => !d.some((c) => !type || c.type === type)}
        empty={
          type
            ? `Nu există clase de ${CLASS_TYPES[type]} în această săptămână.`
            : 'Orarul acestei săptămâni nu a fost publicat încă.'
        }
      >
        {(classes) => (
          <WeekSchedule
            key={weekStart.toISODate()}
            weekStart={weekStart}
            onSelect={setSelected}
            classes={classes.filter((c) => !type || c.type === type)}
          />
        )}
      </Loadable>
      {selected && <BookingDialog gymClass={selected} onClose={() => setSelected(null)} onChanged={state.reload} />}
    </>
  );
}
