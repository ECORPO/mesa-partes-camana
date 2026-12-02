import { z } from 'zod';
export const consultaSchema = z.object({
  codigo: z.string().min(5, 'Ingresa el código del expediente'),
  documento: z.string().min(8, 'Ingresa tu DNI/RUC').max(11, 'Máximo 11 dígitos'),
});
export type ConsultaInput = z.infer<typeof consultaSchema>;
