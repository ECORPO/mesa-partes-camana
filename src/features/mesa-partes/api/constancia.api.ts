import { invokeFunctionText } from '@/lib/edge-functions';

export async function generarConstanciaHtml(expedienteId: string) {
  const html = await invokeFunctionText('generar-constancia', { expediente_id: expedienteId });
  if (!html.trim().toLowerCase().startsWith('<!doctype') && !html.includes('<html')) {
    throw new Error('La constancia generada no tiene un formato válido.');
  }
  return html;
}
