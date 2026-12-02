import { invokeFunction } from '@/lib/edge-functions';

export type TranscripcionRemitente = {
  tipo_persona: 'natural' | 'juridica';
  numero_documento: string;
  nombres: string;
  apellidos: string;
  razon_social: string;
  email: string;
  telefono: string;
  direccion: string;
};

export type TranscripcionResponse = {
  ok: boolean;
  documento_id: string | null;
  texto: string;
  texto_extraido: string;
  /** Formato plano actual de la Edge Function. */
  tipo_persona?: 'natural' | 'juridica';
  dni_ruc?: string;
  nombres?: string;
  apellidos_o_razon_social?: string;
  correo?: string;
  telefono?: string;
  direccion?: string;
  asunto: string;
  tramite_sugerido?: string;
  /** Formato anidado conservado por compatibilidad. */
  remitente: TranscripcionRemitente;
  tipo_tramite: string;
  resumen: string;
  tupa: {
    id: string | null;
    codigo: string | null;
    denominacion: string | null;
    confianza: number | null;
  };
  ocr_usado: boolean;
  proveedor?: string;
  modelo: string;
  latencia_ms: number;
};

export type TranscripcionPayload = {
  documento_id?: string;
  storage_path?: string;
  archivo_base64?: string;
  mime_type?: string;
  nombre_archivo?: string;
  /** Texto extraído del PDF en el navegador (pdfjs-dist). */
  texto_pdf?: string;
  /** Páginas del PDF renderizadas como data URL JPEG (para Groq). */
  paginas_base64?: string[];
};

export function transcribirDocumento(payload: TranscripcionPayload) {
  return invokeFunction<TranscripcionResponse>('transcribir-documento', payload);
}

export function guessMimeType(file: File) {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
