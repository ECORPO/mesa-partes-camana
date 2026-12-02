import { z } from 'zod';

export const expedienteSchema = z.object({
  tipo_persona: z.enum(['natural', 'juridica']),
  numero_documento: z.string().min(8, 'DNI/RUC inválido').max(11),
  nombres: z.string().optional(),
  apellidos: z.string().optional(),
  razon_social: z.string().optional(),
  email: z.string().email('Correo inválido').optional().or(z.literal('')),
  telefono: z.string().optional(),
  direccion: z.string().optional(),

  tupa_id: z.string().optional(),
  tipo_tramite: z.string().min(3, 'Indica el tipo de trámite'),
  asunto: z.string().min(5, 'Describe el asunto'),
  descripcion: z.string().optional(),
  folios: z.coerce.number().int().positive().default(1),
  canal: z.enum(['virtual', 'presencial']).default('presencial'),
  prioridad: z.enum(['normal', 'urgente']).default('normal'),
  area_actual_id: z.string().optional(),
});

export type ExpedienteInput = z.infer<typeof expedienteSchema>;
