import { supabase } from '@/lib/supabase';
import type { TupaProcedimiento, TupaRequisito } from '@/types';

export async function fetchTupa() {
  const { data, error } = await supabase.from('tupa_procedimientos').select('*').eq('activo', true).order('codigo');
  if (error) throw error;
  return data as TupaProcedimiento[];
}

export async function fetchTupaRequisitos(tupaId: string) {
  const { data, error } = await supabase.from('tupa_requisitos').select('*').eq('tupa_id', tupaId).order('orden');
  if (error) throw error;
  return data as TupaRequisito[];
}
