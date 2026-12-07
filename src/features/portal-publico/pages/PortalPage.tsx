import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'react-router-dom';
import { Search, Clock, FileText, Printer, Copy, ExternalLink, QrCode, MapPin, UserRoundCheck, CheckCircle2 } from 'lucide-react';
import { consultaSchema, type ConsultaInput } from '../schemas/consulta.schema';
import { consultarExpedientePublico, type ConsultaPublicaResult } from '../api/portal.api';
import { buildComprobantePublicoHtml } from '../utils/comprobante';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ESTADO_COLORS, ESTADO_LABELS, PRIORIDAD_COLORS, PRIORIDAD_LABELS, type EstadoExpediente } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { getErrorMessage } from '@/lib/errors';
import { buildPortalUrl, buildQrImageUrl } from '@/lib/portal';
import { printHtmlDocument } from '@/lib/files';

export function PortalPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const codigoParam = searchParams.get('codigo') ?? '';
  const documentoParam = searchParams.get('documento') ?? '';
  const autoConsultado = useRef(false);
  const [result, setResult] = useState<ConsultaPublicaResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ConsultaInput>({
    resolver: zodResolver(consultaSchema),
    defaultValues: { codigo: codigoParam, documento: documentoParam },
  });

  const onSubmit = async (data: ConsultaInput) => {
    setError(null);
    setResult(null);
    try {
      const found = await consultarExpedientePublico(data.codigo, data.documento);
      setResult(found);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('codigo', data.codigo.trim());
        next.delete('documento');
        return next;
      }, { replace: true });
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  useEffect(() => {
    if (autoConsultado.current || !codigoParam || !documentoParam) return;
    autoConsultado.current = true;
    void onSubmit({ codigo: codigoParam, documento: documentoParam });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const portalUrl = result?.codigo ? buildPortalUrl(result.codigo) : '';
  const qrUrl = portalUrl ? buildQrImageUrl(portalUrl) : '';

  const copiarEnlace = async () => {
    if (!portalUrl) return;
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setError('No se pudo copiar el enlace. Copia el código de consulta manualmente.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
          <img src="/escudo-camana.png" alt="Escudo de Camaná" className="h-10 w-10 object-contain" />
          <div><div className="font-bold text-slate-900">Mesa de Partes IA</div><div className="text-xs text-slate-500">Municipalidad Provincial de Camaná — Consulta ciudadana</div></div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 space-y-6">
        <Card>
          <CardHeader><h1 className="text-lg font-semibold text-slate-900">Consulta el estado de tu expediente</h1><p className="text-sm text-slate-500">Ingresa el código de expediente y tu DNI/RUC. También puedes abrir el enlace o escanear el QR que aparece en tu constancia de recepción.</p></CardHeader>
          <CardBody>
            <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] items-end">
              <Input label="Código de expediente" placeholder="EXP-2026-00001" {...register('codigo')} error={errors.codigo?.message} />
              <Input label="DNI / RUC" placeholder="12345678" {...register('documento')} error={errors.documento?.message} />
              <Button type="submit" disabled={isSubmitting}><Search className="h-4 w-4" />{isSubmitting ? 'Buscando...' : 'Consultar'}</Button>
            </form>
            {error && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          </CardBody>
        </Card>

        {result && !result.encontrado && (
          <Card><CardBody><p className="text-sm text-slate-600">No se encontró un expediente con esos datos. Verifica el código y el DNI/RUC.</p></CardBody></Card>
        )}

        {result?.encontrado && (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-slate-900">{result.codigo}</h2>
                  <Badge className={ESTADO_COLORS[result.estado as EstadoExpediente] || 'bg-slate-100 text-slate-700'}>{ESTADO_LABELS[result.estado as EstadoExpediente] || result.estado}</Badge>
                  {result.prioridad && <Badge className={PRIORIDAD_COLORS[result.prioridad] || ''}>{PRIORIDAD_LABELS[result.prioridad] || result.prioridad}</Badge>}
                </div>
                <p className="mt-1 text-sm text-slate-600">{result.asunto}</p>
              </CardHeader>
              <CardBody className="space-y-4">
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-slate-500">Tipo de trámite</dt><dd className="font-medium text-slate-900">{result.tipo_tramite}</dd></div>
                  <div><dt className="text-slate-500">Área actual</dt><dd className="font-medium text-slate-900">{result.area_actual || 'Por asignar'}{result.area_actual_siglas ? <span className="ml-1 text-xs font-normal text-slate-500">({result.area_actual_siglas})</span> : null}</dd></div>
                  <div><dt className="text-slate-500">Responsable actual</dt><dd className="font-medium text-slate-900">{result.responsable_actual || 'Pendiente de recepción'}</dd></div>
                  <div><dt className="text-slate-500">Fecha de registro</dt><dd className="font-medium text-slate-900">{formatDate(result.fecha_registro)}</dd></div>
                  <div><dt className="text-slate-500">Fecha límite</dt><dd className="font-medium text-slate-900">{formatDate(result.fecha_limite)}</dd></div>
                </dl>
                {result.resumen && <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><span className="font-medium text-slate-900">Resumen: </span>{result.resumen}</div>}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => printHtmlDocument(buildComprobantePublicoHtml(result))}>
                    <Printer className="h-4 w-4" /> Imprimir comprobante
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={copiarEnlace}>
                    <Copy className="h-4 w-4" /> {copiado ? 'Enlace copiado' : 'Copiar enlace de consulta'}
                  </Button>
                </div>
              </CardBody>
            </Card>

            {(result.respuesta || result.numero_resolucion) && (
              <Card className="lg:col-span-3">
                <CardHeader><div className="flex items-center gap-2 font-semibold text-slate-900"><CheckCircle2 className="h-4 w-4" /> Respuesta de la municipalidad</div></CardHeader>
                <CardBody className="space-y-2 text-sm">
                  {result.numero_resolucion && (
                    <div className="font-mono text-xs text-slate-600">Documento emitido: <span className="font-semibold text-slate-900">{result.numero_resolucion}</span></div>
                  )}
                  {result.respuesta && <p className="whitespace-pre-wrap text-slate-700">{result.respuesta}</p>}
                </CardBody>
              </Card>
            )}

            <Card>
              <CardHeader><div className="flex items-center gap-2 font-semibold text-slate-900"><MapPin className="h-4 w-4" /> Ubicación actual del expediente</div></CardHeader>
              <CardBody className="space-y-3 text-sm">
                <div className="rounded-lg bg-primary-50 p-3">
                  <div className="text-xs uppercase tracking-wide text-primary-700">Oficina responsable</div>
                  <div className="mt-1 font-semibold text-primary-900">{result.area_actual || 'Por asignar'}</div>
                  {result.area_actual_siglas && <div className="text-xs text-primary-700">Siglas: {result.area_actual_siglas}</div>}
                </div>
                <div className="flex items-start gap-2 rounded-lg border border-slate-200 p-3">
                  <UserRoundCheck className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <div className="text-xs uppercase tracking-wide text-slate-500">Responsable</div>
                    <div className="font-medium text-slate-900">{result.responsable_actual || 'Pendiente de recepción en mesa de partes'}</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-lg border border-slate-200 p-3">
                  <Clock className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <div className="text-xs uppercase tracking-wide text-slate-500">Último movimiento</div>
                    <div className="font-medium text-slate-900">
                      {result.ultimo_movimiento ? (ESTADO_LABELS[result.ultimo_movimiento.estado as EstadoExpediente] || result.ultimo_movimiento.estado) : 'Sin movimientos registrados'}
                    </div>
                    {result.ultimo_movimiento && (
                      <div className="text-xs text-slate-500">
                        {result.ultimo_movimiento.area || ''}{result.ultimo_movimiento.fecha ? ` · ${formatDate(result.ultimo_movimiento.fecha)}` : ''}
                      </div>
                    )}
                  </div>
                </div>
                <div className={`rounded-lg p-3 text-xs ${result.recepcionado ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                  {result.recepcionado ? 'Expediente recepcionado por el área responsable.' : 'El expediente está pendiente de recepción por el área responsable.'}
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader><div className="flex items-center gap-2 font-semibold text-slate-900"><QrCode className="h-4 w-4" /> Código de consulta en línea</div></CardHeader>
              <CardBody className="space-y-3 text-sm">
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-xs uppercase tracking-wide text-slate-500">Código de consulta</div>
                  <div className="mt-1 font-mono text-lg font-bold text-slate-900">{result.codigo}</div>
                </div>
                {qrUrl && <img src={qrUrl} alt="QR de consulta en línea" className="mx-auto h-36 w-36 rounded-lg border border-slate-200" />}
                {portalUrl && (
                  <a href={portalUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1 text-xs text-primary-700 hover:underline">
                    <ExternalLink className="h-3.5 w-3.5" /> Abrir enlace directo
                  </a>
                )}
                <p className="text-xs text-slate-500">Comparte este código con el ciudadano. Para verificar el estado deberá ingresar además su DNI/RUC.</p>
              </CardBody>
            </Card>

            <Card>
              <CardHeader><div className="flex items-center gap-2 font-semibold text-slate-900"><Clock className="h-4 w-4" /> Línea de tiempo</div></CardHeader>
              <CardBody>
                <ol className="space-y-4">
                  {(result.linea_tiempo ?? []).map((m, i) => (
                    <li key={i} className="relative pl-4 border-l-2 border-slate-200">
                      <div className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-primary-500" />
                      <div className="text-sm font-medium text-slate-900">{ESTADO_LABELS[m.estado as EstadoExpediente] || m.estado}</div>
                      <div className="text-xs text-slate-500">{m.area || ''}</div>
                      <div className="text-xs text-slate-400">{formatDate(m.fecha)}</div>
                      {m.detalle && <div className="text-xs text-slate-600 mt-0.5">{m.detalle}</div>}
                    </li>
                  ))}
                </ol>
              </CardBody>
            </Card>

            {(result.documentos?.length ?? 0) > 0 && (
              <Card className="lg:col-span-3">
                <CardHeader><div className="flex items-center gap-2 font-semibold text-slate-900"><FileText className="h-4 w-4" /> Documentos disponibles</div></CardHeader>
                <CardBody>
                  <ul className="divide-y divide-slate-100">
                    {result.documentos!.map((d, i) => (
                      <li key={i} className="flex items-center justify-between py-2 text-sm">
                        <span className="text-slate-800">{d.nombre} <span className="text-slate-400">({d.tipo})</span></span>
                        <span className="text-slate-500">{formatDate(d.fecha)}</span>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
