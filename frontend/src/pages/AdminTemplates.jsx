import { useState } from 'react';
import { adminApi } from '../api/endpoints.js';
import ClassForm from '../components/ClassForm.jsx';
import Loadable from '../components/Loadable.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { plural } from '../utils/labels.js';
import { WEEKDAYS, formatDay, formatTime } from '../utils/time.js';

export default function AdminTemplates() {
  const toast = useToast();
  const state = useLoad(adminApi.templates);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const generate = async () => {
    setBusy(true);
    try {
      setResult(await adminApi.generate());
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const add = async (data) => {
    await adminApi.addTemplate(data);
    toast('Șablonul a fost adăugat. Generează orarul ca să apară clasele.');
    setAdding(false);
    state.reload();
  };
  const toggle = async (t) => {
    try {
      await adminApi.updateTemplate(t._id, { active: !t.active });
    } catch (err) {
      toast(err.message, 'error');
    }
    state.reload();
  };
  const remove = async (id) => {
    try {
      await adminApi.removeTemplate(id);
      toast('Șablonul a fost șters. Clasele deja generate rămân în orar.');
    } catch (err) {
      toast(err.message, 'error');
    }
    state.reload();
  };

  return (
    <>
      <div className="toolbar">
        <p className="muted">
          Generarea creează clasele pentru următoarele 4 săptămâni și nu le dublează pe cele existente.
        </p>
        <button type="button" className="btn btn-quiet" onClick={() => setAdding(true)}>
          Adaugă șablon
        </button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={generate}>
          Generează orarul
        </button>
      </div>
      <div role="status">
        {result && (
          <div className={result.skipped.length ? 'alert' : 'alert alert-ok'}>
            <p>
              {plural(result.created, 'clasă nouă', 'clase noi')},{' '}
              {plural(result.existing, 'clasă exista', 'clase existau')} deja.
            </p>
            {result.skipped.length > 0 && (
              <ul>
                {result.skipped.map((s) => (
                  <li key={s.title + s.startsAt}>
                    {s.title}, {formatDay(s.startsAt)}, {formatTime(s.startsAt)}: {s.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <Loadable state={state} empty="Nu există șabloane. Adaugă primul șablon săptămânal.">
        {(templates) => (
          <div className="panel table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ziua</th>
                  <th>Ora</th>
                  <th>Clasa</th>
                  <th>Antrenor</th>
                  <th>Sala</th>
                  <th>Locuri</th>
                  <th>
                    <span className="sr-only">Acțiuni</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {templates.map((t) => (
                  <tr key={t._id} className={t.active ? undefined : 'inactive'}>
                    <td>{WEEKDAYS[t.weekday - 1]}</td>
                    <td>{t.startTime}</td>
                    <th scope="row">
                      {t.title}
                      <small>{t.durationMinutes} min</small>
                    </th>
                    <td>{t.trainer?.name}</td>
                    <td>{t.room}</td>
                    <td>{t.capacity}</td>
                    <td className="actions">
                      <button
                        type="button"
                        className="btn btn-quiet"
                        onClick={() => toggle(t)}
                        aria-label={`${t.active ? 'Oprește' : 'Pornește'} șablonul ${t.title}, ${WEEKDAYS[t.weekday - 1]} ${t.startTime}`}
                      >
                        {t.active ? 'Oprește' : 'Pornește'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-quiet"
                        onClick={() => remove(t._id)}
                        aria-label={`Șterge șablonul ${t.title}, ${WEEKDAYS[t.weekday - 1]} ${t.startTime}`}
                      >
                        Șterge
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Loadable>
      {adding && (
        <Modal title="Șablon săptămânal" onClose={() => setAdding(false)}>
          <ClassForm role="admin" recurring submitLabel="Adaugă șablonul" onSubmit={add} />
        </Modal>
      )}
    </>
  );
}
