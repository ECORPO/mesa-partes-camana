import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import {
  Camera,
  CheckCircle2,
  Download,
  FileText,
  Link as LinkIcon,
  Loader2,
  Printer,
  Save,
  ScanLine,
  Sparkles,
  Upload,
} from 'lucide-react';
import { expedienteSchema, type ExpedienteInput } from '../schemas/expediente.schema';
import { fetchTupa } from '@/features/tupa/api/tupa.api';
import { fetchAreas } from '@/features/areas/api/areas.api';
import { upsertAdministrado } from '@/features/administrados/api/administrados.api';
import {
  createDocumento,
  createExpediente,
  moverDocumentoStorage,
  uploadDocumento,
  uploadOcrTemporal,
} from '@/features/expedientes/api/expedientes.api';
import { analizarExpediente, type AnalisisIAResponse } from '../api/ia.api';
import { guessMimeType, transcribirDocumento, type TranscripcionRemitente, type TranscripcionResponse } from '../api/ocr.api';
import { extraerTextoConTesseract, mensajeError, recortarTextoParaModelo } from '../utils/ocrClient';
import { esEtiquetaFormulario, extraerDatosRespaldo } from '../utils/extraerDatos';
import { generarConstanciaHtml } from '../api/constancia.api';
import { CameraCapture } from '../components/CameraCapture';
import { useAuth } from '@/providers/AuthProvider';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { getErrorMessage } from '@/lib/errors';
import { buildPortalUrl, buildQrImageUrl } from '@/lib/portal';
import { downloadHtmlFile, printHtmlDocument } from '@/lib/files';
import { PATHS } from '@/routes/paths';

type RegistroResultado = {
  id: string;
  codigo: string;
  portalUrl: string;
};

type OcrData = Partial<Omit<TranscripcionResponse, 'remitente' | 'tupa'>> & {
  /** Alias planos que puede devolver la IA ademas del formato actual. */
  apellidos?: string;
  razon_social?: string;
  remitente?: Partial<TranscripcionRemitente>;
  tupa?: Partial<TranscripcionResponse['tupa']>;
};

