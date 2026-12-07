import { corsResponse } from '../_shared/cors.ts';
import { errorResponse, json } from '../_shared/http.ts';
import { getAdminClient } from '../_shared/supabase.ts';
import { requireUser } from '../_shared/auth.ts';

const PASSWORD = 'Camana2026!';
const DOMINIO = 'municamana.gob.pe';

type AreaRow = {
  id: string;
  codigo: string;
  nombre: string;
  siglas: string | null;
  responsable_id: string | null;
};

function emailArea(area: AreaRow) {
  const sigla = (area.siglas ?? area.codigo).trim().toLowerCase();
  return `${sigla}@${DOMINIO}`;
}

async function findUserByEmail(admin: ReturnType<typeof getAdminClient>, email: string) {
  const objetivo = email.toLowerCase();
  let page = 1;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const users = data?.users ?? [];
    const found = users.find((u) => (u.email ?? '').toLowerCase() === objetivo);
    if (found) return found;
    if (users.length < 200) return null;
    page += 1;
  }
}

async function asegurarUsuario(
  admin: ReturnType<typeof getAdminClient>,
  email: string,
  metadata: Record<string, unknown>,
) {
  let user = await findUserByEmail(admin, email);
  let creado = false;
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: metadata,
    });
    if (error) {
      if (/already|registered|exists/i.test(error.message)) {
        user = await findUserByEmail(admin, email);
      } else {
        throw error;
      }
    } else {
      user = data.user;
      creado = true;
    }
  }
  if (!user) throw new Error(`No se pudo crear ni encontrar el usuario ${email}`);
  return { user, creado };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return corsResponse();
  if (req.method !== 'POST') return errorResponse('Método no permitido', 405);

  try {
    const { user } = await requireUser(req);
    const admin = getAdminClient();

    const { data: perfilSolicitante } = await admin
      .from('perfiles')
      .select('rol, municipalidad_id')
      .eq('id', user.id)
      .maybeSingle();

    if (!perfilSolicitante || !['superadmin', 'admin_municipal'].includes(perfilSolicitante.rol)) {
      return errorResponse('Solo un administrador puede generar las cuentas por área', 403);
    }

    const body = await req.json().catch(() => ({}));
    const soloSiglas = Array.isArray(body?.siglas)
      ? (body.siglas as string[]).map((s) => String(s).toUpperCase())
      : null;

    const { data: muni, error: muniErr } = await admin
      .from('municipalidades')
      .select('id, ubigeo, nombre')
      .eq('ubigeo', '040101')
      .maybeSingle();
    if (muniErr) throw muniErr;
    if (!muni) return errorResponse('No se encontró la municipalidad de Camaná (040101)', 404);

    const { data: areasData, error: areasErr } = await admin
      .from('areas')
      .select('id, codigo, nombre, siglas, responsable_id')
      .eq('municipalidad_id', muni.id)
      .eq('activo', true)
      .order('orden');
    if (areasErr) throw areasErr;

    const areas = ((areasData ?? []) as AreaRow[]).filter(
      (a) => !soloSiglas || soloSiglas.includes((a.siglas ?? a.codigo).toUpperCase()),
    );

    let creados = 0;
    let actualizados = 0;
    const errores: { area: string; email: string; error: string }[] = [];
    const cuentas: { siglas: string; area: string; email: string; password: string }[] = [];

    for (const area of areas) {
      const email = emailArea(area);
      try {
        const { user: areaUser, creado } = await asegurarUsuario(admin, email, {
          nombres: area.nombre,
          cargo: `Responsable de ${area.nombre}`,
          area_id: area.id,
          siglas: area.siglas ?? area.codigo,
        });

        const { error: perfilErr } = await admin.from('perfiles').upsert(
          {
            id: areaUser.id,
            municipalidad_id: muni.id,
            area_id: area.id,
            rol: 'jefe_area',
            nombres: area.nombre,
            apellidos: null,
            cargo: `Responsable de ${area.nombre}`,
            activo: true,
          },
          { onConflict: 'id' },
        );
        if (perfilErr) throw perfilErr;

        if (!area.responsable_id) {
          await admin.from('areas').update({ responsable_id: areaUser.id }).eq('id', area.id);
        }

        if (creado) creados += 1;
        else actualizados += 1;
        cuentas.push({ siglas: area.siglas ?? area.codigo, area: area.nombre, email, password: PASSWORD });
      } catch (e) {
        errores.push({ area: area.nombre, email, error: e instanceof Error ? e.message : 'Error desconocido' });
      }
    }

    // Cuentas administradoras: se crean si no existen y se conservan sus datos.
    const administradores = [
      { email: 'edsonpc700@gmail.com', rol: 'superadmin', nombres: 'Administrador principal' },
      { email: 'admin@municamana.gob.pe', rol: 'admin_municipal', nombres: 'Administrador municipal' },
    ];

    const adminResultados: { email: string; rol: string; creado: boolean }[] = [];
    const { data: areaSG } = await admin
      .from('areas')
      .select('id')
      .eq('municipalidad_id', muni.id)
      .eq('codigo', 'SG')
      .maybeSingle();

    for (const item of administradores) {
      try {
        const { user: adminUser, creado } = await asegurarUsuario(admin, item.email, {
          nombres: item.nombres,
          cargo: 'Administrador del sistema',
        });
        const { data: perfilExistente } = await admin
          .from('perfiles')
          .select('id')
          .eq('id', adminUser.id)
          .maybeSingle();
        if (!perfilExistente) {
          await admin.from('perfiles').insert({
            id: adminUser.id,
            municipalidad_id: muni.id,
            area_id: areaSG?.id ?? null,
            rol: item.rol,
            nombres: item.nombres,
            apellidos: null,
            cargo: 'Administrador del sistema',
            activo: true,
          });
        }
        adminResultados.push({ email: item.email, rol: item.rol, creado });
      } catch (e) {
        errores.push({
          area: 'Administración',
          email: item.email,
          error: e instanceof Error ? e.message : 'Error desconocido',
        });
      }
    }

    return json({
      ok: errores.length === 0,
      municipalidad: muni.nombre,
      password_estandar: PASSWORD,
      total_areas: areas.length,
      creados,
      actualizados,
      administradores: adminResultados,
      cuentas,
      errores,
    });
  } catch (e) {
    console.error(e);
    return errorResponse(e instanceof Error ? e.message : 'Error interno', 500);
  }
});
