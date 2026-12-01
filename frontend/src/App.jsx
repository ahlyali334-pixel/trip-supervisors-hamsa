import { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { api, getToken, setToken } from './services/api';
import AppLayout from './layouts/AppLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Today from './pages/Today';
import Supervisors from './pages/Supervisors';
import Trips from './pages/Trips';
import TripDetails from './pages/TripDetails';
import Notifications from './pages/Notifications';
import Logs from './pages/Logs';
import Settings from './pages/Settings';
import Users from './pages/Users';
import { Spinner } from './components/ui';

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!getToken());

  useEffect(() => {
    if (getToken()) api.me().then(setUser).catch(() => setToken(null)).finally(() => setReady(true));
    const out = () => setUser(null);
    window.addEventListener('hemsa-logout', out);
    return () => window.removeEventListener('hemsa-logout', out);
  }, []);

  if (!ready) return <Spinner />;
  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<Login onLogin={(u, t) => { setToken(t); setUser(u); }} />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route element={<AppLayout user={user} onLogout={() => { setToken(null); setUser(null); }} />}>
        <Route index element={<Dashboard />} />
        <Route path="today" element={<Today />} />
        <Route path="supervisors" element={<Supervisors />} />
        <Route path="trips" element={<Trips />} />
        <Route path="upcoming" element={<Trips upcoming />} />
        <Route path="trips/:id" element={<TripDetails />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="logs" element={<Logs />} />
        {user.role === 'admin' && <Route path="users" element={<Users />} />}
        <Route path="settings" element={<Settings user={user} />} />
        <Route path="login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
