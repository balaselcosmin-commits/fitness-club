import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { membershipsApi } from '../api/endpoints.js';
import Loadable from '../components/Loadable.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { goTo } from '../utils/browser.js';
import { formatPrice } from '../utils/labels.js';

/** Cumpărarea unui abonament: vizitatorul se autentifică întâi, iar membrul ajunge pe pagina de plată Stripe. */
function BuyButton({ plan, busy, onBuy }) {
  const { user } = useAuth();
  if (plan.code === 'student') return <p className="muted">Se activează la recepție, pe baza carnetului.</p>;
  if (!user) {
    return (
      <Link className="btn btn-primary" to="/autentificare" state={{ from: { pathname: '/abonamente', search: '' } }}>
        Autentifică-te ca să cumperi
      </Link>
    );
  }
  if (user.role !== 'member') return null;
  return (
    <button
      type="button"
      className="btn btn-primary"
      disabled={busy !== null}
      aria-label={`Cumpără abonamentul ${plan.name}`}
      onClick={() => onBuy(plan.code)}
    >
      {busy === plan.code ? 'Se deschide plata…' : 'Cumpără'}
    </button>
  );
}

export default function MembershipsPage() {
  const state = useLoad(membershipsApi.plans);
  const toast = useToast();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(null);

  const buy = async (plan) => {
    setBusy(plan);
    try {
      const { url } = await membershipsApi.checkout(plan);
      goTo(url);
    } catch (err) {
      toast(err.message, 'error');
      setBusy(null);
    }
  };

  return (
    <>
      <h1>Abonamente</h1>
      {params.get('plata') === 'anulata' && <p className="alert">Plata a fost anulată. Nu s-a reținut nicio sumă.</p>}
      <Loadable state={state} empty="Nu există abonamente disponibile.">
        {(plans) => (
          <ul className="plans">
            {plans.map((p) => (
              <li key={p._id} className="panel">
                <h2>{p.name}</h2>
                <p className="price">{formatPrice(p.priceBani)}</p>
                <p>{p.description}</p>
                <BuyButton plan={p} busy={busy} onBuy={buy} />
              </li>
            ))}
          </ul>
        )}
      </Loadable>
      <p>Plata online se face pe pagina securizată Stripe. Poți plăti și la recepție.</p>
      <p className="muted">
        La abonamentul cu 12 intrări, o rezervare folosește o intrare. O primești înapoi dacă anulezi cu cel puțin 2 ore
        înainte.
      </p>
    </>
  );
}
