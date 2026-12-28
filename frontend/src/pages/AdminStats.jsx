import { useCallback, useState } from 'react';
import { adminApi } from '../api/endpoints.js';
import BarList from '../components/BarList.jsx';
import Field from '../components/Field.jsx';
import Loadable from '../components/Loadable.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { formatPercent, plural } from '../utils/labels.js';

export default function AdminStats() {
  const [days, setDays] = useState('30');
  const state = useLoad(useCallback(() => adminApi.stats(days), [days]));

  return (
    <>
      <div className="toolbar">
        <Field label="Perioada" as="select" value={days} onChange={(e) => setDays(e.target.value)}>
          <option value="7">Ultimele 7 zile</option>
          <option value="30">Ultimele 30 de zile</option>
          <option value="90">Ultimele 90 de zile</option>
        </Field>
      </div>
      <Loadable state={state} isEmpty={(s) => !s.classes} empty="Nu au avut loc clase în această perioadă.">
        {(s) => (
          <>
            <dl className="figures">
              <div>
                <dt>Clase ținute</dt>
                <dd>{s.classes}</dd>
              </div>
              <div>
                <dt>Rezervări</dt>
                <dd>{s.bookings}</dd>
              </div>
              <div>
                <dt>Grad de ocupare</dt>
                <dd>{formatPercent(s.occupancyRate)}</dd>
              </div>
              <div>
                <dt>Prezență din cele notate</dt>
                <dd>{formatPercent(s.attendanceRate)}</dd>
              </div>
            </dl>
            <div className="charts">
              <section className="panel">
                <h2>Ocupare pe clasă</h2>
                <BarList
                  title="Ocupare pe clasă"
                  label="Clasa"
                  rows={s.byClass.map((r) => ({ ...r, label: r.key })).sort((a, b) => b.rate - a.rate)}
                />
              </section>
              <section className="panel">
                <h2>Ocupare pe ora de început</h2>
                <BarList
                  title="Ocupare pe ora de început"
                  label="Ora"
                  rows={s.byHour.map((r) => ({
                    ...r,
                    label: `${String(r.key).padStart(2, '0')}:00–${String(r.key).padStart(2, '0')}:59`,
                  }))}
                />
              </section>
              <section className="panel">
                <h2>Cei mai activi membri</h2>
                {s.topMembers.length ? (
                  <ol className="top">
                    {s.topMembers.map((m) => (
                      <li key={m._id}>
                        <span>{m.name}</span> <strong>{plural(m.visits, 'prezență', 'prezențe')}</strong>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>Nu a fost notată nicio prezență.</p>
                )}
              </section>
            </div>
          </>
        )}
      </Loadable>
    </>
  );
}
