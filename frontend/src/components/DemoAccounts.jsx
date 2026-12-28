import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

// Conturile create de `npm start`. Componenta apare doar în dezvoltare, nu și în aplicația publicată.
const PASSWORD = 'Parola123!';
const ACCOUNTS = [
  ['Membru', 'ana@example.com'],
  ['Membru cu 12 intrări', 'mihai@example.com'],
  ['Antrenor', 'elena@example.com'],
  ['Administrator', 'admin@example.com'],
];

/** Intrare cu un clic în conturile demo. */
export default function DemoAccounts() {
  const { login } = useAuth();
  const [failure, setFailure] = useState(null);
  return (
    <section className="panel demo">
      <h2>Conturi demo</h2>
      <p>Intră cu un clic, fără parolă.</p>
      <div className="demo-buttons">
        {ACCOUNTS.map(([label, email]) => (
          <button
            key={email}
            type="button"
            className="btn btn-quiet"
            onClick={() => login({ email, password: PASSWORD }).catch((err) => setFailure(err.message))}
          >
            {label}
          </button>
        ))}
      </div>
      {failure && (
        <p className="field-error" role="alert">
          {failure}
        </p>
      )}
    </section>
  );
}
