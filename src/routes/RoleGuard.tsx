import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/providers/AuthProvider';
import { PATHS } from './paths';

export function RoleGuard({ roles }: { roles: string[] }) {
  const { perfil } = useAuth();
  if (!perfil) return null;
  if (!roles.includes(perfil.rol)) {
    const fallback = perfil.rol === 'auditor' ? PATHS.expedientes : PATHS.bandeja;
    return <Navigate to={fallback} replace />;
  }
  return <Outlet />;
}
