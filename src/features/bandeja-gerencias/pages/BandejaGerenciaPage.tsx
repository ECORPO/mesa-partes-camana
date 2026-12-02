import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAuth } from '@/providers/AuthProvider';
import { fetchExpedientes } from '@/features/expedientes/api/expedientes.api';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ESTADO_COLORS, ESTADO_LABELS, PRIORIDAD_COLORS, PRIORIDAD_LABELS, type EstadoExpediente } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { PATHS } from '@/routes/paths';

export function BandejaGerenciaPage() {
  const { perfil } = useAuth();
  const areaId = perfil?.area_id ?? undefined;
  const { data, isLoading, error } = useQuery({
    queryKey: ['bandeja', areaId],
    queryFn: () => fetchExpedientes({ areaId }),
    enabled: !!areaId,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Mi bandeja</h1>
        <p className="text-sm text-slate-500">Expedientes asignados a tu área.</p>
      </div>
      {!areaId && <Card className="p-4 text-sm text-amber-700 bg-amber-50 border-amber-200">Tu usuario no tiene un área asignada.</Card>}
      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Código</th>
                <th className="px-4 py-3 font-medium">Asunto</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium">Prioridad</th>
                <th className="px-4 py-3 font-medium">Registro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Cargando...</td></tr>}
              {error && <tr><td colSpan={5} className="px-4 py-8 text-center text-red-600">{(error as Error).message}</td></tr>}
              {!isLoading && !error && (data?.length ?? 0) === 0 && <tr><td colSpan={5}><EmptyState description="No hay expedientes asignados a tu área." /></td></tr>}
              {data?.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-primary-700"><Link to={PATHS.expedienteDetalle(e.id)} className="hover:underline">{e.codigo_unico}</Link></td>
                  <td className="px-4 py-3 max-w-xs truncate text-slate-800">{e.asunto}</td>
                  <td className="px-4 py-3"><Badge className={ESTADO_COLORS[e.estado as EstadoExpediente]}>{ESTADO_LABELS[e.estado as EstadoExpediente]}</Badge></td>
                  <td className="px-4 py-3"><Badge className={PRIORIDAD_COLORS[e.prioridad]}>{PRIORIDAD_LABELS[e.prioridad]}</Badge></td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(e.fecha_registro)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
