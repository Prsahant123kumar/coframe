import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../store/auth';

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center text-muted" role="status">
      Loading...
    </div>
  );
}

// Signed-in users only.
export function ProtectedRoute() {
  const status = useAuth((s) => s.status);
  const location = useLocation();
  if (status === 'loading') return <Splash />;
  if (status === 'guest') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

// Login and register pages: signed-in users go to the dashboard.
export function GuestRoute() {
  const status = useAuth((s) => s.status);
  if (status === 'loading') return <Splash />;
  if (status === 'authed') return <Navigate to="/" replace />;
  return <Outlet />;
}