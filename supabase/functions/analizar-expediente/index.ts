import { corsResponse } from '../_shared/cors.ts';
import { errorResponse, json } from '../_shared/http.ts';
import { getAdminClient } from '../_shared/supabase.ts';
import { requireUser } from '../_shared/auth.ts';
import { callAI } from '../_shared/ai/provider.ts';
import { buildAnalisisPrompt } from '../_shared/ai/prompts.ts';
import { inferirAreaPorPalabras } from '../_shared/ai/enrutamiento.ts';

function parseJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? JSON.parse(match[0]) : null;
  }
}

function confidence(value: unknown) {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n * 100) / 100));
}

function personaNombre(perfil: any) {
  if (!perfil) return null;
  return `${perfil.nombres ?? ''} ${perfil.apellidos ?? ''}`.trim() || null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return corsResponse();
  if (req.method !== 'POST') return errorResponse('Método no permitido', 405);

  try {
    const { user } = await requireUser(req);
    const body = await req.json().catch(() => ({}));
    const expedienteId = body?.expediente_id as string | undefined;
    const documentoId = body?.documento_id as string | undefined;
    const autoDerivar = body?.auto_derivar === true;
    const textoBody = typeof body?.texto_extraido === 'string' ? body.texto_extraido.trim() : '';
    if (!expedienteId) return errorResponse('expediente_id es requerido', 400);

    const admin = getAdminClient();

    const { data: perfil } = await admin.from('perfiles').select('id, municipalidad_id, rol').eq('id', user.id).maybeSingle();
    if (!perfil) return errorResponse('Perfil no encontrado', 403);

    const { data: exp, error: expErr } = await admin
      .from('expedientes')
      .select('id, municipalidad_id, codigo_unico, asunto, tipo_tramite, tupa_id, resumen_ia, area_actual_id, area_sugerida_ia_id, estado, prioridad, fecha_registro, fecha_limite, fecha_validacion')
      .eq('id', expedienteId)
      .maybeSingle();
    if (expErr || !exp) return errorResponse('Expediente no encontrado', 404);
    if (exp.municipalidad_id !== perfil.municipalidad_id && perfil.rol !== 'superadmin') {
      return errorResponse('Sin acceso al expediente', 403);
    }

    // Documento: el indicado o el principal más reciente. Si no hay documento,
    // se analiza con el asunto y el tipo de trámite registrados.
    let doc: any = null;
    let docQuery = admin
      .from('expediente_documentos')
      .select('id, storage_path, texto_extraido, nombre_archivo')
      .eq('expediente_id', expedienteId);
    if (documentoId) docQuery = docQuery.eq('id', documentoId);
    const { data: docs } = await docQuery.order('es_principal', { ascending: false }).order('created_at', { ascending: false }).limit(1);
    doc = docs?.[0] ?? null;

    let texto = textoBody || doc?.texto_extraido || '';
    if (textoBody && doc && doc.texto_extraido !== textoBody) {
      await admin.from('expediente_documentos').update({ texto_extraido: textoBody, ocr_usado: true }).eq('id', doc.id);
    }
    if (!texto) {
      texto = `Documento: ${doc?.nombre_archivo ?? 'sin documento adjunto'}. Analiza con base en el asunto y el tipo de trámite registrados.`;
    }

    const { data: areas } = await admin
      .from('areas')
      .select('id, nombre, codigo, siglas, responsable_id')
      .eq('municipalidad_id', exp.municipalidad_id)
      .eq('activo', true);

    const { data: tupas } = await admin
      .from('tupa_procedimientos')
      .select('id, codigo, denominacion, area_responsable_id, plazo_atencion_dias, palabras_clave, descripcion')
      .eq('municipalidad_id', exp.municipalidad_id)
      .eq('activo', true);

    let requisitos: { descripcion: string; obligatorio: boolean }[] = [];
    if (exp.tupa_id) {
      const { data: reqs } = await admin.from('tupa_requisitos').select('descripcion, obligatorio').eq('tupa_id', exp.tupa_id).order('orden');
      requisitos = reqs ?? [];
    }

    const prompt = buildAnalisisPrompt({
      asunto: exp.asunto,
      tipoTramite: exp.tipo_tramite,
      textoDocumento: texto,
      areas: (areas ?? []).map((a: any) => ({ id: a.id, nombre: a.nombre, codigo: a.codigo })),
      tupa: (tupas ?? []).map((t: any) => ({
        id: t.id,
        codigo: t.codigo,
        denominacion: t.denominacion,
        area_responsable_id: t.area_responsable_id,
        palabras_clave: t.palabras_clave ?? [],
      })),
      requisitos,
    });

    await admin.from('expedientes').update({ ia_estado: 'procesando' }).eq('id', expedienteId);

    let ai: { text: string; provider: string; model: string; latencia_ms: number };
    let parsed: any = null;
    try {
      ai = await callAI(prompt);
      parsed = parseJson(ai.text);
    } catch (e) {
      console.error('Fallo la IA; se aplica enrutamiento local:', e);
      ai = { text: '', provider: 'otro', model: 'enrutamiento-local', latencia_ms: 0 };
    }

    const parsedTupa = parsed?.tupa ?? {};
    const tupaSugerida =
      (tupas ?? []).find((t: any) => t.id === parsedTupa?.id) ||
      (tupas ?? []).find((t: any) => parsedTupa?.codigo && t.codigo.toUpperCase() === String(parsedTupa.codigo).toUpperCase()) ||
      null;

    const tupaEfectiva = exp.tupa_id
      ? (tupas ?? []).find((t: any) => t.id === exp.tupa_id) ?? tupaSugerida
      : tupaSugerida;

    const local = inferirAreaPorPalabras({
      asunto: exp.asunto ?? '',
      tipoTramite: exp.tipo_tramite ?? '',
      texto,
      areas: (areas ?? []).map((a: any) => ({ id: a.id, nombre: a.nombre, codigo: a.codigo, siglas: a.siglas })),
      tupas: (tupas ?? []).map((t: any) => ({
        id: t.id,
        codigo: t.codigo,
        denominacion: t.denominacion,
        area_responsable_id: t.area_responsable_id,
        palabras_clave: t.palabras_clave ?? [],
      })),
    });

    const parsedAreaId = parsed?.area?.id || null;
    const areaSugeridaIa = parsedAreaId ? (areas ?? []).find((a: any) => a.id === parsedAreaId) ?? null : null;
    const areaLocal = local.areaId ? (areas ?? []).find((a: any) => a.id === local.areaId) ?? null : null;
    const areaSugerida = areaSugeridaIa ?? areaLocal;

    const prioridad = parsed?.prioridad?.valor === 'urgente' ? 'urgente' : 'normal';
    const confianzaPrioridad = confidence(parsed?.prioridad?.confianza);
    const confianzaArea = areaSugeridaIa
      ? confidence(parsed?.area?.confianza)
      : local.confianza;
    const resumen = String(parsed?.resumen || '').slice(0, 2000);
    const requisitosDetalle = Array.isArray(parsed?.requisitos?.detalle) ? parsed.requisitos.detalle : [];
    const faltantes = Array.isArray(parsed?.requisitos?.faltantes) ? parsed.requisitos.faltantes : [];
    const completos = typeof parsed?.requisitos?.completos === 'boolean' ? parsed.requisitos.completos : null;

    const areaSugeridaId = areaSugerida?.id ?? null;
    // El área elegida manualmente en el registro tiene prioridad; luego el
    // área responsable del TUPA y finalmente la sugerencia de la IA.
    const areaDestinoId = exp.area_actual_id || tupaEfectiva?.area_responsable_id || areaSugeridaId || null;
    const areaDestino = areaDestinoId ? (areas ?? []).find((a: any) => a.id === areaDestinoId) ?? null : null;

    // Responsable: primero el responsable formal del área; si no existe, el jefe
    // de área y finalmente un funcionario activo del área destino.
    let responsable: any = null;
    let areaInfo: any = areaDestino;
    if (areaDestinoId) {
      const { data: areaRow } = await admin
        .from('areas')
        .select('id, nombre, codigo, siglas, responsable_id')
        .eq('id', areaDestinoId)
        .maybeSingle();
      areaInfo = areaRow ?? areaDestino;

      if (areaRow?.responsable_id) {
        const { data: responsableRow } = await admin
          .from('perfiles')
          .select('id, nombres, apellidos, cargo, rol')
          .eq('id', areaRow.responsable_id)
          .maybeSingle();
        responsable = responsableRow ?? null;
      }

      if (!responsable) {
        const { data: perfilesArea } = await admin
          .from('perfiles')
          .select('id, nombres, apellidos, cargo, rol')
          .eq('area_id', areaDestinoId)
          .eq('activo', true);
        const ranked = (perfilesArea ?? []).sort((a: any, b: any) => {
          const rank = (rol: string) => (rol === 'jefe_area' ? 0 : rol === 'funcionario' ? 1 : 2);
          return rank(a.rol) - rank(b.rol);
        });
        responsable = ranked.find((p: any) => p.rol === 'jefe_area') ?? ranked.find((p: any) => p.rol === 'funcionario') ?? null;
      }
    }

    const { data: analisisRow, error: insErr } = await admin.from('ia_analisis').insert({
      municipalidad_id: exp.municipalidad_id,
      expediente_id: expedienteId,
      documento_id: doc?.id ?? null,
      tipo_analisis: 'validacion_completa',
      proveedor: ai.provider,
      modelo: ai.model,
      prompt_version: 'v2',
      estado: 'completado',
      latencia_ms: ai.latencia_ms,
      respuesta_raw: parsed,
      resumen,
      area_sugerida_id: areaSugeridaId,
      confianza_area: confianzaArea,
      prioridad_sugerida: prioridad,
      confianza_prioridad: confianzaPrioridad,
      requisitos_completos: completos,
      requisitos_faltantes: faltantes,
    }).select('id').single();
    if (insErr) throw insErr;

    const updates: Record<string, unknown> = {
      resumen_ia: resumen,
      area_sugerida_ia_id: areaSugeridaId,
      ia_confianza_area: confianzaArea,
      prioridad_sugerida_ia: prioridad,
      ia_estado: 'completado',
      ia_modelo: ai.model,
      ia_requisitos_completos: completos,
    };

    if (tupaEfectiva) {
      updates.tupa_id = tupaEfectiva.id;
      updates.tipo_tramite = tupaEfectiva.denominacion;
      if (!exp.fecha_limite && tupaEfectiva.plazo_atencion_dias != null) {
        const base = exp.fecha_registro ? new Date(exp.fecha_registro) : new Date();
        updates.fecha_limite = new Date(base.getTime() + Number(tupaEfectiva.plazo_atencion_dias) * 86_400_000).toISOString();
      }
    }

    let estadoFinal = exp.estado as string;
    let notificados = 0;

    if (autoDerivar) {
      updates.prioridad = prioridad;
      if (areaDestinoId) {
        updates.area_actual_id = areaDestinoId;
        if (responsable?.id) updates.responsable_actual_id = responsable.id;
        else if (areaInfo?.responsable_id) updates.responsable_actual_id = areaInfo.responsable_id;
        updates.estado = 'derivado';
        updates.fecha_validacion = exp.fecha_validacion ?? new Date().toISOString();
        estadoFinal = 'derivado';
      } else {
        updates.estado = 'validado_ia';
        estadoFinal = 'validado_ia';
      }
    }

    await admin.from('expedientes').update(updates).eq('id', expedienteId);

    if (autoDerivar && areaDestinoId) {
      // Avisar al jefe/responsable y a todo el equipo del área destino.
      const destinatarios = new Map<string, any>();
      if (responsable?.id) destinatarios.set(responsable.id, responsable);
      const { data: usuariosArea } = await admin
        .from('perfiles')
        .select('id, nombres, apellidos, cargo, rol')
        .eq('area_id', areaDestinoId)
        .eq('activo', true);
      for (const u of usuariosArea ?? []) destinatarios.set(u.id, u);

      const areaNombre = areaInfo?.nombre ?? 'área asignada';
      const responsableNombre = personaNombre(responsable);
      const filas = Array.from(destinatarios.keys()).map((destinatarioId) => ({
        municipalidad_id: exp.municipalidad_id,
        destinatario_id: destinatarioId,
        expediente_id: expedienteId,
        tipo: 'derivacion',
        titulo: `Expediente derivado: ${exp.codigo_unico}`,
        mensaje: `Se derivó automáticamente un expediente a ${areaNombre}${responsableNombre ? ` — responsable: ${responsableNombre}` : ''}.`,
      }));

      if (filas.length > 0) {
        const { error: notifErr } = await admin.from('notificaciones').insert(filas);
        if (!notifErr) notificados = filas.length;
      }

      // La derivación automática debe quedar auditada con el detalle de la
      // clasificación IA y el responsable asignado. El trigger del expediente
      // ya crea un movimiento al cambiar estado/área: lo enriquecemos en lugar
      // de duplicarlo; si no hubo cambio, registramos el movimiento explícito.
      const comentario = `Derivación automática por IA a ${areaNombre}${responsableNombre ? ` — ${responsableNombre}` : ''}`;
      const metadata = {
        origen: 'ia',
        tupa_id: tupaEfectiva?.id ?? null,
        tupa_codigo: tupaEfectiva?.codigo ?? null,
        area_sugerida_id: areaSugeridaId,
        confianza_area: confianzaArea,
        responsable_id: responsable?.id ?? null,
      };

      const { data: movReciente } = await admin
        .from('expediente_movimientos')
        .select('id, created_at')
        .eq('expediente_id', expedienteId)
        .eq('estado_nuevo', 'derivado')
        .in('accion', ['cambio_estado', 'derivacion'])
        .gte('created_at', new Date(Date.now() - 10_000).toISOString())
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (movReciente?.id) {
        await admin
          .from('expediente_movimientos')
          .update({ accion: 'derivacion_automatica', comentario, metadata, usuario_id: user.id })
          .eq('id', movReciente.id);
      } else {
        await admin.from('expediente_movimientos').insert({
          expediente_id: expedienteId,
          municipalidad_id: exp.municipalidad_id,
          estado_anterior: exp.estado,
          estado_nuevo: 'derivado',
          area_origen_id: exp.area_actual_id,
          area_destino_id: areaDestinoId,
          usuario_id: user.id,
          accion: 'derivacion_automatica',
          comentario,
          metadata,
        });
      }
    }

    // Persistir requisitos detectados.
    if (requisitosDetalle.length > 0) {
      await admin.from('expediente_requisitos').delete().eq('expediente_id', expedienteId).eq('verificado_por_ia', true);
      await admin.from('expediente_requisitos').insert(requisitosDetalle.map((r: any) => ({
        expediente_id: expedienteId,
        municipalidad_id: exp.municipalidad_id,
        descripcion: String(r.descripcion || '').slice(0, 500),
        obligatorio: true,
        cumple: typeof r.cumple === 'boolean' ? r.cumple : null,
        verificado_por_ia: true,
        confianza: r.confianza ?? null,
        evidencia: r.evidencia ?? null,
      })));
    }

    return json({
      analisis_id: analisisRow.id,
      resumen,
      tupa: tupaEfectiva
        ? { id: tupaEfectiva.id, codigo: tupaEfectiva.codigo, denominacion: tupaEfectiva.denominacion, confianza: confidence(parsedTupa?.confianza) }
        : null,
      area: { id: areaSugeridaId, nombre: areaSugerida?.nombre ?? null, confianza: confianzaArea, origen: areaSugeridaIa ? 'ia' : local.areaId ? 'reglas' : null, motivo: areaSugeridaIa ? (parsed?.area?.motivo ?? null) : local.motivo },
      prioridad: { valor: prioridad, confianza: confianzaPrioridad, motivo: parsed?.prioridad?.motivo ?? null },
      requisitos: { completos, faltantes, detalle: requisitosDetalle },
      derivacion: {
        automatica: autoDerivar && Boolean(areaDestinoId),
        estado: estadoFinal,
        area: areaInfo
          ? { id: areaInfo.id, nombre: areaInfo.nombre, codigo: areaInfo.codigo ?? null, siglas: areaInfo.siglas ?? null }
          : null,
        responsable: responsable
          ? { id: responsable.id, nombre: personaNombre(responsable), cargo: responsable.cargo ?? null, rol: responsable.rol }
          : null,
        notificados,
      },
      modelo: ai.model,
      latencia_ms: ai.latencia_ms,
    });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : 'Error interno';
    return errorResponse(msg, 500);
  }
});
