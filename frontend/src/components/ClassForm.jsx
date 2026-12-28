import { useCallback } from 'react';
import { adminApi } from '../api/endpoints.js';
import { useForm } from '../hooks/useForm.js';
import { useLoad } from '../hooks/useLoad.js';
import { CLASS_TYPES, ROOMS } from '../utils/labels.js';
import { WEEKDAYS, local, toUtcIso } from '../utils/time.js';
import { validateClass } from '../utils/validators.js';
import Field from './Field.jsx';

const EMPTY = {
  title: '',
  type: 'yoga',
  room: ROOMS[0],
  trainer: '',
  date: '',
  weekday: '1',
  startTime: '18:00',
  durationMinutes: '60',
  capacity: '12',
};

function fromClass(c) {
  const start = local(c.startsAt);
  return {
    ...EMPTY,
    title: c.title,
    type: c.type,
    room: c.room,
    trainer: c.trainer?._id || '',
    date: start.toISODate(),
    startTime: start.toFormat('HH:mm'),
    durationMinutes: String((new Date(c.endsAt) - new Date(c.startsAt)) / 60000),
    capacity: String(c.capacity),
  };
}

/** Formular comun pentru o clasă (cu dată) și pentru un șablon recurent (cu ziua săptămânii). */
export default function ClassForm({ role, initial, recurring = false, submitLabel, onSubmit }) {
  const needsTrainer = role === 'admin';
  const loadTrainers = useCallback(
    () =>
      needsTrainer
        ? adminApi.users({ role: 'trainer', limit: 100 }).then((r) => r.items.filter((t) => t.active))
        : Promise.resolve([]),
    [needsTrainer],
  );
  const trainers = useLoad(loadTrainers);
  const form = useForm(
    initial ? fromClass(initial) : EMPTY,
    (v) => validateClass(v, { needsTrainer, recurring }),
    (v) =>
      onSubmit({
        title: v.title,
        type: v.type,
        room: v.room,
        capacity: Number(v.capacity),
        durationMinutes: Number(v.durationMinutes),
        ...(needsTrainer && { trainer: v.trainer }),
        ...(recurring
          ? { weekday: Number(v.weekday), startTime: v.startTime }
          : { startsAt: toUtcIso(v.date, v.startTime) }),
      }),
  );
  return (
    <form className="form-grid" onSubmit={form.onSubmit} noValidate>
      <Field label="Titlu" {...form.field('title')} />
      <Field label="Tip" as="select" {...form.field('type')}>
        {Object.entries(CLASS_TYPES).map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </Field>
      <Field label="Sala" as="select" {...form.field('room')}>
        {ROOMS.map((room) => (
          <option key={room}>{room}</option>
        ))}
      </Field>
      {needsTrainer && (
        <Field label="Antrenor" as="select" hint={trainers.error?.message} {...form.field('trainer')}>
          <option value="">Alege antrenorul</option>
          {trainers.data?.map((t) => (
            <option key={t._id} value={t._id}>
              {t.name}
            </option>
          ))}
        </Field>
      )}
      {recurring ? (
        <Field label="Ziua" as="select" {...form.field('weekday')}>
          {WEEKDAYS.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </Field>
      ) : (
        <Field label="Data" type="date" {...form.field('date')} />
      )}
      <Field label="Ora (București)" type="time" {...form.field('startTime')} />
      <Field label="Durată (minute)" type="number" min="15" max="240" {...form.field('durationMinutes')} />
      <Field label="Locuri" type="number" min="1" max="200" {...form.field('capacity')} />
      {form.errors.form && (
        <p className="alert wide" role="alert">
          {form.errors.form}
        </p>
      )}
      <button type="submit" className="btn btn-primary wide" disabled={form.busy}>
        {submitLabel}
      </button>
    </form>
  );
}
