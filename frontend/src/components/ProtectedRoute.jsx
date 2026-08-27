import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './Spinner';

/**
 * Guards routes that require authentication.
 * - While the session is bootstrapping, shows a full-page loader.
 * - With no authenticated user, redirects to /login (remembering where the
 *   user was headed).
 * - If `roles` is provided, users outside those roles are sent to /dashboard.
 */
export default function ProtectedRoute({ children, roles }) {
  const { loading, isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader fullscreen label="Loading your workspace…" />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && user && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
