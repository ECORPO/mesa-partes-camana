import { invokeFunction } from '@/lib/edge-functions';

export type DerivacionIA = {
  automatica: boolean;
  estado: string;
  area: { id: string; nombre: string; codigo: string | null; siglas: string | null } | null;
  responsable: { id: string; nombre: string | null; cargo: string | null; rol: string } | null;
  notificados: number;
};

export type AnalisisIAResponse = {
  analisis_id: string;
  resumen: string;
  tupa: { id: string; codigo: string; denominacion: string; confianza: number | null } | null;
  area: { id: string | null; nombre: string | null; confianza: number | null };
  prioridad: { valor: 'normal' | 'urgente'; confianza: number | null; motivo: string | null };
  requisitos: {
    completos: boolean | null;
    faltantes: string[];
    detalle: { descripcion: string; cumple: boolean | null; evidencia: string | null; confianza: number | null }[];
  };
  derivacion: DerivacionIA;
  modelo: string;
  latencia_ms: number | null;
};

export type AnalisisIAOptions = {
  autoDerivar?: boolean;
  textoExtraido?: string;
};

export function analizarExpediente(expedienteId: string, documentoId?: string, options?: AnalisisIAOptions) {
  return invokeFunction<AnalisisIAResponse>('analizar-expediente', {
    expediente_id: expedienteId,
    documento_id: documentoId,
    auto_derivar: options?.autoDerivar ?? false,
    texto_extraido: options?.textoExtraido,
  });
}
