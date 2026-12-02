import { supabase } from '@/lib/supabase';
import type { Administrado } from '@/types';

export async function findAdministradoByDocumento(municipalidadId: string, numero: string) {
  const { data, error } = await supabase
    .from('administrados')
    .select('*')
    .eq('municipalidad_id', municipalidadId)
    .eq('numero_documento', numero)
    .maybeSingle();
  if (error) throw error;
  return data as Administrado | null;
}

export async function upsertAdministrado(payload: Partial<Administrado> & { municipalidad_id: string; numero_documento: string }) {
  const existing = await findAdministradoByDocumento(payload.municipalidad_id, payload.numero_documento);
  if (existing) {
    const { data, error } = await supabase.from('administrados').update(payload).eq('id', existing.id).select().single();
    if (error) throw error;
    return data as Administrado;
  }
  const { data, error } = await supabase.from('administrados').insert(payload).select().single();
  if (error) throw error;
  return data as Administrado;
}
