import { Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ManageSchedule from './components/ManageSchedule.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AccountPage from './pages/AccountPage.jsx';
import AdminMembers from './pages/AdminMembers.jsx';
import AdminPage from './pages/AdminPage.jsx';
import AdminStats from './pages/AdminStats.jsx';
import AdminTemplates from './pages/AdminTemplates.jsx';
import AuthPage from './pages/AuthPage.jsx';
import HomePage from './pages/HomePage.jsx';
import MembershipsPage from './pages/MembershipsPage.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import SchedulePage from './pages/SchedulePage.jsx';
import TrainerPage from './pages/TrainerPage.jsx';

const only = (role, page) => <ProtectedRoute roles={[role]}>{page}</ProtectedRoute>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="orar" element={<SchedulePage />} />
        <Route path="abonamente" element={<MembershipsPage />} />
        <Route path="autentificare" element={<AuthPage key="login" mode="login" />} />
        <Route path="inregistrare" element={<AuthPage key="register" mode="register" />} />
        <Route path="cont" element={only('member', <AccountPage />)} />
        <Route path="progres" element={only('member', <ProgressPage />)} />
        <Route path="antrenor" element={only('trainer', <TrainerPage />)} />
        <Route path="admin" element={only('admin', <AdminPage />)}>
          <Route index element={<ManageSchedule role="admin" />} />
          <Route path="membri" element={<AdminMembers />} />
          <Route path="recurente" element={<AdminTemplates />} />
          <Route path="statistici" element={<AdminStats />} />
        </Route>
        <Route
          path="*"
          element={
            <>
              <h1>Pagina nu există</h1>
              <Link to="/orar">Înapoi la orar</Link>
            </>
          }
        />
      </Route>
    </Routes>
  );
}
