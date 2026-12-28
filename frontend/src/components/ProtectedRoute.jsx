import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_HOME } from '../utils/labels.js';

/** Permite accesul doar rolurilor date. Verificarea reală se face și pe server. */
export default function ProtectedRoute({ roles, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking)
    return (
      <p className="state" role="status">
        Se încarcă…
      </p>
    );
  if (!user) return <Navigate to="/autentificare" replace state={{ from: location }} />;
  if (!roles.includes(user.role)) return <Navigate to={ROLE_HOME[user.role]} replace />;
  return children;
}
