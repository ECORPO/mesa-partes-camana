import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FilePlus2, Files, Inbox, BarChart3, LogOut, Menu, X, Building2 } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/providers/AuthProvider';
import { useMiArea } from '@/features/areas/api/areas.api';
import { PATHS } from '@/routes/paths';
import { ROL_LABELS } from '@/lib/constants';
import { cn } from '@/lib/utils';

const ROLES_BANDEJA = ['superadmin','admin_municipal','operador_mesa_partes','jefe_area','funcionario'];

export function AppShell() {
  const { perfil, signOut } = useAuth();
  const { miArea } = useMiArea();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const esBandejaGeneral = perfil && ['superadmin','admin_municipal','operador_mesa_partes'].includes(perfil.rol);
  const labelBandeja = esBandejaGeneral
    ? 'Bandeja general'
    : miArea
      ? `Bandeja de ${miArea.nombre}`
      : 'Mi bandeja';

  const nav = [
    { to: PATHS.dashboard, label: 'Dashboard', icon: LayoutDashboard, roles: ['superadmin','admin_municipal','operador_mesa_partes','jefe_area','funcionario','auditor'] },
    { to: PATHS.expedienteNuevo, label: 'Nuevo expediente', icon: FilePlus2, roles: ['superadmin','admin_municipal','operador_mesa_partes'] },
    { to: PATHS.expedientes, label: 'Expedientes', icon: Files, roles: ['superadmin','admin_municipal','operador_mesa_partes','jefe_area','funcionario','auditor'] },
    { to: PATHS.bandeja, label: labelBandeja, icon: Inbox, roles: ROLES_BANDEJA },
    { to: PATHS.metricas, label: 'Métricas', icon: BarChart3, roles: ['superadmin','admin_municipal','auditor'] },
  ];
  const items = nav.filter((n) => perfil && n.roles.includes(perfil.rol));

  const handleLogout = async () => { await signOut(); navigate(PATHS.login); };

  const Nav = ({ mobile = false }: { mobile?: boolean }) => (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === PATHS.dashboard}
          onClick={() => mobile && setOpen(false)}
          className={({ isActive }) => cn(
            'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            isActive ? 'bg-white/15 text-white' : 'text-primary-100 hover:bg-white/10 hover:text-white'
          )}
        >
          <Icon className="h-4 w-4" />{label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-primary-800 bg-primary-900 lg:flex lg:flex-col">
        <div className="flex items-center gap-2 border-b border-white/10 px-5 py-4">
          <Building2 className="h-6 w-6 text-white" />
          <div><div className="text-sm font-bold text-white">Mesa de Partes IA</div><div className="text-xs text-primary-100">Camaná</div></div>
        </div>
        <Nav />
        <UserFooter perfil={perfil} onLogout={handleLogout} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-primary-900 shadow-xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
              <span className="font-bold text-white">Mesa de Partes IA</span>
              <button onClick={() => setOpen(false)}><X className="h-5 w-5 text-primary-100" /></button>
            </div>
            <Nav mobile />
            <UserFooter perfil={perfil} onLogout={handleLogout} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-primary-800 bg-primary-900 px-4 py-3 lg:px-6">
          <button className="lg:hidden" onClick={() => setOpen(true)}><Menu className="h-5 w-5 text-white" /></button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-white">{perfil ? `${perfil.nombres} ${perfil.apellidos ?? ''}` : ''}</div>
            <div className="truncate text-xs text-primary-100">
              {perfil ? ROL_LABELS[perfil.rol] ?? perfil.rol : ''}
              {miArea ? ` · ${miArea.nombre}` : ''}
            </div>
          </div>
        </header>
        <main className="flex-1 p-4 lg:p-6"><Outlet /></main>
      </div>
    </div>
  );
}

function UserFooter({ perfil, onLogout }: { perfil: any; onLogout: () => void }) {
  return (
    <div className="border-t border-white/10 p-3">
      <div className="mb-2 truncate px-2 text-xs text-primary-100">{perfil?.cargo || perfil?.rol}</div>
      <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-primary-100 hover:bg-white/10 hover:text-white">
        <LogOut className="h-4 w-4" />Cerrar sesión
      </button>
    </div>
  );
}
