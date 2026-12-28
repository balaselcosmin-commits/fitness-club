import { useCallback, useState } from 'react';
import { manageApi } from '../api/endpoints.js';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { plural } from '../utils/labels.js';
import { formatDay, formatTime } from '../utils/time.js';
import ClassForm from './ClassForm.jsx';
import Loadable from './Loadable.jsx';
import Modal from './Modal.jsx';

const ATTENDANCE_OPENS_MINUTES = 30;

/** Participanții unei clase, cu butoane de prezență. */
export function Participants({ role, gymClass }) {
  const load = useCallback(() => manageApi.participants(role, gymClass._id), [role, gymClass._id]);
  const state = useLoad(load);
  const toast = useToast();
  const attendanceOpen = Date.now() >= new Date(gymClass.startsAt) - ATTENDANCE_OPENS_MINUTES * 60_000;

  const mark = async (booking, attendance) => {
    try {
      // A doua apăsare pe același buton șterge marcajul.
      await manageApi.setAttendance(role, booking._id, booking.attendance === attendance ? 'unmarked' : attendance);
      state.reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <Loadable
      state={state}
      isEmpty={(d) => !d.participants.length && !d.waitlist.length}
      empty="Nu există rezervări la această clasă."
    >
      {({ participants, waitlist }) => (
        <>
          <h3>{plural(participants.length, 'participant', 'participanți')}</h3>
          {!attendanceOpen && (
            <p className="muted">Prezența se poate nota cu {ATTENDANCE_OPENS_MINUTES} de minute înainte de clasă.</p>
          )}
          <ul className="people">
            {participants.map((b) => (
              <li key={b._id}>
                <span>
                  <strong>{b.user.name}</strong>
                  <small>{b.user.email}</small>
                </span>
                <span className="segmented" role="group" aria-label={`Prezența pentru ${b.user.name}`}>
                  {[
                    ['present', 'Prezent'],
                    ['absent', 'Absent'],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      disabled={!attendanceOpen}
                      aria-pressed={b.attendance === value}
                      onClick={() => mark(b, value)}
                    >
                      {label}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          {waitlist.length > 0 && (
            <>
              <h3>Lista de așteptare</h3>
              <ol className="people">
                {waitlist.map((e) => (
                  <li key={e._id}>
                    <strong>{e.user.name}</strong>
                  </li>
                ))}
              </ol>
            </>
          )}
        </>
      )}
    </Loadable>
  );
}

/** Fereastra unei clase pentru antrenor și administrator: participanți, editare, anulare. */
export default function ManageClassDialog({ role, gymClass: c, onClose, onChanged }) {
  const toast = useToast();
  const [mode, setMode] = useState('people');
  const editable = c.status === 'scheduled' && new Date(c.startsAt) > new Date();

  const cancelClass = async () => {
    try {
      await manageApi.cancel(role, c._id);
      toast('Clasa a fost anulată, iar membrii și-au recuperat intrările.');
      onChanged();
      onClose();
    } catch (err) {
      toast(err.message, 'error');
    }
  };
  const save = async (data) => {
    await manageApi.update(role, c._id, data);
    toast('Modificările au fost salvate.');
    onChanged();
    onClose();
  };

  return (
    <Modal title={c.title} onClose={onClose}>
      <p className="muted">
        {formatDay(c.startsAt)}, {formatTime(c.startsAt)}–{formatTime(c.endsAt)}, {c.room}
        {c.status === 'cancelled' && ' (anulată)'}
      </p>
      {mode === 'edit' && <ClassForm role={role} initial={c} submitLabel="Salvează" onSubmit={save} />}
      {mode === 'people' && <Participants role={role} gymClass={c} />}
      {mode === 'confirm' && (
        <p className="alert">Toate rezervările vor fi anulate, iar intrările consumate se returnează. Continui?</p>
      )}
      {editable && (
        <div className="modal-actions">
          {mode === 'people' && (
            <>
              <button type="button" className="btn btn-quiet" onClick={() => setMode('edit')}>
                Editează
              </button>
              <button type="button" className="btn btn-danger" onClick={() => setMode('confirm')}>
                Anulează clasa
              </button>
            </>
          )}
          {mode !== 'people' && (
            <button type="button" className="btn btn-quiet" onClick={() => setMode('people')}>
              Înapoi
            </button>
          )}
          {mode === 'confirm' && (
            <button type="button" className="btn btn-danger" onClick={cancelClass}>
              Da, anulează clasa
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}
