import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/providers/AuthProvider';
import { PATHS } from './paths';
import { LoadingScreen } from '@/components/feedback/LoadingScreen';

export function ProtectedRoute() {
  const { session, perfil, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingScreen />;
  if (!session) return <Navigate to={PATHS.login} replace state={{ from: location }} />;
  if (!perfil) {
    return (
      <div className="flex h-screen items-center justify-center p-6 text-center">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Cuenta sin perfil</h1>
          <p className="mt-2 text-slate-600">Tu usuario existe en Auth pero no tiene un perfil en public.perfiles. Contacta al administrador.</p>
        </div>
      </div>
    );
  }
  return <Outlet />;
}
