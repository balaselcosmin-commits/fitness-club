import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { classesApi, membershipsApi } from '../api/endpoints.js';
import BookingDialog from '../components/BookingDialog.jsx';
import ClassCard from '../components/ClassCard.jsx';
import Loadable from '../components/Loadable.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { loadClasses } from '../utils/bookings.js';
import { plural } from '../utils/labels.js';
import { formatDate, formatDay, formatTime, local, nowLocal, range } from '../utils/time.js';

const SHOWN = 8;

const relativeDay = (iso) => {
  const days = local(iso).startOf('day').diff(nowLocal().startOf('day'), 'days').days;
  return ['Azi', 'Mâine'][Math.round(days)] || local(iso).toFormat('cccc');
};

/** Rezumatul membrului: următoarea clasă și abonamentul curent. */
function MemberSummary({ version }) {
  const load = useCallback(async () => {
    const [bookings, memberships] = await Promise.all([classesApi.myBookings(), membershipsApi.mine()]);
    return { bookings, memberships, version };
  }, [version]);
  const state = useLoad(load);
  return (
    <Loadable state={state}>
      {({ bookings, memberships }) => {
        const next = bookings.upcoming.find((b) => new Date(b.gymClass.startsAt) > new Date());
        const active = memberships.current;
        return (
          <dl className="summary">
            <div>
              <dt>Următoarea ta clasă</dt>
              {next ? (
                <dd>
                  {next.gymClass.title}
                  <small>
                    {formatDay(next.gymClass.startsAt)}, {formatTime(next.gymClass.startsAt)}
                  </small>
                </dd>
              ) : (
                <dd>
                  Nicio rezervare<small>Alege una dintre clasele de mai jos</small>
                </dd>
              )}
            </div>
            <div>
              <dt>Abonamentul tău</dt>
              {active ? (
                <dd>
                  {active.entriesLeft === null
                    ? active.planName
                    : plural(active.entriesLeft, 'intrare rămasă', 'intrări rămase')}
                  <small>Valabil până la {formatDate(active.endsAt)}</small>
                </dd>
              ) : (
                <dd>
                  Niciunul activ
                  <small>
                    <Link to="/abonamente">Vezi abonamentele</Link>
                  </small>
                </dd>
              )}
            </div>
          </dl>
        );
      }}
    </Loadable>
  );
}

export default function HomePage() {
  const { user, checking } = useAuth();
  const [selected, setSelected] = useState(null);
  const [version, setVersion] = useState(0);
  // version este dependență: lista se reîncarcă după o rezervare.
  const load = useCallback(async () => {
    if (checking) return new Promise(() => {});
    const now = nowLocal();
    const classes = await loadClasses(user, range(now, now.plus({ days: 7 })));
    return classes.filter((c) => c.status === 'scheduled').slice(0, SHOWN);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, checking, version]);
  const state = useLoad(load);
  const isMember = user?.role === 'member';

  return (
    <>
      <section className="hero">
        <div>
          <h1>{user ? `Salut, ${user.name.split(' ')[0]}!` : 'Alege clasa. Rezervă-ți locul.'}</h1>
          {isMember ? (
            <MemberSummary version={version} />
          ) : (
            <p>Yoga, spinning, CrossFit, pilates, zumba și antrenament funcțional, cu antrenori și locuri limitate.</p>
          )}
          <div className="hero-actions">
            <Link className="btn btn-sun" to="/orar">
              Vezi orarul săptămânii
            </Link>
            {!user && !checking && (
              <Link className="btn btn-on-dark" to="/inregistrare">
                Creează cont
              </Link>
            )}
            {user?.role === 'trainer' && (
              <Link className="btn btn-on-dark" to="/antrenor">
                Clasele mele
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link className="btn btn-on-dark" to="/admin">
                Administrare
              </Link>
            )}
          </div>
        </div>
      </section>
      <section className="home-section">
        <h2>Urmează în club</h2>
        <Loadable state={state} empty="Nu sunt clase programate în următoarele 7 zile.">
          {(classes) => (
            <div className="next-classes">
              {classes.map((c) => (
                <ClassCard key={c._id} gymClass={c} onSelect={setSelected} when={relativeDay(c.startsAt)} />
              ))}
            </div>
          )}
        </Loadable>
      </section>
      {selected && (
        <BookingDialog
          gymClass={selected}
          onClose={() => setSelected(null)}
          onChanged={() => setVersion((v) => v + 1)}
        />
      )}
    </>
  );
}
