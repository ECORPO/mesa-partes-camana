import { supabase } from '@/lib/supabase';
import type { ExpedienteConRelaciones, ExpedienteMovimiento, ExpedienteDocumento, ExpedienteRequisito } from '@/types';

export async function fetchExpedientes(params?: { estado?: string; q?: string; areaId?: string }) {
  let q = supabase
    .from('expedientes')
    .select('*, administrado:administrados(*), area_actual:areas!expedientes_area_actual_id_fkey(id,nombre,codigo,siglas), area_sugerida_ia:areas!expedientes_area_sugerida_ia_id_fkey(id,nombre,codigo,siglas), responsable_actual:perfiles!expedientes_responsable_actual_id_fkey(id,nombres,apellidos,cargo), tupa:tupa_procedimientos(id,codigo,denominacion)')
    .order('fecha_registro', { ascending: false })
    .limit(100);
  if (params?.estado) q = q.eq('estado', params.estado as any);
  if (params?.areaId) q = q.eq('area_actual_id', params.areaId);
  if (params?.q) q = q.or(`codigo_unico.ilike.%${params.q}%,asunto.ilike.%${params.q}%`);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as ExpedienteConRelaciones[];
}

export async function fetchExpediente(id: string) {
  const { data, error } = await supabase
    .from('expedientes')
    .select('*, administrado:administrados(*), area_actual:areas!expedientes_area_actual_id_fkey(id,nombre,codigo,siglas), area_sugerida_ia:areas!expedientes_area_sugerida_ia_id_fkey(id,nombre,codigo,siglas), responsable_actual:perfiles!expedientes_responsable_actual_id_fkey(id,nombres,apellidos,cargo), tupa:tupa_procedimientos(id,codigo,denominacion)')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as unknown as ExpedienteConRelaciones;
}

export async function fetchMovimientos(expedienteId: string) {
  const { data, error } = await supabase
    .from('expediente_movimientos')
    .select('*, area_destino:areas!expediente_movimientos_area_destino_id_fkey(nombre)')
    .eq('expediente_id', expedienteId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as (ExpedienteMovimiento & { area_destino?: { nombre: string } | null })[];
}

export async function fetchDocumentos(expedienteId: string) {
  const { data, error } = await supabase.from('expediente_documentos').select('*').eq('expediente_id', expedienteId).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ExpedienteDocumento[];
}

export async function fetchRequisitos(expedienteId: string) {
  const { data, error } = await supabase.from('expediente_requisitos').select('*').eq('expediente_id', expedienteId).order('created_at');
  if (error) throw error;
  return (data ?? []) as ExpedienteRequisito[];
}

export async function createExpediente(payload: Record<string, unknown>) {
  const { data, error } = await supabase.from('expedientes').insert(payload as any).select().single();
  if (error) throw error;
  return data;
}

export async function updateExpediente(id: string, payload: Record<string, unknown>) {
  const { data, error } = await supabase.from('expedientes').update(payload as any).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteExpedientes(ids: string[]) {
  if (ids.length === 0) return;
  const { error } = await supabase.from('expedientes').delete().in('id', ids);
  if (error) throw error;
}

export async function uploadDocumento(file: File, storagePath: string) {
  const { error } = await supabase.storage.from('expedientes').upload(storagePath, file, { upsert: true, contentType: file.type || 'application/pdf' });
  if (error) throw error;
}

export async function uploadOcrTemporal(file: File, municipalidadId: string, userId: string) {
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${municipalidadId}/ocr/${userId}/${Date.now()}-${safe}`;
  const { error } = await supabase.storage.from('expedientes').upload(path, file, {
    upsert: false,
    contentType: file.type || 'application/pdf',
  });
  if (error) throw error;
  return path;
}

export async function moverDocumentoStorage(origen: string, destino: string) {
  const { error } = await supabase.storage.from('expedientes').move(origen, destino);
  if (error) throw error;
}

export async function createDocumento(payload: Record<string, unknown>) {
  const { data, error } = await supabase.from('expediente_documentos').insert(payload as any).select().single();
  if (error) throw error;
  return data as ExpedienteDocumento;
}

export async function getSignedUrl(storagePath: string) {
  const { data, error } = await supabase.storage.from('expedientes').createSignedUrl(storagePath, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export async function recepcionarExpediente(id: string) {
  const { data, error } = await supabase.rpc('fn_recepcionar_expediente', { p_expediente_id: id });
  if (error) throw error;
  return data;
}

export async function derivarExpediente(id: string, areaDestinoId: string, comentario?: string) {
  const { data, error } = await supabase.rpc('fn_derivar_expediente', {
    p_expediente_id: id,
    p_area_destino_id: areaDestinoId,
    p_comentario: comentario?.trim() ? comentario.trim() : null,
  });
  if (error) throw error;
  return data;
}

export async function atenderExpediente(id: string, respuesta: string, numeroResolucion?: string) {
  const { data, error } = await supabase.rpc('fn_atender_expediente', {
    p_expediente_id: id,
    p_respuesta: respuesta,
    p_numero_resolucion: numeroResolucion?.trim() ? numeroResolucion.trim() : null,
  });
  if (error) throw error;
  return data;
}
