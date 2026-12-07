import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Sparkles, FileDown, Send, Printer } from 'lucide-react';
import { useState } from 'react';
import { fetchExpediente, fetchMovimientos, fetchDocumentos, fetchRequisitos, updateExpediente, getSignedUrl, derivarExpediente } from '../api/expedientes.api';
import { fetchAreas } from '@/features/areas/api/areas.api';
import { analizarExpediente } from '@/features/mesa-partes/api/ia.api';
import { generarConstanciaHtml } from '@/features/mesa-partes/api/constancia.api';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ESTADO_COLORS, ESTADO_LABELS, PRIORIDAD_COLORS, PRIORIDAD_LABELS, ESTADOS, type EstadoExpediente } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { PATHS } from '@/routes/paths';
import { getErrorMessage } from '@/lib/errors';
import { useAuth } from '@/providers/AuthProvider';

export function ExpedienteDetailPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const { perfil } = useAuth();
  const [iaLoading, setIaLoading] = useState(false);
  const [iaMsg, setIaMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [constanciaLoading, setConstanciaLoading] = useState(false);

  const expQ = useQuery({ queryKey: ['expediente', id], queryFn: () => fetchExpediente(id) });
  const movQ = useQuery({ queryKey: ['expediente', id, 'movimientos'], queryFn: () => fetchMovimientos(id) });
  const docQ = useQuery({ queryKey: ['expediente', id, 'documentos'], queryFn: () => fetchDocumentos(id) });
  const reqQ = useQuery({ queryKey: ['expediente', id, 'requisitos'], queryFn: () => fetchRequisitos(id) });
  const areasQ = useQuery({ queryKey: ['areas'], queryFn: fetchAreas });

  const mut = useMutation({
    mutationFn: (payload: Record<string, unknown>) => updateExpediente(id, payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['expediente', id] }); qc.invalidateQueries({ queryKey: ['expediente', id, 'movimientos'] }); },
  });

  const exp = expQ.data;
  const canManage = perfil && ['superadmin','admin_municipal','operador_mesa_partes','jefe_area','funcionario'].includes(perfil.rol);

  const runIA = async () => {
    if (!exp) return;
    setIaLoading(true); setIaMsg(null);
    try {
      const res = await analizarExpediente(exp.id);
      setIaMsg(
        `Análisis IA completado. TUPA: ${res.tupa ? `${res.tupa.codigo} — ${res.tupa.denominacion}` : 'no identificado'} · Área sugerida: ${res.area.nombre ?? 'no identificada'}.`,
      );
      qc.invalidateQueries({ queryKey: ['expediente', id] });
      qc.invalidateQueries({ queryKey: ['expediente', id, 'requisitos'] });
    } catch (e) { setIaMsg(getErrorMessage(e)); }
    finally { setIaLoading(false); }
  };

  const verConstancia = async () => {
    if (!exp) return;
    // Abrimos la ventana de forma sincrónica para evitar el bloqueo de pop-ups.
    const win = window.open('', '_blank');
    setConstanciaLoading(true);
    setActionMsg(null);
    try {
      const html = await generarConstanciaHtml(exp.id);
      if (!win) {
        setActionMsg('El navegador bloqueó la ventana. Permite ventanas emergentes para ver la constancia.');
        return;
      }
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
    } catch (e) {
      win?.close();
      setActionMsg(getErrorMessage(e));
    } finally {
      setConstanciaLoading(false);
    }
  };

  const download = async (path: string, name: string) => {
    try {
      const url = await getSignedUrl(path);
      const a = document.createElement('a'); a.href = url; a.download = name; a.target = '_blank'; a.click();
    } catch (e) { setActionMsg(getErrorMessage(e)); }
  };

  const setEstado = async (estado: string) => {
    setActionMsg(null);
    try { await mut.mutateAsync({ estado }); setActionMsg('Estado actualizado.'); }
    catch (e) { setActionMsg(getErrorMessage(e)); }
  };

  const derivar = async (areaId: string) => {
    if (!areaId) return;
    setActionMsg(null);
    try {
      await derivarExpediente(id, areaId);
      qc.invalidateQueries({ queryKey: ['expediente', id] });
      qc.invalidateQueries({ queryKey: ['expediente', id, 'movimientos'] });
      qc.invalidateQueries({ queryKey: ['bandeja'] });
      setActionMsg('Expediente derivado y responsable actualizado.');
    } catch (e) { setActionMsg(getErrorMessage(e)); }
  };

  if (expQ.isLoading) return <div className="p-6 text-slate-500">Cargando expediente...</div>;
  if (expQ.error || !exp) return <div className="p-6 text-red-600">Error: {getErrorMessage(expQ.error)}</div>;

  const adm = exp.administrado as any;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to={PATHS.expedientes} className="text-slate-500 hover:text-slate-800"><ArrowLeft className="h-5 w-5" /></Link>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">{exp.codigo_unico}</h1>
            <Badge className={ESTADO_COLORS[exp.estado as EstadoExpediente]}>{ESTADO_LABELS[exp.estado as EstadoExpediente]}</Badge>
            <Badge className={PRIORIDAD_COLORS[exp.prioridad]}>{PRIORIDAD_LABELS[exp.prioridad]}</Badge>
          </div>
          <p className="text-sm text-slate-500">{exp.asunto}</p>
        </div>
        {canManage && <Button variant="secondary" onClick={runIA} disabled={iaLoading}><Sparkles className="h-4 w-4" />{iaLoading ? 'Analizando...' : 'Analizar con IA'}</Button>}
        {canManage && <Button variant="secondary" onClick={verConstancia} disabled={constanciaLoading}><Printer className="h-4 w-4" />{constanciaLoading ? 'Generando...' : 'Constancia'}</Button>}
      </div>

      {iaMsg && <div className="rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-800">{iaMsg}</div>}
      {actionMsg && <div className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">{actionMsg}</div>}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><h2 className="font-semibold text-slate-900">Datos del expediente</h2></CardHeader>
          <CardBody>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Field label="Tipo trámite" value={exp.tipo_tramite} />
              <Field label="Canal" value={exp.canal} />
              <Field label="Área actual" value={(exp.area_actual as any)?.nombre || 'Por asignar'} />
              <Field label="Responsable actual" value={exp.responsable_actual ? `${exp.responsable_actual.nombres ?? ''} ${exp.responsable_actual.apellidos ?? ''}`.trim() || 'Pendiente de recepción' : 'Pendiente de recepción'} />
              <Field label="Documento emitido" value={exp.numero_resolucion || '-'} />
              <Field label="Área sugerida IA" value={(exp.area_sugerida_ia as any)?.nombre ? `${(exp.area_sugerida_ia as any).nombre} (${exp.ia_confianza_area ?? '-'}%)` : '-'} />
              <Field label="Fecha registro" value={formatDate(exp.fecha_registro)} />
              <Field label="Fecha límite" value={formatDate(exp.fecha_limite)} />
              <Field label="Administrado" value={adm ? (adm.razon_social || `${adm.nombres ?? ''} ${adm.apellidos ?? ''}`.trim()) : '-'} />
              <Field label="Documento" value={adm?.numero_documento || '-'} />
            </dl>
            {exp.resumen_ia && <div className="mt-4 rounded-lg bg-indigo-50 p-3 text-sm text-slate-700"><span className="font-medium text-indigo-900">Resumen IA: </span>{exp.resumen_ia}</div>}
            {exp.respuesta && <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900"><span className="font-medium">Respuesta: </span>{exp.respuesta}</div>}
            {exp.observacion && <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><span className="font-medium">Observación: </span>{exp.observacion}</div>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader><h2 className="font-semibold text-slate-900">Acciones</h2></CardHeader>
          <CardBody className="space-y-3">
            {canManage && (
              <>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Cambiar estado</span>
                  <div className="flex gap-2">
                    <select id="estadoSel" className="flex-1 rounded-lg border border-slate-300 px-2 py-2 text-sm" defaultValue={exp.estado}>
                      {ESTADOS.map((e) => <option key={e} value={e}>{ESTADO_LABELS[e]}</option>)}
                    </select>
                    <Button size="sm" variant="secondary" onClick={() => { const v = (document.getElementById('estadoSel') as HTMLSelectElement).value; setEstado(v); }}>Aplicar</Button>
                  </div>
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Derivar a área</span>
                  <div className="flex gap-2">
                    <select id="areaSel" className="flex-1 rounded-lg border border-slate-300 px-2 py-2 text-sm" defaultValue={exp.area_actual_id ?? ''}>
                      <option value="">Seleccionar...</option>
                      {(areasQ.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                    </select>
                    <Button size="sm" onClick={() => { const v = (document.getElementById('areaSel') as HTMLSelectElement).value; derivar(v); }}><Send className="h-3.5 w-3.5" />Derivar</Button>
                  </div>
                </label>
              </>
            )}
                        <div className="text-xs text-slate-500">IA: {exp.ia_estado}{exp.ia_modelo ? ` (${exp.ia_modelo})` : ''}</div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><h2 className="font-semibold text-slate-900">Requisitos / Checklist</h2></CardHeader>
          <CardBody>
            {(reqQ.data?.length ?? 0) === 0 ? <p className="text-sm text-slate-500">Sin requisitos registrados. Ejecuta el análisis IA o registra manualmente.</p> : (
              <ul className="space-y-2">
                {reqQ.data!.map((r) => (
                  <li key={r.id} className="flex items-start gap-2 text-sm">
                    <span className={`mt-0.5 inline-block h-4 w-4 shrink-0 rounded border ${r.cumple === true ? 'bg-emerald-500 border-emerald-500' : r.cumple === false ? 'bg-red-500 border-red-500' : 'border-slate-300'}`} />
                    <div>
                      <div className="text-slate-800">{r.descripcion} {r.obligatorio && <span className="text-red-500">*</span>}</div>
                      <div className="text-xs text-slate-500">{r.verificado_por_ia ? `IA ${r.confianza ?? ''}%` : 'Manual'}{r.evidencia ? ` — ${r.evidencia}` : ''}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader><h2 className="font-semibold text-slate-900">Línea de tiempo</h2></CardHeader>
          <CardBody>
            <ol className="space-y-3">
              {(movQ.data ?? []).map((m) => (
                <li key={m.id} className="border-l-2 border-slate-200 pl-3 text-sm">
                  <div className="font-medium text-slate-800">{ESTADO_LABELS[m.estado_nuevo as EstadoExpediente] || m.estado_nuevo}</div>
                  <div className="text-xs text-slate-500">{(m as any).area_destino?.nombre || ''} · {formatDate(m.created_at)}</div>
                  {m.comentario && <div className="text-xs text-slate-600">{m.comentario}</div>}
                </li>
              ))}
              {(movQ.data?.length ?? 0) === 0 && <p className="text-sm text-slate-500">Sin movimientos.</p>}
            </ol>
          </CardBody>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader><h2 className="font-semibold text-slate-900">Documentos</h2></CardHeader>
          <CardBody>
            {(docQ.data?.length ?? 0) === 0 ? <p className="text-sm text-slate-500">Sin documentos.</p> : (
              <ul className="divide-y divide-slate-100">
                {docQ.data!.map((d) => (
                  <li key={d.id} className="flex items-center justify-between py-2 text-sm">
                    <div><span className="font-medium text-slate-800">{d.nombre_archivo}</span> <span className="text-slate-400">({d.tipo})</span></div>
                    <Button size="sm" variant="ghost" onClick={() => download(d.storage_path, d.nombre_archivo)}><FileDown className="h-4 w-4" />Descargar</Button>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return <div><dt className="text-slate-500">{label}</dt><dd className="font-medium text-slate-900">{value}</dd></div>;
}
