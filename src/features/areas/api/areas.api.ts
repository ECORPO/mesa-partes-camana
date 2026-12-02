import { supabase } from '@/lib/supabase';
import type { Area } from '@/types';

export async function fetchAreas() {
  const { data, error } = await supabase.from('areas').select('*').eq('activo', true).order('orden');
  if (error) throw error;
  return data as Area[];
}
