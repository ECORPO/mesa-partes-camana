import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { RoleGuard } from '@/routes/RoleGuard';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { PortalPage } from '@/features/portal-publico/pages/PortalPage';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { ExpedientesPage } from '@/features/expedientes/pages/ExpedientesPage';
import { ExpedienteDetailPage } from '@/features/expedientes/pages/ExpedienteDetailPage';
import { NuevoExpedientePage } from '@/features/mesa-partes/pages/NuevoExpedientePage';
import { BandejaGerenciaPage } from '@/features/bandeja-gerencias/pages/BandejaGerenciaPage';
import { MetricasPage } from '@/features/metricas/pages/MetricasPage';
import { useAuth } from '@/providers/AuthProvider';
import { PATHS } from '@/routes/paths';

function HomeRedirect() {
  const { perfil } = useAuth();
  const puedeBandeja = perfil && ['superadmin', 'admin_municipal', 'operador_mesa_partes', 'jefe_area', 'funcionario'].includes(perfil.rol);
  return <Navigate to={puedeBandeja ? PATHS.bandeja : PATHS.expedientes} replace />;
}

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to={PATHS.login} replace /> },
  { path: PATHS.login, element: <LoginPage /> },
  { path: PATHS.portal, element: <PortalPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <HomeRedirect /> },
          {
            element: <RoleGuard roles={['superadmin','admin_municipal','operador_mesa_partes','jefe_area','funcionario']} />,
            children: [{ path: PATHS.bandeja, element: <BandejaGerenciaPage /> }],
          },
          { path: PATHS.expedientes, element: <ExpedientesPage /> },
          { path: '/app/expedientes/:id', element: <ExpedienteDetailPage /> },
          {
            element: <RoleGuard roles={['superadmin','admin_municipal','operador_mesa_partes']} />,
            children: [{ path: PATHS.expedienteNuevo, element: <NuevoExpedientePage /> }],
          },
          { path: PATHS.dashboard, element: <DashboardPage /> },
          {
            element: <RoleGuard roles={['superadmin','admin_municipal','auditor']} />,
            children: [{ path: PATHS.metricas, element: <MetricasPage /> }],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to={PATHS.login} replace /> },
]);
