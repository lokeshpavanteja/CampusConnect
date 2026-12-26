import { useSession } from './auth/session';
import { LoginPage } from './pages/LoginPage';
import type { UserRole } from './types';
import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ToastContainer } from './components/ToastContainer';
import { STORAGE_KEY } from './data/seed';
import { AdminDashboard } from './pages/AdminDashboard';
import { DriverDashboard } from './pages/DriverDashboard';
import { StudentDashboard } from './pages/StudentDashboard';
import { WelcomePage } from './pages/WelcomePage';
import { useAppStore } from './store/useAppStore';

function RuntimeCoordinator() {
  const session = useSession(s => s.session);
  const navigate = useNavigate();
  const location = useLocation();
  const role = useAppStore((s) => s.role);
  const guidedActive = useAppStore((s) => s.guidedDemo.active);
  const tickSimulation = useAppStore((s) => s.tickSimulation);
  const hydrateFromStorage = useAppStore((s) => s.hydrateFromStorage);

  // Live GPS simulation ticker (every 2.5s)
  useEffect(() => {
    const id = window.setInterval(() => {
      tickSimulation();
    }, 2500);
    return () => window.clearInterval(id);
  }, [tickSimulation]);

  // Cross-tab LocalStorage synchronization
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        hydrateFromStorage();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [hydrateFromStorage]);

  // Auto-route between dashboards when Guided Demo switches roles
  useEffect(() => {
    if (!guidedActive || session !== 'demo') return;
    const expectedPath = `/${role}`;
    if (location.pathname !== expectedPath) {
      navigate(expectedPath);
    }
  }, [guidedActive, role, location.pathname, navigate, session]);

  return null;
}

function Guard({ role, children }: { role?: UserRole; children: ReactNode }) {
  const session = useSession(s => s.session);
  if (!session) return <Navigate to="/login" replace />;
  if (session !== 'demo' && session !== role) return <Navigate to={`/${session}`} replace />;
  return <>{children}</>;
}
function Entry() {
  const session = useSession(s => s.session);
  return <Navigate to={session === 'demo' ? '/welcome' : session ? `/${session}` : '/login'} replace />;
}
export default function App() {
  return (
    <BrowserRouter>
      <RuntimeCoordinator />
      <Routes>
        <Route path="/" element={<Entry />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/welcome" element={<Guard><WelcomePage /></Guard>} />
        <Route path="/student" element={<Guard role="student"><StudentDashboard /></Guard>} />
        <Route path="/driver" element={<Guard role="driver"><DriverDashboard /></Guard>} />
        <Route path="/admin" element={<Guard role="admin"><AdminDashboard /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  );
}
