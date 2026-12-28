import { useState } from 'react';
import { Link } from 'react-router-dom';
import { classesApi } from '../api/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { isLateNow } from '../utils/bookings.js';
import { CLASS_TYPES } from '../utils/labels.js';
import { formatDay, formatTime } from '../utils/time.js';
import Modal from './Modal.jsx';

const NEEDS_MEMBERSHIP = ['NO_MEMBERSHIP', 'NO_ENTRIES'];

/** Detaliile unei clase și acțiunile membrului: rezervare, listă de așteptare, anulare. */
export default function BookingDialog({ gymClass: c, onClose, onChanged }) {
  const { user } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Între încărcarea orarului și apăsarea butonului, clasa s-a putut umple sau s-a putut elibera un loc.
  const full = error?.code === 'CLASS_FULL' || (c.freeSpots === 0 && error?.code !== 'HAS_FREE_SPOTS');

  const run = async (action) => {
    setBusy(true);
    setError(null);
    try {
      toast(await action());
      onChanged();
      onClose();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  const book = () =>
    run(async () => {
      await classesApi.book(c._id);
      return 'Rezervarea este confirmată.';
    });
  const cancel = () =>
    run(async () => {
      const { entryCharged } = await classesApi.cancelBooking(c._id);
      return entryCharged ? 'Rezervarea a fost anulată, iar intrarea a fost consumată.' : 'Rezervarea a fost anulată.';
    });
  const joinWaitlist = () =>
    run(async () => {
      const { position } = await classesApi.joinWaitlist(c._id);
      return `Ești pe locul ${position} în lista de așteptare. Primești automat locul dacă se eliberează unul.`;
    });
  const leaveWaitlist = () =>
    run(async () => {
      await classesApi.leaveWaitlist(c._id);
      return 'Ai ieșit de pe lista de așteptare.';
    });

  const actions = () => {
    if (c.status === 'cancelled') return <p>Clasa a fost anulată de club.</p>;
    if (new Date(c.startsAt) <= new Date()) return <p>Clasa a început deja.</p>;
    if (!user) {
      return (
        <Link className="btn btn-primary" to="/autentificare">
          Autentifică-te ca să rezervi
        </Link>
      );
    }
    if (user.role !== 'member') return <p>Rezervările se fac din contul de membru.</p>;
    if (c.myBooking?.status === 'waiting') {
      return (
        <>
          <p>
            Ești pe locul {c.myBooking.position} în lista de așteptare. Primești automat locul dacă se eliberează unul.
          </p>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={leaveWaitlist}>
            Ieși de pe listă
          </button>
        </>
      );
    }
    if (c.myBooking) {
      return (
        <>
          <p>
            {isLateNow(c.myBooking)
              ? 'Au rămas mai puțin de 2 ore până la clasă. Dacă anulezi acum, la abonamentul cu 12 intrări intrarea se consumă.'
              : 'Ai locul rezervat. Anularea este gratuită până cu 2 ore înainte de clasă.'}
          </p>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={cancel}>
            Anulează rezervarea
          </button>
        </>
      );
    }
    return full ? (
      <button type="button" className="btn btn-primary" disabled={busy} onClick={joinWaitlist}>
        Intră pe lista de așteptare
      </button>
    ) : (
      <button type="button" className="btn btn-primary" disabled={busy} onClick={book}>
        Rezervă locul
      </button>
    );
  };

  return (
    <Modal title={c.title} onClose={onClose}>
      <dl className="facts">
        <div>
          <dt>Când</dt>
          <dd>
            {formatDay(c.startsAt)}, {formatTime(c.startsAt)}–{formatTime(c.endsAt)}
          </dd>
        </div>
        <div>
          <dt>Antrenor</dt>
          <dd>{c.trainer?.name}</dd>
        </div>
        <div>
          <dt>Sala</dt>
          <dd>{c.room}</dd>
        </div>
        <div>
          <dt>Tip</dt>
          <dd>{CLASS_TYPES[c.type]}</dd>
        </div>
        <div>
          <dt>Locuri</dt>
          <dd>
            {c.freeSpots} libere din {c.capacity}
            {c.waitlistCount > 0 && `, ${c.waitlistCount} în așteptare`}
          </dd>
        </div>
      </dl>
      {c.description && <p>{c.description}</p>}
      {error && (
        <p className="alert" role="alert">
          {error.message} {NEEDS_MEMBERSHIP.includes(error.code) && <Link to="/abonamente">Vezi abonamentele</Link>}
        </p>
      )}
      <div className="modal-actions">{actions()}</div>
    </Modal>
  );
}
