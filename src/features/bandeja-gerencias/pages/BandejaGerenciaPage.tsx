import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Send, CheckCircle2, PackageCheck, Building2, UserCheck } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import {
  fetchExpedientes,
  recepcionarExpediente,
  derivarExpediente,
  atenderExpediente,
} from '@/features/expedientes/api/expedientes.api';
import { fetchAreas, useMiArea } from '@/features/areas/api/areas.api';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ESTADO_COLORS, ESTADO_LABELS, PRIORIDAD_COLORS, PRIORIDAD_LABELS, type EstadoExpediente } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { PATHS } from '@/routes/paths';
import { getErrorMessage } from '@/lib/errors';
import type { ExpedienteConRelaciones } from '@/types';

type Mensaje = { type: 'ok' | 'error'; text: string } | null;

const ESTADOS_PENDIENTES: EstadoExpediente[] = ['registrado', 'validado_ia', 'derivado'];
const ESTADOS_EN_TRAMITE: EstadoExpediente[] = ['en_proceso', 'observado'];
const ESTADOS_ATENDIDOS: EstadoExpediente[] = ['atendido', 'archivado'];

function nombreResponsable(exp: ExpedienteConRelaciones) {
  const r = exp.responsable_actual;
  if (!r) return 'Pendiente de recepción';
  return `${r.nombres ?? ''} ${r.apellidos ?? ''}`.trim() || 'Pendiente de recepción';
}