export function NuevoExpedientePage() {
  const { perfil } = useAuth();
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [tempPath, setTempPath] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [ocr, setOcr] = useState<TranscripcionResponse | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrMsg, setOcrMsg] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'error' | 'ok' | 'info'; text: string } | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [resultado, setResultado] = useState<RegistroResultado | null>(null);
  const [analisis, setAnalisis] = useState<AnalisisIAResponse | null>(null);
  const [constanciaHtml, setConstanciaHtml] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const inputFileRef = useRef<HTMLInputElement>(null);
  const tupaQ = useQuery({ queryKey: ['tupa'], queryFn: fetchTupa });
  const areasQ = useQuery({ queryKey: ['areas'], queryFn: fetchAreas });

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<ExpedienteInput>({
    resolver: zodResolver(expedienteSchema) as any,
    defaultValues: { tipo_persona: 'natural', canal: 'presencial', prioridad: 'normal', folios: 1 },
  });

  const tipoPersona = watch('tipo_persona');
  const tupaId = watch('tupa_id');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const onTupaChange = (id: string) => {
    setValue('tupa_id', id);
    const t = (tupaQ.data ?? []).find((x) => x.id === id);
    if (t) {
      setValue('tipo_tramite', t.denominacion);
      if (t.area_responsable_id) setValue('area_actual_id', t.area_responsable_id);
    }
  };

  const autocompletarConOcr = (data: OcrData, textoLocal = '') => {
    const rem = data.remitente ?? {};
    const respaldo = extraerDatosRespaldo(textoLocal || data.texto || '');
    // Descarta valores que en realidad son etiquetas impresas del FUT
    // (p. ej. "/ Razón social" o "Av./Jr./Ca./Pje.").
    const esValido = (valor: string) => Boolean(valor) && !esEtiquetaFormulario(valor);
    const primero = (...valores: (string | null | undefined)[]) =>
      valores.map((valor) => (valor ?? '').trim()).find(esValido) ?? '';

    const dni = primero(data.dni_ruc, rem.numero_documento, respaldo.dni_ruc).replace(/\D/g, '').slice(0, 11);
    const tipoRaw = primero(data.tipo_persona, rem.tipo_persona, respaldo.tipo_persona);
    const tipo: 'natural' | 'juridica' = dni.length === 11
      ? 'juridica'
      : dni.length === 8
        ? 'natural'
        : tipoRaw === 'juridica'
          ? 'juridica'
          : 'natural';

    const nombres = primero(data.nombres, rem.nombres, respaldo.nombres);
    const apellidosRazon = primero(
      data.apellidos_o_razon_social,
      data.apellidos,
      data.razon_social,
      rem.apellidos,
      rem.razon_social,
      respaldo.apellidos_o_razon_social,
    );

    const aplicados: string[] = [];
    setValue('tipo_persona', tipo);

    if (dni.length >= 8 && dni.length <= 11) {
      setValue('numero_documento', dni, { shouldValidate: true });
      aplicados.push('DNI/RUC');
    }

    if (tipo === 'juridica') {
      const razon = primero(data.razon_social, apellidosRazon, respaldo.apellidos_o_razon_social, nombres);
      if (razon) {
        setValue('razon_social', razon, { shouldValidate: true });
        aplicados.push('Razón social');
      }
      if (nombres && !razon) {
        setValue('razon_social', nombres, { shouldValidate: true });
        aplicados.push('Razón social');
      }
    } else {
      if (nombres) {
        setValue('nombres', nombres, { shouldValidate: true });
        aplicados.push('Nombres');
      }
      const apellidos = primero(data.apellidos, respaldo.apellidos_o_razon_social, apellidosRazon);
      if (apellidos) {
        setValue('apellidos', apellidos, { shouldValidate: true });
        aplicados.push('Apellidos');
      }
    }

    const correo = primero(data.correo, rem.email, respaldo.correo);
    if (correo && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      setValue('email', correo, { shouldValidate: true });
      aplicados.push('Correo');
    }

    const telefono = primero(data.telefono, rem.telefono, respaldo.telefono);
    if (telefono) {
      setValue('telefono', telefono);
      aplicados.push('Teléfono');
    }

    const direccion = primero(data.direccion, rem.direccion, respaldo.direccion);
    if (direccion) {
      setValue('direccion', direccion);
      aplicados.push('Dirección');
    }

    const asunto = primero(data.asunto, respaldo.asunto);
    if (asunto.length >= 5) {
      setValue('asunto', asunto, { shouldValidate: true });
      aplicados.push('Asunto');
    }

    const tramite = primero(data.tramite_sugerido, data.tipo_tramite, respaldo.tramite_sugerido, asunto);
    if (tramite.length >= 3) {
      setValue('tipo_tramite', tramite, { shouldValidate: true });
      aplicados.push('Trámite');
    }

    const tupa = (tupaQ.data ?? []).find(
      (t) =>
        (data.tupa?.id && t.id === data.tupa.id) ||
        (data.tupa?.codigo && t.codigo.toUpperCase() === data.tupa.codigo.toUpperCase()),
    );
    if (tupa) onTupaChange(tupa.id);

    return aplicados;
  };

  const procesarArchivo = async (nextFile: File) => {
    if (!perfil?.municipalidad_id) {
      setOcrError('No se encontró la municipalidad del usuario para procesar el documento.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(nextFile);
    setTempPath(null);
    setOcr(null);
    setOcrError(null);
    setOcrMsg('Subiendo el documento y extrayendo texto con OCR/IA...');
    setPreviewUrl(nextFile.type.startsWith('image/') ? URL.createObjectURL(nextFile) : null);

    setOcrLoading(true);
    try {
      const path = await uploadOcrTemporal(nextFile, perfil.municipalidad_id, perfil.id);
      setTempPath(path);

      const mimeType = guessMimeType(nextFile);
      const payload: {
        storage_path: string;
        mime_type: string;
        nombre_archivo: string;
        texto_pdf?: string;
      } = {
        storage_path: path,
        mime_type: mimeType,
        nombre_archivo: nextFile.name,
      };

      // OCR local en el navegador con Tesseract.js. Se envía un resumen de
      // hasta 6,500 caracteres, pero el extractor de respaldo usa el texto
      // completo de todas las páginas.
      let ocrLocalError: string | null = null;
      let textoOcrLocal = '';
      let totalCaracteres = 0;
      let infoPaginas = '';
      setOcrMsg('Extrayendo el texto del documento en el navegador (OCR local)...');
      try {
        const ocrLocal = await extraerTextoConTesseract(nextFile);
        textoOcrLocal = ocrLocal.texto;
        totalCaracteres = ocrLocal.texto.length;
        if (ocrLocal.totalPaginas) {
          infoPaginas = ocrLocal.paginasOcr
            ? `${ocrLocal.totalPaginas} páginas, ${ocrLocal.paginasOcr} con OCR`
            : `${ocrLocal.totalPaginas} páginas`;
        }
        const texto = recortarTextoParaModelo(ocrLocal.texto);
        payload.texto_pdf = texto || undefined;
        setOcrMsg(
          texto
            ? 'Texto extraído localmente. Analizando los datos del remitente con IA...'
            : 'No se detectó texto con OCR local; se intentará analizar el documento con IA...',
        );
      } catch (ocrError) {
        ocrLocalError = mensajeError(ocrError);
        console.error('No se pudo aplicar OCR local en el navegador:', ocrError);
        setOcrMsg('El OCR local falló; se intentará analizar el documento con el servidor...');
      }

      try {
        const data = await transcribirDocumento(payload);
        setOcr(data);
        const aplicados = autocompletarConOcr(data, textoOcrLocal);
        const caracteres = totalCaracteres || (data.texto || '').length;
        const detalle = [infoPaginas, `${caracteres.toLocaleString('es-PE')} caracteres`].filter(Boolean).join(', ');
        setOcrMsg(
          aplicados.length > 0
            ? `Documento procesado con IA (${detalle}). Datos autocompletados: ${aplicados.join(', ')}.`
            : data.texto || textoOcrLocal
              ? `Documento procesado (${detalle}), pero no se reconocieron datos del solicitante. Completa el formulario manualmente.`
              : 'El documento se procesó, pero no se detectó texto. Completa los datos manualmente.',
        );
      } catch (backendError) {
        const backendMsg = getErrorMessage(backendError);
        console.error('Falló transcribir-documento:', backendError);
        if (textoOcrLocal) {
          const aplicados = autocompletarConOcr({ texto: textoOcrLocal }, textoOcrLocal);
          const avisoKey = /GEMINI_API_KEY|OPENAI_API_KEY|GROQ_API_KEY|No se pudo extraer texto|no devolvió JSON|configurad|API key/i.test(backendMsg)
            ? ' Verifica la API Key de IA en Supabase Secrets (GEMINI_API_KEY/OPENAI_API_KEY/GROQ_API_KEY).'
            : '';
          setOcrError(`La extracción con IA falló: ${backendMsg}.${avisoKey}`);
          setOcrMsg(
            aplicados.length > 0
              ? `Se autocompletaron datos con el extractor local de respaldo: ${aplicados.join(', ')}. Revisa y corrige si hace falta.`
              : 'Se extrajo texto localmente, pero no se pudieron detectar campos. Completa el formulario manualmente.',
          );
          return;
        }
        throw new Error(
          ocrLocalError
            ? `OCR local: ${ocrLocalError}. Servidor IA: ${backendMsg}`
            : `${backendMsg}. Verifica la API Key de IA en Supabase Secrets (GEMINI_API_KEY/OPENAI_API_KEY/GROQ_API_KEY).`,
        );
      }
    } catch (e) {
      setOcrError(`No se pudo extraer el texto: ${getErrorMessage(e)}. Puedes completar los datos manualmente.`);
      setOcrMsg(null);
    } finally {
      setOcrLoading(false);
    }
  };

  const onFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0] ?? null;
    event.target.value = '';
    if (nextFile) void procesarArchivo(nextFile);
  };

  const onSubmit = async (data: ExpedienteInput) => {
    if (!perfil?.municipalidad_id) {
      setMsg({ type: 'error', text: 'No se encontró municipalidad del usuario.' });
      return;
    }
    setMsg(null);
    setResultado(null);
    setAnalisis(null);
    setConstanciaHtml(null);
    setCopiado(false);

    try {
      const warnings: string[] = [];
      setStep('Registrando el expediente en mesa de partes...');
      const admin = await upsertAdministrado({
        municipalidad_id: perfil.municipalidad_id,
        tipo_persona: data.tipo_persona,
        numero_documento: data.numero_documento.trim(),
        nombres: data.nombres || null,
        apellidos: data.apellidos || null,
        razon_social: data.razon_social || null,
        email: data.email || null,
        telefono: data.telefono || null,
        direccion: data.direccion || null,
      });

      const exp = await createExpediente({
        municipalidad_id: perfil.municipalidad_id,
        administrado_id: admin.id,
        tupa_id: data.tupa_id || null,
        tipo_tramite: data.tipo_tramite,
        asunto: data.asunto,
        descripcion: data.descripcion || null,
        folios: Number(data.folios),
        canal: data.canal,
        prioridad: data.prioridad,
        area_actual_id: data.area_actual_id || null,
        registrado_por: perfil.id,
        estado: 'registrado',
      }) as any;

      let docId: string | undefined;
      if (file) {
        setStep('Guardando el documento digital...');
        const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const finalPath = `${perfil.municipalidad_id}/${exp.id}/${Date.now()}-${safe}`;
        if (tempPath) {
          try {
            await moverDocumentoStorage(tempPath, finalPath);
          } catch {
            await uploadDocumento(file, finalPath);
          }
        } else {
          await uploadDocumento(file, finalPath);
        }
        const doc = await createDocumento({
          expediente_id: exp.id,
          municipalidad_id: perfil.municipalidad_id,
          tipo: 'solicitud',
          nombre_archivo: file.name,
          storage_path: finalPath,
          mime_type: file.type || 'application/pdf',
          tamano_bytes: file.size,
          es_principal: true,
          subido_por: perfil.id,
          texto_extraido: ocr?.texto || null,
          ocr_usado: Boolean(ocr?.texto),
        });
        docId = doc.id;
      }

      let analisisIA: AnalisisIAResponse | null = null;
      try {
        setStep('Clasificando el trámite según el TUPA y derivando automáticamente con IA...');
        analisisIA = await analizarExpediente(exp.id, docId, {
          autoDerivar: true,
          textoExtraido: ocr?.texto,
        });
        setAnalisis(analisisIA);
      } catch (e) {
        warnings.push(`La clasificación/derivación automática no pudo completarse: ${getErrorMessage(e)}`);
      }

      setStep('Generando la constancia de recepción imprimible...');
      try {
        const html = await generarConstanciaHtml(exp.id);
        setConstanciaHtml(html);
      } catch (e) {
        warnings.push(`La constancia no se pudo generar automáticamente: ${getErrorMessage(e)}`);
      }

      setResultado({
        id: exp.id,
        codigo: exp.codigo_unico,
        portalUrl: buildPortalUrl(exp.codigo_unico),
      });
      setMsg(
        warnings.length > 0
          ? { type: 'info', text: `Expediente ${exp.codigo_unico} registrado. ${warnings.join(' ')}` }
          : { type: 'ok', text: `Expediente ${exp.codigo_unico} registrado y derivado correctamente.` },
      );
    } catch (e) {
      setMsg({ type: 'error', text: getErrorMessage(e) });
    } finally {
      setStep(null);
    }
  };

  const copiarEnlace = async () => {
    if (!resultado) return;
    try {
      await navigator.clipboard.writeText(resultado.portalUrl);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setMsg({ type: 'error', text: 'No se pudo copiar el enlace. Copia manualmente el código de consulta.' });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Nuevo expediente</h1>
        <p className="text-sm text-slate-500">
          Escanea el documento, registra el trámite y deriva automáticamente al área responsable. Al final se genera la constancia de recepción.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><h2 className="font-semibold text-slate-900">Datos del administrado</h2></CardHeader>
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Tipo de persona</span>
              <select {...register('tipo_persona')} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                <option value="natural">Persona natural</option>
                <option value="juridica">Persona jurídica</option>
              </select>
            </label>
            <Input label="DNI / RUC" {...register('numero_documento')} error={errors.numero_documento?.message} />
            {tipoPersona === 'natural' ? (
              <>
                <Input label="Nombres" {...register('nombres')} />
                <Input label="Apellidos" {...register('apellidos')} />
              </>
            ) : (
              <Input label="Razón social" {...register('razon_social')} className="sm:col-span-1" />
            )}
            <Input label="Correo" type="email" {...register('email')} error={errors.email?.message} />
            <Input label="Teléfono" {...register('telefono')} />
            <div className="sm:col-span-2"><Input label="Dirección" {...register('direccion')} /></div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 font-semibold text-slate-900"><ScanLine className="h-4 w-4 text-primary-600" /> Documento y OCR</h2>
          </CardHeader>
          <CardBody className="space-y-3">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 px-4 py-6 text-center hover:bg-slate-50">
              <Upload className="h-8 w-8 text-slate-400" />
              <span className="mt-2 text-sm text-slate-600">{file ? file.name : 'Subir PDF o imagen'}</span>
              <span className="mt-1 text-xs text-slate-400">PDF, JPG o PNG</span>
              <input
                ref={inputFileRef}
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                className="hidden"
                onChange={onFileSelected}
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Camera className="h-4 w-4" /> Tomar foto
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={onFileSelected}
                />
              </label>
              <Button type="button" variant="secondary" size="sm" onClick={() => setCameraOpen(true)}>
                <Camera className="h-4 w-4" /> Cámara web
              </Button>
            </div>

            {previewUrl && (
              <img src={previewUrl} alt="Vista previa del documento" className="max-h-44 w-full rounded-lg border border-slate-200 object-contain" />
            )}
            {file && !previewUrl && (
              <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <FileText className="h-4 w-4" /> {file.name}
              </div>
            )}

            {ocrLoading && (
              <div className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
                <Loader2 className="h-4 w-4 animate-spin" /> Extrayendo texto y datos con IA...
              </div>
            )}
            {ocrMsg && !ocrLoading && (
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{ocrMsg}</div>
            )}
            {ocrError && (
              <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{ocrError}</div>
            )}
            {ocr?.texto && (
              <details className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <summary className="cursor-pointer font-medium">Ver texto detectado</summary>
                <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap font-sans">{ocr.texto.slice(0, 4000)}</pre>
              </details>
            )}
            <p className="text-xs text-slate-500">El texto del documento se usa para autocompletar los datos y para la clasificación IA del trámite.</p>
          </CardBody>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader><h2 className="font-semibold text-slate-900">Datos del trámite</h2></CardHeader>
          <CardBody className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Procedimiento TUPA</span>
              <select className="w-full rounded-lg border border-slate-300 px-3 py-2" value={tupaId || ''} onChange={(e) => onTupaChange(e.target.value)}>
                <option value="">Sin TUPA / otro</option>
                {(tupaQ.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.codigo} - {t.denominacion}</option>)}
              </select>
            </label>
            <Input label="Tipo de trámite" {...register('tipo_tramite')} error={errors.tipo_tramite?.message} />
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Área responsable</span>
              <select {...register('area_actual_id')} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                <option value="">Por asignar (se sugiere con IA)</option>
                {(areasQ.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            </label>
            <div className="sm:col-span-2 lg:col-span-3"><Input label="Asunto" {...register('asunto')} error={errors.asunto?.message} /></div>
            <div className="sm:col-span-2 lg:col-span-3"><Textarea label="Descripción / observaciones" rows={3} {...register('descripcion')} /></div>
            <Input label="Folios" type="number" min={1} {...register('folios')} error={errors.folios?.message} />
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Canal</span>
              <select {...register('canal')} className="w-full rounded-lg border border-slate-300 px-3 py-2"><option value="presencial">Presencial</option><option value="virtual">Virtual</option></select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Prioridad</span>
              <select {...register('prioridad')} className="w-full rounded-lg border border-slate-300 px-3 py-2"><option value="normal">Normal</option><option value="urgente">Urgente</option></select>
            </label>
          </CardBody>
        </Card>

        {step && (
          <div className="lg:col-span-3 flex items-center gap-2 rounded-lg bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
            <Loader2 className="h-4 w-4 animate-spin" /> {step}
          </div>
        )}

        <div className="lg:col-span-3 flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={isSubmitting || ocrLoading}>
            <Save className="h-4 w-4" />{isSubmitting ? 'Registrando...' : 'Registrar y derivar automáticamente'}
          </Button>
          {resultado && <Button type="button" variant="secondary" onClick={() => navigate(PATHS.expedienteDetalle(resultado.id))}>Ver expediente</Button>}
          {msg && <span className={`text-sm ${msg.type === 'error' ? 'text-red-600' : msg.type === 'info' ? 'text-indigo-700' : 'text-emerald-700'}`}>{msg.text}</span>}
        </div>
      </form>

      {resultado && (
        <Card className="overflow-hidden">
          <CardHeader className="bg-emerald-50">
            <div className="flex flex-wrap items-center gap-2 text-emerald-800">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="font-semibold">Registro completado: {resultado.codigo}</h2>
            </div>
            <p className="mt-1 text-sm text-emerald-700">
              La constancia de recepción se generó automáticamente. Puedes imprimirla, guardarla como PDF o descargarla.
            </p>
          </CardHeader>
          <CardBody className="grid gap-5 lg:grid-cols-3">
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-xs uppercase tracking-wide text-slate-500">Número de solicitud / código de consulta</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900">{resultado.codigo}</div>
              </div>
              <div className="space-y-1 text-sm">
                <div><span className="text-slate-500">Área:</span> <strong>{analisis?.derivacion?.area?.nombre ?? 'Según constancia'}</strong></div>
                <div><span className="text-slate-500">Responsable:</span> <strong>{analisis?.derivacion?.responsable?.nombre ?? 'Por asignar'}</strong></div>
                <div><span className="text-slate-500">TUPA:</span> <strong>{analisis?.tupa ? `${analisis.tupa.codigo} — ${analisis.tupa.denominacion}` : 'Según constancia'}</strong></div>
                <div><span className="text-slate-500">Derivación:</span> <strong>{analisis?.derivacion?.automatica ? 'Automática por IA' : 'Pendiente/manual'}</strong></div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-xs font-medium text-slate-600">Consulta en línea</div>
                <div className="mt-2 flex items-center gap-3">
                  <img src={buildQrImageUrl(resultado.portalUrl)} alt="QR de consulta" className="h-24 w-24 rounded border border-slate-200" />
                  <div className="min-w-0 space-y-1">
                    <a href={resultado.portalUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-primary-700 hover:underline">
                      <LinkIcon className="h-3.5 w-3.5 shrink-0" /> Abrir consulta pública
                    </a>
                    <Button type="button" size="sm" variant="secondary" onClick={copiarEnlace}>
                      {copiado ? 'Enlace copiado' : 'Copiar enlace'}
                    </Button>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={() => constanciaHtml && printHtmlDocument(constanciaHtml)} disabled={!constanciaHtml}>
                  <Printer className="h-4 w-4" /> Imprimir / PDF
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => constanciaHtml && downloadHtmlFile(constanciaHtml, `constancia-${resultado.codigo}.html`)}
                  disabled={!constanciaHtml}
                >
                  <Download className="h-4 w-4" /> Descargar
                </Button>
              </div>
            </div>
            <div className="lg:col-span-2">
              {constanciaHtml ? (
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <iframe title={`Constancia ${resultado.codigo}`} srcDoc={constanciaHtml} className="h-[560px] w-full bg-white" />
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                  No se pudo generar la vista previa. Puedes abrir el expediente y generarla nuevamente.
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {cameraOpen && (
        <CameraCapture
          onCapture={(captured) => { setCameraOpen(false); void procesarArchivo(captured); }}
          onClose={() => setCameraOpen(false)}
        />
      )}
    </div>
  );
}



