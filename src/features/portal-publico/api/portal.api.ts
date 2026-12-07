import { supabase } from '@/lib/supabase';

export type MovimientoPublico = {
  estado: string;
  accion?: string | null;
  area: string | null;
  area_siglas?: string | null;
  fecha: string;
  detalle: string | null;
};

export type ConsultaPublicaResult = {
  encontrado: boolean;
  codigo?: string;
  estado?: string;
  prioridad?: string;
  tipo_tramite?: string;
  asunto?: string;
  area_actual?: string | null;
  area_actual_siglas?: string | null;
  area_actual_id?: string | null;
  responsable_actual?: string | null;
  responsable_actual_id?: string | null;
  recepcionado?: boolean;
  ultimo_movimiento?: MovimientoPublico | null;
  fecha_registro?: string;
  fecha_limite?: string | null;
  resumen?: string | null;
  respuesta?: string | null;
  numero_resolucion?: string | null;
  ciudadano?: string | null;
  linea_tiempo?: MovimientoPublico[];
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