export function BandejaGerenciaPage() {
  const { perfil } = useAuth();
  const { miArea } = useMiArea();
  const qc = useQueryClient();

  const esBandejaGeneral = perfil && ['superadmin', 'admin_municipal', 'operador_mesa_partes'].includes(perfil.rol);
  const areaId = esBandejaGeneral ? undefined : perfil?.area_id ?? undefined;

  const [msg, setMsg] = useState<Mensaje>(null);
  const [derivarId, setDerivarId] = useState<string | null>(null);
  const [areaDestino, setAreaDestino] = useState('');
  const [proveido, setProveido] = useState('');
  const [atenderId, setAtenderId] = useState<string | null>(null);
  const [respuesta, setRespuesta] = useState('');
  const [numeroResolucion, setNumeroResolucion] = useState('');

  const areasQ = useQuery({ queryKey: ['areas'], queryFn: fetchAreas });
  const { data, isLoading, error } = useQuery({
    queryKey: ['bandeja', areaId ?? 'todas'],
    queryFn: () => fetchExpedientes({ areaId }),
    enabled: esBandejaGeneral || Boolean(areaId),
  });

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: ['bandeja'] });
    qc.invalidateQueries({ queryKey: ['expedientes'] });
    qc.invalidateQueries({ queryKey: ['expediente'] });
  };

  const recepcionarMut = useMutation({
    mutationFn: (id: string) => recepcionarExpediente(id),
    onSuccess: () => { invalidar(); setMsg({ type: 'ok', text: 'Expediente recepcionado y marcado en trámite.' }); },
    onError: (e) => setMsg({ type: 'error', text: getErrorMessage(e) }),
  });

  const derivarMut = useMutation({
    mutationFn: (args: { id: string; areaId: string; comentario: string }) =>
      derivarExpediente(args.id, args.areaId, args.comentario),
    onSuccess: () => {
      invalidar();
      setDerivarId(null); setAreaDestino(''); setProveido('');
      setMsg({ type: 'ok', text: 'Expediente derivado al área seleccionada.' });
    },
    onError: (e) => setMsg({ type: 'error', text: getErrorMessage(e) }),
  });

  const atenderMut = useMutation({
    mutationFn: (args: { id: string; respuesta: string; numero: string }) =>
      atenderExpediente(args.id, args.respuesta, args.numero),
    onSuccess: () => {
      invalidar();
      setAtenderId(null); setRespuesta(''); setNumeroResolucion('');
      setMsg({ type: 'ok', text: 'Expediente atendido y finalizado.' });
    },
    onError: (e) => setMsg({ type: 'error', text: getErrorMessage(e) }),
  });

  const agrupados = useMemo(() => {
    const lista = data ?? [];
    return {
      pendientes: lista.filter((e) => ESTADOS_PENDIENTES.includes(e.estado as EstadoExpediente)),
      enTramite: lista.filter((e) => ESTADOS_EN_TRAMITE.includes(e.estado as EstadoExpediente)),
      atendidos: lista.filter((e) => ESTADOS_ATENDIDOS.includes(e.estado as EstadoExpediente)),
    };
  }, [data]);

  const titulo = esBandejaGeneral ? 'Bandeja general' : miArea ? `Bandeja de ${miArea.nombre}` : 'Mi bandeja';
  const subtitulo = esBandejaGeneral
    ? 'Expedientes de todas las áreas de la municipalidad.'
    : 'Expedientes derivados a tu oficina: pendientes de recepción, en trámite y atendidos.';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{titulo}</h1>
          <p className="text-sm text-slate-500">{subtitulo}</p>
          {miArea && (
            <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
              <Building2 className="h-3.5 w-3.5" />{miArea.siglas ?? miArea.codigo} · {miArea.nombre}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className="bg-amber-100 text-amber-800">Pendientes: {agrupados.pendientes.length}</Badge>
          <Badge className="bg-blue-100 text-blue-800">En trámite: {agrupados.enTramite.length}</Badge>
          <Badge className="bg-emerald-100 text-emerald-800">Atendidos: {agrupados.atendidos.length}</Badge>
        </div>
      </div>

      {!esBandejaGeneral && !areaId && (
        <Card className="border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
          Tu usuario no tiene un área asignada. Contacta al administrador para vincular tu perfil al organigrama.
        </Card>
      )}

      {msg && (
        <div className={`rounded-lg px-3 py-2 text-sm ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
          {msg.text}
        </div>
      )}

      {isLoading && <Card className="p-6 text-sm text-slate-500">Cargando expedientes del área...</Card>}
      {error && <Card className="border-red-200 bg-red-50 p-4 text-sm text-red-700">{getErrorMessage(error)}</Card>}

      {!isLoading && !error && (
        <div className="space-y-5">
          <SeccionBandeja
            titulo="Pendientes de recepción"
            descripcion="Expedientes derivados que aún no han sido recepcionados por la oficina."
            expedientes={agrupados.pendientes}
            vacio="No hay expedientes pendientes de recepción."
            onRecepcionar={(id) => recepcionarMut.mutate(id)}
            onDerivar={(id) => { setDerivarId(id); setAreaDestino(''); setProveido(''); }}
            onAtender={(id) => { setAtenderId(id); setRespuesta(''); setNumeroResolucion(''); }}
            recepcionando={recepcionarMut.isPending}
          />
          <SeccionBandeja
            titulo="En trámite"
            descripcion="Expedientes recepcionados y en atención por el área."
            expedientes={agrupados.enTramite}
            vacio="No hay expedientes en trámite."
            onRecepcionar={(id) => recepcionarMut.mutate(id)}
            onDerivar={(id) => { setDerivarId(id); setAreaDestino(''); setProveido(''); }}
            onAtender={(id) => { setAtenderId(id); setRespuesta(''); setNumeroResolucion(''); }}
            recepcionando={recepcionarMut.isPending}
          />
          <SeccionBandeja
            titulo="Atendidos"
            descripcion="Expedientes con atención concluida."
            expedientes={agrupados.atendidos}
            vacio="Aún no hay expedientes atendidos."
            onRecepcionar={() => undefined}
            onDerivar={() => undefined}
            onAtender={() => undefined}
            recepcionando={false}
            soloLectura
          />
        </div>
      )}

      {derivarId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Send className="h-4 w-4" />Derivar a otra área</h2>
              <p className="mt-1 text-sm text-slate-500">Selecciona el área destino del organigrama y registra el proveído.</p>
            </CardHeader>
            <CardBody className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Área destino</span>
                <select
                  value={areaDestino}
                  onChange={(e) => setAreaDestino(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Seleccionar área...</option>
                  {(areasQ.data ?? [])
                    .filter((a) => a.id !== perfil?.area_id)
                    .map((a) => <option key={a.id} value={a.id}>{a.siglas ? `${a.siglas} — ` : ''}{a.nombre}</option>)}
                </select>
              </label>
              <Textarea
                label="Proveído / observación"
                rows={3}
                value={proveido}
                onChange={(e) => setProveido(e.target.value)}
                placeholder="Ej. Pase a la Sub Gerencia de Comercialización para evaluación de licencia de funcionamiento."
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setDerivarId(null)}>Cancelar</Button>
                <Button
                  onClick={() => derivarMut.mutate({ id: derivarId, areaId: areaDestino, comentario: proveido })}
                  disabled={!areaDestino || derivarMut.isPending}
                >
                  <Send className="h-4 w-4" />{derivarMut.isPending ? 'Derivando...' : 'Derivar'}
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {atenderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <h2 className="flex items-center gap-2 font-semibold text-slate-900"><CheckCircle2 className="h-4 w-4" />Atender / finalizar trámite</h2>
              <p className="mt-1 text-sm text-slate-500">Registra la respuesta o el número de resolución/certificado emitido.</p>
            </CardHeader>
            <CardBody className="space-y-3">
              <Input
                label="N.° de resolución / certificado (opcional)"
                value={numeroResolucion}
                onChange={(e) => setNumeroResolucion(e.target.value)}
                placeholder="Ej. RES-2026-00123 / CERT-2026-0045"
              />
              <Textarea
                label="Respuesta o conclusión"
                rows={4}
                value={respuesta}
                onChange={(e) => setRespuesta(e.target.value)}
                placeholder="Describe la atención brindada al ciudadano."
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setAtenderId(null)}>Cancelar</Button>
                <Button
                  onClick={() => atenderMut.mutate({ id: atenderId, respuesta, numero: numeroResolucion })}
                  disabled={!respuesta.trim() || atenderMut.isPending}
                >
                  <CheckCircle2 className="h-4 w-4" />{atenderMut.isPending ? 'Guardando...' : 'Atender'}
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}

function SeccionBandeja({
  titulo,
  descripcion,
  expedientes,
  vacio,
  onRecepcionar,
  onDerivar,
  onAtender,
  recepcionando,
  soloLectura = false,
}: {
  titulo: string;
  descripcion: string;
  expedientes: ExpedienteConRelaciones[];
  vacio: string;
  onRecepcionar: (id: string) => void;
  onDerivar: (id: string) => void;
  onAtender: (id: string) => void;
  recepcionando: boolean;
  soloLectura?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <h2 className="font-semibold text-slate-900">{titulo} <span className="text-slate-400">({expedientes.length})</span></h2>
        <p className="text-sm text-slate-500">{descripcion}</p>
      </CardHeader>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Código</th>
              <th className="px-4 py-3 font-medium">Asunto</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium">Responsable</th>
              <th className="px-4 py-3 font-medium">Registro</th>
              {!soloLectura && <th className="px-4 py-3 font-medium">Acciones</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {expedientes.length === 0 && (
              <tr><td colSpan={soloLectura ? 5 : 6}><EmptyState description={vacio} /></td></tr>
            )}
            {expedientes.map((exp) => (
              <tr key={exp.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-primary-700">
                  <Link to={PATHS.expedienteDetalle(exp.id)} className="hover:underline">{exp.codigo_unico}</Link>
                </td>
                <td className="px-4 py-3 max-w-xs truncate text-slate-800" title={exp.asunto}>{exp.asunto}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1">
                    <Badge className={ESTADO_COLORS[exp.estado as EstadoExpediente]}>{ESTADO_LABELS[exp.estado as EstadoExpediente]}</Badge>
                    <Badge className={PRIORIDAD_COLORS[exp.prioridad]}>{PRIORIDAD_LABELS[exp.prioridad]}</Badge>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="h-3.5 w-3.5 text-slate-400" />{nombreResponsable(exp)}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDate(exp.fecha_registro)}</td>
                {!soloLectura && (
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => onRecepcionar(exp.id)} disabled={recepcionando}>
                        <PackageCheck className="h-3.5 w-3.5" />Recepcionar
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => onDerivar(exp.id)}>
                        <Send className="h-3.5 w-3.5" />Derivar
                      </Button>
                      <Button size="sm" onClick={() => onAtender(exp.id)}>
                        <CheckCircle2 className="h-3.5 w-3.5" />Atender
                      </Button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
