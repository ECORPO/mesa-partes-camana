import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Search, Plus } from 'lucide-react';
import { fetchExpedientes } from '../api/expedientes.api';
import { Card, CardBody } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ESTADO_COLORS, ESTADO_LABELS, PRIORIDAD_COLORS, PRIORIDAD_LABELS, ESTADOS, type EstadoExpediente } from '@/lib/constants';
import { formatDate, cn } from '@/lib/utils';
import { PATHS } from '@/routes/paths';
import { useAuth } from '@/providers/AuthProvider';

export function ExpedientesPage() {
  const { perfil } = useAuth();
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('');
  const { data, isLoading, error } = useQuery({ queryKey: ['expedientes', { q, estado }], queryFn: () => fetchExpedientes({ q: q || undefined, estado: estado || undefined }) });
  const canCreate = perfil && ['superadmin','admin_municipal','operador_mesa_partes'].includes(perfil.rol);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-slate-900">Expedientes</h1><p className="text-sm text-slate-500">Registro y seguimiento de trámites.</p></div>
        {canCreate && <Link to={PATHS.expedienteNuevo}><Button><Plus className="h-4 w-4" />Nuevo expediente</Button></Link>}
      </div>

      <Card><CardBody className="flex flex-wrap gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200" placeholder="Buscar por código o asunto..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {ESTADOS.map((e) => <option key={e} value={e}>{ESTADO_LABELS[e]}</option>)}
        </select>
      </CardBody></Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Código</th>
                <th className="px-4 py-3 font-medium">Asunto</th>
                <th className="px-4 py-3 font-medium">Administrado</th>
                <th className="px-4 py-3 font-medium">Área</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium">Prioridad</th>
                <th className="px-4 py-3 font-medium">Registro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && <tr><td className="px-4 py-8 text-center text-slate-500" colSpan={7}>Cargando...</td></tr>}
              {error && <tr><td className="px-4 py-8 text-center text-red-600" colSpan={7}>{(error as Error).message}</td></tr>}
              {!isLoading && !error && (data?.length ?? 0) === 0 && <tr><td colSpan={7}><EmptyState description="No hay expedientes para los filtros seleccionados." /></td></tr>}
              {data?.map((e) => {
                const adm = e.administrado as any;
                const nombreAdm = adm ? (adm.razon_social || `${adm.nombres ?? ''} ${adm.apellidos ?? ''}`.trim()) : '-';
                return (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-primary-700"><Link to={PATHS.expedienteDetalle(e.id)} className="hover:underline">{e.codigo_unico}</Link></td>
                    <td className="px-4 py-3 max-w-xs truncate text-slate-800" title={e.asunto}>{e.asunto}</td>
                    <td className="px-4 py-3 text-slate-600">{nombreAdm}</td>
                    <td className="px-4 py-3 text-slate-600">{(e.area_actual as any)?.nombre || '-'}</td>
                    <td className="px-4 py-3"><Badge className={ESTADO_COLORS[e.estado as EstadoExpediente]}>{ESTADO_LABELS[e.estado as EstadoExpediente]}</Badge></td>
                    <td className="px-4 py-3"><Badge className={PRIORIDAD_COLORS[e.prioridad]}>{PRIORIDAD_LABELS[e.prioridad]}</Badge></td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDate(e.fecha_registro)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
