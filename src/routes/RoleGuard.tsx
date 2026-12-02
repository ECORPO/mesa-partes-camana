import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/providers/AuthProvider';
import { PATHS } from './paths';

export function RoleGuard({ roles }: { roles: string[] }) {
  const { perfil } = useAuth();
  if (!perfil) return null;
  if (!roles.includes(perfil.rol)) return <Navigate to={PATHS.dashboard} replace />;
  return <Outlet />;
}
