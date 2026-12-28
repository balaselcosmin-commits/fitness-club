import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { classesApi, membershipsApi } from '../api/endpoints.js';
import BookingDialog from '../components/BookingDialog.jsx';
import Loadable from '../components/Loadable.jsx';
import MembershipList from '../components/MembershipList.jsx';
import Modal from '../components/Modal.jsx';
import QrPass from '../components/QrPass.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { toMyClasses } from '../utils/bookings.js';
import { formatDay, formatTime } from '../utils/time.js';

function historyLabel(b) {
  if (b.status === 'cancelled') {
    if (b.cancelReason === 'class') return 'Anulată de club';
    if (!b.lateCancellation) return 'Anulată';
    return b.entryCharged ? 'Anulată târziu, intrare consumată' : 'Anulată târziu';
  }
  return { present: 'Prezent', absent: 'Absent' }[b.attendance] || 'Prezență nenotată';
}

export default function AccountPage() {
  const memberships = useLoad(membershipsApi.mine);
  const bookings = useLoad(classesApi.myBookings);
  const [selected, setSelected] = useState(null);
  const [passOpen, setPassOpen] = useState(false);
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const paidSession = params.get('plata');
  const { reload: reloadMemberships } = memberships;

  // Întoarcerea de pe pagina Stripe: serverul verifică plata, apoi scoatem identificatorul ei din adresă.
  useEffect(() => {
    if (!paidSession) return;
    membershipsApi
      .confirm(paidSession)
      .then(() => {
        toast(
          paidSession.startsWith('cs_demo_')
            ? 'Abonament activat. Plata a fost simulată.'
            : 'Plata a reușit, abonamentul este activat.',
        );
        reloadMemberships();
      })
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setParams({}, { replace: true }));
  }, [paidSession, reloadMemberships, setParams, toast]);

  const refresh = () => {
    bookings.reload();
    memberships.reload();
  };

  return (
    <>
      <div className="toolbar">
        <h1>Contul meu</h1>
        <button type="button" className="btn btn-primary" onClick={() => setPassOpen(true)}>
          Codul QR de acces
        </button>
      </div>
      <div className="account">
        <section className="panel">
          <h2>Rezervări viitoare</h2>
          <Loadable
            state={bookings}
            isEmpty={(d) => !d.upcoming.length && !d.waitlist.length}
            empty={
              <p>
                Nu ai rezervări. <Link to="/orar">Alege o clasă din orar</Link>
              </p>
            }
          >
            {(data) => (
              <ul className="rows">
                {toMyClasses(data).map((c) => (
                  <li key={c._id}>
                    <span>
                      <strong>{c.title}</strong>
                      <small>
                        {formatDay(c.startsAt)}, {formatTime(c.startsAt)}, {c.room}
                      </small>
                    </span>
                    <span className={`tag tag-${c.myBooking.status}`}>
                      {c.myBooking.status === 'booked' ? 'Confirmată' : `Locul ${c.myBooking.position} în așteptare`}
                    </span>
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() => setSelected(c)}
                      aria-label={`Detalii ${c.title}, ${formatDay(c.startsAt)}`}
                    >
                      Detalii
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Loadable>
        </section>
        <section className="panel">
          <h2>Abonamente</h2>
          <Loadable
            state={memberships}
            isEmpty={(d) => !d.items.length}
            empty={
              <p>
                Nu ai un abonament. <Link to="/abonamente">Vezi abonamentele</Link>
              </p>
            }
          >
            {({ items }) => <MembershipList items={items} />}
          </Loadable>
        </section>
        <section className="panel">
          <h2>Istoric</h2>
          <Loadable
            state={bookings}
            isEmpty={(d) => !d.history.length}
            empty="Aici vor apărea clasele la care ai participat."
          >
            {({ history }) => (
              <ul className="rows history">
                {history.map((b) => (
                  <li key={b._id}>
                    <span>
                      <strong>{b.gymClass.title}</strong>
                      <small>{formatDay(b.gymClass.startsAt)}</small>
                    </span>
                    <span>{historyLabel(b)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Loadable>
        </section>
      </div>
      {passOpen && (
        <Modal title="Codul de acces în club" onClose={() => setPassOpen(false)}>
          <QrPass />
        </Modal>
      )}
      {selected && <BookingDialog gymClass={selected} onClose={() => setSelected(null)} onChanged={refresh} />}
    </>
  );
}
