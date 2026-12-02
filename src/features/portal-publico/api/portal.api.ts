import { supabase } from '@/lib/supabase';

export type ConsultaPublicaResult = {
  encontrado: boolean;
  codigo?: string;
  estado?: string;
  prioridad?: string;
  tipo_tramite?: string;
  asunto?: string;
  area_actual?: string | null;
  fecha_registro?: string;
  fecha_limite?: string | null;
  resumen?: string | null;
  ciudadano?: string | null;
  linea_tiempo?: { estado: string; area: string | null; fecha: string; detalle: string | null }[];
  documentos?: { nombre: string; tipo: string; fecha: string }[];
};

export async function consultarExpedientePublico(codigo: string, documento: string) {
  const { data, error } = await supabase.rpc('fn_consultar_expediente_publico', {
    p_codigo: codigo.trim(),
    p_documento: documento.trim(),
  });
  if (error) throw error;
  return data as ConsultaPublicaResult;
}
