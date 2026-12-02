import { supabase } from '@/lib/supabase';

export async function fetchResumen() {
  const { data, error } = await supabase.from('vw_kpi_resumen_municipalidad').select('*').maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchVolumenDiario() {
  const { data, error } = await supabase.from('vw_kpi_volumen_diario').select('*').order('dia', { ascending: true }).limit(60);
  if (error) throw error;
  return data ?? [];
}

export async function fetchEmbudo() {
  const { data, error } = await supabase.from('vw_kpi_embudo_estado').select('*');
  if (error) throw error;
  return data ?? [];
}

export async function fetchAciertoIa() {
  const { data, error } = await supabase.from('vw_kpi_acierto_ia').select('*').order('periodo', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchCuellosBotella() {
  const { data, error } = await supabase.from('vw_kpi_cuellos_botella').select('*').order('horas_promedio_permanencia', { ascending: false });
  if (error) throw error;
  return data ?? [];
}
