import { NavLink, Outlet } from 'react-router-dom';

const TABS = [
  ['', 'Clase'],
  ['membri', 'Membri'],
  ['recurente', 'Clase recurente'],
  ['statistici', 'Statistici'],
];

export default function AdminPage() {
  return (
    <>
      <h1>Administrare</h1>
      <nav className="tabs" aria-label="Administrare">
        {TABS.map(([to, name]) => (
          <NavLink key={name} to={to} end>
            {name}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
