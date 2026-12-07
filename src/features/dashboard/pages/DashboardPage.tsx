import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { FilePlus2, Files, Inbox, BarChart3 } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { fetchExpedientes } from '@/features/expedientes/api/expedientes.api';
import { fetchResumen } from '@/features/metricas/api/metricas.api';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ESTADO_COLORS, ESTADO_LABELS, type EstadoExpediente } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { PATHS } from '@/routes/paths';

export function DashboardPage() {
  const { perfil } = useAuth();
  const resumenQ = useQuery({ queryKey: ['kpi','resumen'], queryFn: fetchResumen, enabled: !!perfil && ['superadmin','admin_municipal','auditor'].includes(perfil.rol) });
  const recentQ = useQuery({ queryKey: ['expedientes','recent'], queryFn: () => fetchExpedientes() });
  const r = resumenQ.data as any;
  const recent = (recentQ.data ?? []).slice(0, 8);

  const quick = [
    { to: PATHS.expedienteNuevo, label: 'Nuevo expediente', icon: FilePlus2, roles: ['superadmin','admin_municipal','operador_mesa_partes'] },
    { to: PATHS.expedientes, label: 'Ver expedientes', icon: Files, roles: ['superadmin','admin_municipal','operador_mesa_partes','jefe_area','funcionario','auditor'] },
    { to: PATHS.bandeja, label: 'Bandeja de Entrada', icon: Inbox, roles: ['superadmin','admin_municipal','operador_mesa_partes','jefe_area','funcionario'] },
    { to: PATHS.metricas, label: 'Métricas', icon: BarChart3, roles: ['superadmin','admin_municipal','auditor'] },
  ].filter((q) => perfil && q.roles.includes(perfil.rol));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hola, {perfil?.nombres}</h1>
        <p className="text-sm text-slate-500">Panel principal del sistema de trámite documentario.</p>
      </div>

      {r && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Total expedientes" value={r.total_expedientes} />
          <Stat label="En trámite" value={r.en_tramite} />
          <Stat label="Atendidos" value={r.atendidos} />
          <Stat label="Vencidos" value={r.vencidos} tone="danger" />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {quick.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-primary-300 hover:shadow">
            <Icon className="h-5 w-5 text-primary-600" />
            <div className="mt-2 font-medium text-slate-900">{label}</div>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader><h2 className="font-semibold text-slate-900">Expedientes recientes</h2></CardHeader>
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600"><tr><th className="px-4 py-3 font-medium">Código</th><th className="px-4 py-3 font-medium">Asunto</th><th className="px-4 py-3 font-medium">Estado</th><th className="px-4 py-3 font-medium">Registro</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-primary-700"><Link to={PATHS.expedienteDetalle(e.id)} className="hover:underline">{e.codigo_unico}</Link></td>
                    <td className="px-4 py-3 max-w-xs truncate">{e.asunto}</td>
                    <td className="px-4 py-3"><Badge className={ESTADO_COLORS[e.estado as EstadoExpediente]}>{ESTADO_LABELS[e.estado as EstadoExpediente]}</Badge></td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(e.fecha_registro)}</td>
                  </tr>
                ))}
                {recent.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No hay expedientes visibles.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: 'danger' }) {
  return <Card><CardBody><div className="text-sm text-slate-500">{label}</div><div className={`mt-1 text-2xl font-bold ${tone === 'danger' ? 'text-red-600' : 'text-slate-900'}`}>{value}</div></CardBody></Card>;
}
