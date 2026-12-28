import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const LINKS = {
  guest: [['/abonamente', 'Abonamente']],
  member: [
    ['/abonamente', 'Abonamente'],
    ['/cont', 'Contul meu'],
    ['/progres', 'Progres'],
  ],
  trainer: [['/antrenor', 'Clasele mele']],
  admin: [
    ['/admin', 'Administrare'],
    ['/abonamente', 'Abonamente'],
  ],
};

export default function Layout() {
  const { user, checking, logout } = useAuth();
  const { pathname } = useLocation();
  return (
    <>
      <a className="skip" href="#continut">
        Sari la conținut
      </a>
      <header className="site-head">
        <NavLink to="/" className="brand">
          <img src="/favicon.svg" alt="" width="32" height="32" />
          Fitness Club
        </NavLink>
        <nav aria-label="Principal">
          <NavLink to="/orar">Orar</NavLink>
          {LINKS[user?.role || 'guest'].map(([to, text]) => (
            <NavLink key={to} to={to}>
              {text}
            </NavLink>
          ))}
        </nav>
        <div className="site-user">
          {user && (
            <>
              <span>{user.name}</span>
              <button type="button" className="btn btn-on-dark" onClick={logout}>
                Ieși din cont
              </button>
            </>
          )}
          {!user && !checking && (
            <NavLink className="btn btn-on-dark" to="/autentificare">
              Autentificare
            </NavLink>
          )}
        </div>
      </header>
      <main id="continut" className={pathname === '/' ? 'home' : undefined}>
        <Outlet />
      </main>
      <footer className="site-foot">Orele sunt afișate pentru București.</footer>
    </>
  );
}
