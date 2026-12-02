import { corsResponse } from '../_shared/cors.ts';
import { errorResponse, json } from '../_shared/http.ts';
import { getAdminClient } from '../_shared/supabase.ts';
import { requireUser } from '../_shared/auth.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return corsResponse();
  try {
    await requireUser(req);
    const { expediente_id, area_destino_id, mensaje } = await req.json().catch(() => ({}));
    if (!expediente_id || !area_destino_id) return errorResponse('expediente_id y area_destino_id son requeridos', 400);
    const admin = getAdminClient();
    const { data: exp } = await admin.from('expedientes').select('id, codigo_unico, municipalidad_id').eq('id', expediente_id).maybeSingle();
    if (!exp) return errorResponse('Expediente no encontrado', 404);
    const { data: users } = await admin.from('perfiles').select('id').eq('area_id', area_destino_id).eq('activo', true);
    const rows = (users ?? []).map((u: any) => ({
      municipalidad_id: exp.municipalidad_id,
      destinatario_id: u.id,
      expediente_id,
      tipo: 'derivacion',
      titulo: `Expediente derivado: ${exp.codigo_unico}`,
      mensaje: mensaje || 'Se te ha derivado un expediente para atención.',
    }));
    if (rows.length) await admin.from('notificaciones').insert(rows);
    return json({ ok: true, notificados: rows.length });
  } catch (e) {
    return errorResponse(e instanceof Error ? e.message : 'Error interno', 500);
  }
});
