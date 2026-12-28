import { DateTime } from 'luxon';
import { progressApi } from '../api/endpoints.js';
import Field from '../components/Field.jsx';
import LineChart from '../components/LineChart.jsx';
import Loadable from '../components/Loadable.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { useLoad } from '../hooks/useLoad.js';
import { nowLocal } from '../utils/time.js';
import { validateProgress } from '../utils/validators.js';

const dayLabel = (date) => DateTime.fromISO(date).setLocale('ro').toFormat('d LLL');

/** Punctele graficului pentru un câmp; zilele fără valoare sunt omise. */
const series = (entries, key) =>
  entries
    .filter((e) => e[key] !== undefined)
    .map((e) => ({ time: DateTime.fromISO(e.date).toMillis(), value: e[key], label: dayLabel(e.date) }));

export default function ProgressPage() {
  const toast = useToast();
  const state = useLoad(progressApi.list);
  const empty = { date: nowLocal().toISODate(), weightKg: '', workoutMinutes: '', note: '' };
  const form = useForm(empty, validateProgress, async (v, reset) => {
    await progressApi.add({
      date: v.date,
      ...(v.weightKg !== '' && { weightKg: Number(v.weightKg) }),
      ...(v.workoutMinutes !== '' && { workoutMinutes: Number(v.workoutMinutes) }),
      ...(v.note.trim() && { note: v.note.trim() }),
    });
    reset();
    state.reload();
  });
  const remove = async (id) => {
    try {
      await progressApi.remove(id);
      state.reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <>
      <h1>Progresul meu</h1>
      <form className="panel form-row" onSubmit={form.onSubmit} noValidate>
        <Field label="Data" type="date" {...form.field('date')} />
        <Field label="Greutate (kg)" type="number" step="0.1" inputMode="decimal" {...form.field('weightKg')} />
        <Field label="Antrenament (minute)" type="number" {...form.field('workoutMinutes')} />
        <Field label="Notă" maxLength={200} {...form.field('note')} />
        <button type="submit" className="btn btn-primary" disabled={form.busy}>
          Adaugă
        </button>
        {form.errors.form && (
          <p className="alert" role="alert">
            {form.errors.form}
          </p>
        )}
      </form>
      <Loadable state={state} empty="Adaugă prima înregistrare ca să vezi evoluția.">
        {(entries) => {
          const weight = series(entries, 'weightKg');
          const workouts = series(entries, 'workoutMinutes');
          return (
            <>
              <div className="charts">
                {weight.length > 0 && (
                  <div className="panel">
                    <LineChart title="Greutate" unit="kg" points={weight} />
                  </div>
                )}
                {workouts.length > 0 && (
                  <div className="panel">
                    <LineChart title="Durata antrenamentelor" unit="min" points={workouts} />
                  </div>
                )}
              </div>
              <div className="panel table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Greutate</th>
                      <th>Antrenament</th>
                      <th>Notă</th>
                      <th>
                        <span className="sr-only">Acțiuni</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.toReversed().map((e) => (
                      <tr key={e._id}>
                        <td>{dayLabel(e.date)}</td>
                        <td>{e.weightKg !== undefined ? `${e.weightKg} kg` : '–'}</td>
                        <td>{e.workoutMinutes !== undefined ? `${e.workoutMinutes} min` : '–'}</td>
                        <td>{e.note || '–'}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-quiet"
                            aria-label={`Șterge înregistrarea din ${dayLabel(e.date)}`}
                            onClick={() => remove(e._id)}
                          >
                            Șterge
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          );
        }}
      </Loadable>
    </>
  );
}
