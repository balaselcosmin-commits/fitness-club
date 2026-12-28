import { Link } from 'react-router-dom';
import { membershipsApi } from '../api/endpoints.js';
import Loadable from '../components/Loadable.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { formatPrice } from '../utils/labels.js';

export default function MembershipsPage() {
  const { user } = useAuth();
  const state = useLoad(membershipsApi.plans);

  return (
    <>
      <h1>Abonamente</h1>
      <Loadable state={state} empty="Nu există abonamente disponibile.">
        {(plans) => (
          <ul className="plans">
            {plans.map((p) => (
              <li key={p._id} className="panel">
                <h2>{p.name}</h2>
                <p className="price">{formatPrice(p.priceBani)}</p>
                <p>{p.description}</p>
              </li>
            ))}
          </ul>
        )}
      </Loadable>
      <p>
        Abonamentul se plătește și se activează la recepție.{' '}
        {!user && <Link to="/inregistrare">Creează întâi un cont</Link>}
      </p>
      <p className="muted">
        La abonamentul cu 12 intrări, o rezervare folosește o intrare. O primești înapoi dacă anulezi cu cel puțin 2 ore
        înainte.
      </p>
    </>
  );
}
