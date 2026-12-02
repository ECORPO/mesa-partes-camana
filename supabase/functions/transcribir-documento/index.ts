import { corsResponse } from '../_shared/cors.ts';
import { errorResponse, json } from '../_shared/http.ts';
import { getAdminClient } from '../_shared/supabase.ts';
import { requireUser } from '../_shared/auth.ts';
import { callAI, callAIWithFiles, getAIProvider } from '../_shared/ai/provider.ts';
import { buildTranscripcionPrompt } from '../_shared/ai/prompts.ts';
import { esEtiquetaFormulario, normalizarTranscripcion } from '../_shared/ai/extraerDatos.ts';

const MAX_BYTES = 18 * 1024 * 1024;

function guessMime(name: string) {
  const lower = (name || '').toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function toBase64(bytes: Uint8Array) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function parseJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? JSON.parse(match[0]) : null;
  }
}

function cleanText(value: unknown, max = 300) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function parseDataUrl(value: string) {
  const match = value.match(/^data:([^;]+);base64,(.*)$/s);
  if (match) return { mimeType: match[1] || 'image/jpeg', base64: match[2] };
  return { mimeType: 'image/jpeg', base64: value.replace(/\s+/g, '') };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return corsResponse();
  if (req.method !== 'POST') return errorResponse('Método no permitido', 405);

  try {
    const { user } = await requireUser(req);
    const body = await req.json().catch(() => ({}));
    const documentoId = body?.documento_id as string | undefined;
    const storagePath = body?.storage_path as string | undefined;
    const archivoBase64 = body?.archivo_base64 as string | undefined;
    const paginasBase64 = Array.isArray(body?.paginas_base64)
      ? (body.paginas_base64 as unknown[])
        .filter((p): p is string => typeof p === 'string' && p.length > 100)
        .slice(0, 5)
      : [];
    const textoPdf = cleanText(body?.texto_pdf || body?.texto_extraido || body?.texto, 60000);

    if (!documentoId && !storagePath && !archivoBase64 && paginasBase64.length === 0 && !textoPdf) {
      return errorResponse('Envía documento_id, storage_path, archivo_base64, paginas_base64 o texto_pdf', 400);
    }

    const admin = getAdminClient();
    const { data: perfil } = await admin
      .from('perfiles')
      .select('municipalidad_id')
      .eq('id', user.id)
      .maybeSingle();
    if (!perfil?.municipalidad_id) return errorResponse('Perfil sin municipalidad asignada', 403);

    let nombreArchivo = cleanText(body?.nombre_archivo, 240) || 'documento';
    let mimeType = cleanText(body?.mime_type, 120) || guessMime(nombreArchivo);
    let bytes: Uint8Array | null = null;

    const provider = getAIProvider();
    // Con Groq solo se usa el texto del OCR local; no hace falta descargar ni
    // procesar el archivo pesado en la Edge Function.
    const usarSoloTexto = provider === 'groq' && Boolean(textoPdf);

    if (documentoId) {
      const { data: doc } = await admin
        .from('expediente_documentos')
        .select('id, nombre_archivo, storage_path, mime_type, municipalidad_id')
        .eq('id', documentoId)
        .maybeSingle();
      if (!doc) return errorResponse('Documento no encontrado', 404);
      if (doc.municipalidad_id !== perfil.municipalidad_id) return errorResponse('Sin acceso al documento', 403);

      nombreArchivo = doc.nombre_archivo || nombreArchivo;
      mimeType = cleanText(body?.mime_type, 120) || doc.mime_type || guessMime(nombreArchivo);
      if (!usarSoloTexto) {
        const { data: blob, error: dlErr } = await admin.storage.from('expedientes').download(doc.storage_path);
        if (dlErr || !blob) throw new Error(`No se pudo descargar el documento: ${dlErr?.message ?? 'archivo vacío'}`);
        bytes = new Uint8Array(await blob.arrayBuffer());
      }
    } else if (storagePath) {
      if (!storagePath.startsWith(`${perfil.municipalidad_id}/`)) return errorResponse('Ruta de archivo no autorizada', 403);
      if (!usarSoloTexto) {
        const { data: blob, error: dlErr } = await admin.storage.from('expedientes').download(storagePath);
        if (dlErr || !blob) throw new Error(`No se pudo descargar el archivo temporal: ${dlErr?.message ?? 'archivo vacío'}`);
        bytes = new Uint8Array(await blob.arrayBuffer());
      }
    } else if (archivoBase64) {
      let raw = archivoBase64;
      if (raw.startsWith('data:')) {
        const match = raw.match(/^data:([^;]+);base64,(.*)$/s);
        if (match) {
          mimeType = match[1] || mimeType;
          raw = match[2];
        }
      }
      if (!usarSoloTexto) {
        const binary = atob(raw);
        bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      }
    }

    if (!bytes && !textoPdf && paginasBase64.length === 0) return errorResponse('El archivo está vacío', 400);
    if (bytes && bytes.byteLength === 0) return errorResponse('El archivo está vacío', 400);
    if (bytes && bytes.byteLength > MAX_BYTES) {
      return errorResponse('El archivo supera el límite de 18 MB para OCR. Comprime la imagen o divide el PDF.', 413);
    }
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
      return errorResponse('Formato no soportado. Usa PDF, JPG, PNG o WEBP.', 415);
    }

    const prompt = buildTranscripcionPrompt({ nombreArchivo, mimeType, textoPdf });

    // Groq trabaja siempre con texto: el OCR se hace en el navegador con
    // Tesseract.js. Así se evitan imágenes pesadas y límites de tokens.
    // Para Google se puede enviar el PDF completo como inlineData.
    if (provider === 'groq' && !textoPdf) {
      return errorResponse(
        'No se pudo extraer texto del documento en el navegador. Reintenta el OCR local o completa los datos manualmente.',
        422,
      );
    }

    // Si el navegador ya extrajo texto con Tesseract.js/pdfjs, se envía solo
    // texto para evitar imágenes pesadas que excedan los límites de Groq.
    const files = provider === 'groq'
      ? []
      : textoPdf
        ? []
        : paginasBase64.length > 0
          ? paginasBase64.map(parseDataUrl)
          : bytes && mimeType.startsWith('image/')
            ? [{ mimeType, base64: toBase64(bytes) }]
            : bytes && mimeType === 'application/pdf' && provider === 'google'
              ? [{ mimeType, base64: toBase64(bytes) }]
              : [];

    if (provider !== 'google' && files.length === 0 && !textoPdf) {
      return errorResponse(
        'El PDF no tiene texto seleccionable y no se recibieron sus páginas como imagen. Vuelve a subirlo desde Nuevo expediente para convertirlo a JPEG, o configura AI_PROVIDER=google.',
        422,
      );
    }

    const ai = files.length > 0
      ? await callAIWithFiles(prompt, files)
      : await callAI(prompt);
    const parsed = parseJson(ai.text);
    if (!parsed) throw new Error('La IA no devolvió JSON válido para la transcripción');

    const normalizado = normalizarTranscripcion(parsed, textoPdf);
    const texto = normalizado.texto;
    const remitente = normalizado.remitente;
    const asunto = normalizado.asunto;
    const tipoTramite = normalizado.tramite_sugerido;
    const tupaSugerida = parsed?.tupa ?? {};
    const tupaCodigo = cleanText(tupaSugerida?.codigo, 40);
    const tupaDenominacionRaw = cleanText(tupaSugerida?.denominacion, 300);
    // Si la IA devolvió una etiqueta impresa, se descarta.
    const tupaDenominacion = esEtiquetaFormulario(tupaDenominacionRaw) ? '' : tupaDenominacionRaw;

    // Intentar emparejar la sugerencia con el catálogo TUPA de la municipalidad.
    let tupaMatch: any = null;

    if (perfil?.municipalidad_id) {
      const { data: tupas } = await admin
        .from('tupa_procedimientos')
        .select('id, codigo, denominacion, palabras_clave')
        .eq('municipalidad_id', perfil.municipalidad_id)
        .eq('activo', true);

      const codigo = tupaCodigo.toUpperCase();
      const denominacion = (tupaDenominacion || tipoTramite || asunto).toLowerCase();
      const textoBusqueda = `${texto} ${asunto} ${tipoTramite}`.toLowerCase();

      tupaMatch =
        (tupas ?? []).find((t: any) => codigo && t.codigo.toUpperCase() === codigo) ||
        (tupas ?? []).find((t: any) => {
          const name = String(t.denominacion || '').toLowerCase();
          return denominacion.length > 5 && (name.includes(denominacion) || denominacion.includes(name));
        }) ||
        (tupas ?? []).find((t: any) =>
          Array.isArray(t.palabras_clave) &&
          t.palabras_clave.some((k: string) => k && textoBusqueda.includes(String(k).toLowerCase())),
        ) ||
        null;
    }

    if (documentoId) {
      await admin
        .from('expediente_documentos')
        .update({ texto_extraido: texto || null, ocr_usado: true })
        .eq('id', documentoId);
    }

    return json({
      ok: true,
      documento_id: documentoId ?? null,
      texto,
      texto_extraido: texto,
      // Formato plano solicitado por el frontend.
      tipo_persona: normalizado.tipo_persona,
      dni_ruc: normalizado.dni_ruc,
      nombres: normalizado.nombres,
      apellidos_o_razon_social: normalizado.apellidos_o_razon_social,
      correo: normalizado.correo,
      telefono: normalizado.telefono,
      direccion: normalizado.direccion,
      asunto,
      tramite_sugerido: tipoTramite,
      // Formato anidado conservado por compatibilidad.
      remitente,
      tipo_tramite: tipoTramite,
      resumen: normalizado.resumen,
      tupa: {
        id: tupaMatch?.id ?? null,
        codigo: tupaMatch?.codigo ?? (tupaCodigo || null),
        denominacion: tupaMatch?.denominacion ?? (tupaDenominacion || null),
        confianza: Number(tupaSugerida?.confianza ?? 0) || null,
      },
      ocr_usado: files.length > 0 || Boolean(textoPdf),
      proveedor: ai.provider,
      modelo: ai.model,
      latencia_ms: ai.latencia_ms,
    });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : 'Error interno';
    return errorResponse(msg, 500);
  }
});
