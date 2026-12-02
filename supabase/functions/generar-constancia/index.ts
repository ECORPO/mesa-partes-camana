import { corsResponse } from '../_shared/cors.ts';
import { errorResponse } from '../_shared/http.ts';
import { getAdminClient } from '../_shared/supabase.ts';
import { requireUser } from '../_shared/auth.ts';

const ESTADO_LABELS: Record<string, string> = {
  registrado: 'Registrado',
  validado_ia: 'Validado por IA',
  derivado: 'Derivado al área responsable',
  en_proceso: 'En proceso',
  observado: 'Observado',
  atendido: 'Atendido',
  archivado: 'Archivado',
};

function esc(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function fecha(value?: string | null, withTime = true) {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'long',
      ...(withTime ? { timeStyle: 'short' } : {}),
      timeZone: 'America/Lima',
    }).format(new Date(value));
  } catch {
    return String(value);
  }
}

function nombrePersona(p: any) {
  if (!p) return null;
  return `${p.nombres ?? ''} ${p.apellidos ?? ''}`.trim() || null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return corsResponse();
  if (req.method !== 'POST') return errorResponse('Método no permitido', 405);

  try {
    const { user } = await requireUser(req);
    const body = await req.json().catch(() => ({}));
    const expedienteId = body?.expediente_id as string | undefined;
    if (!expedienteId) return errorResponse('expediente_id es requerido', 400);

    const admin = getAdminClient();
    const { data: perfil } = await admin
      .from('perfiles')
      .select('id, municipalidad_id, rol')
      .eq('id', user.id)
      .maybeSingle();
    if (!perfil) return errorResponse('Perfil no encontrado', 403);

    const { data: exp } = await admin.from('expedientes').select('*').eq('id', expedienteId).maybeSingle();
    if (!exp) return errorResponse('Expediente no encontrado', 404);
    if (exp.municipalidad_id !== perfil.municipalidad_id && perfil.rol !== 'superadmin') {
      return errorResponse('Sin acceso al expediente', 403);
    }

    const [{ data: administrado }, { data: area }, { data: tupa }, { data: municipalidad }] = await Promise.all([
      admin.from('administrados').select('*').eq('id', exp.administrado_id).maybeSingle(),
      exp.area_actual_id ? admin.from('areas').select('*').eq('id', exp.area_actual_id).maybeSingle() : Promise.resolve({ data: null }),
      exp.tupa_id ? admin.from('tupa_procedimientos').select('*').eq('id', exp.tupa_id).maybeSingle() : Promise.resolve({ data: null }),
      admin.from('municipalidades').select('*').eq('id', exp.municipalidad_id).maybeSingle(),
    ]);

    let responsable: any = null;
    if (area?.responsable_id) {
      const { data } = await admin
        .from('perfiles')
        .select('id, nombres, apellidos, cargo, rol')
        .eq('id', area.responsable_id)
        .maybeSingle();
      responsable = data ?? null;
    }
    if (!responsable && area?.id) {
      const { data: equipo } = await admin
        .from('perfiles')
        .select('id, nombres, apellidos, cargo, rol')
        .eq('area_id', area.id)
        .eq('activo', true);
      const ranked = (equipo ?? []).sort((a: any, b: any) => {
        const rank = (rol: string) => (rol === 'jefe_area' ? 0 : rol === 'funcionario' ? 1 : 2);
        return rank(a.rol) - rank(b.rol);
      });
      responsable = ranked.find((p: any) => p.rol === 'jefe_area') ?? ranked.find((p: any) => p.rol === 'funcionario') ?? null;
    }

    const origin = (req.headers.get('origin') || Deno.env.get('APP_PUBLIC_URL') || 'http://localhost:5173').replace(/\/$/, '');
    const portalUrl = `${origin}/portal?codigo=${encodeURIComponent(exp.codigo_unico)}`;
    const qrUrl = `https://quickchart.io/qr?text=${encodeURIComponent(portalUrl)}&size=190&margin=1&ecLevel=M`;
    const nombreAdministrado =
      administrado?.razon_social ||
      nombrePersona(administrado) ||
      'No registrado';
    const documento = administrado?.numero_documento ?? '—';
    const areaNombre = area ? `${area.nombre}${area.siglas ? ` (${area.siglas})` : ''}` : 'Por asignar';
    const responsableNombre = nombrePersona(responsable) ?? 'Por asignar';
    const tipoTramite = tupa ? `${tupa.codigo} — ${tupa.denominacion}` : exp.tipo_tramite;
    const titulo = municipalidad?.nombre ?? 'Mesa de Partes';
    const direccion = municipalidad?.direccion ?? 'Plaza de Armas s/n, Camaná';
    const email = municipalidad?.email_contacto ?? 'mesadepartes@municamana.gob.pe';

    const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Constancia de recepción ${esc(exp.codigo_unico)}</title>
  <style>
    :root { --primary:#1d4ed8; --ink:#0f172a; --muted:#64748b; --line:#cbd5e1; --soft:#f1f5f9; }
    * { box-sizing: border-box; }
    body { margin:0; padding:24px; font-family: Arial, Helvetica, sans-serif; color:var(--ink); background:#e2e8f0; }
    .page { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 18mm 16mm; background:#fff; box-shadow:0 8px 24px rgba(15,23,42,.12); }
    .toolbar { width:210mm; margin:0 auto 12px; display:flex; justify-content:flex-end; gap:8px; }
    .toolbar button { border:0; border-radius:8px; padding:10px 16px; background:var(--primary); color:#fff; font-weight:700; cursor:pointer; }
    .head { display:flex; align-items:center; gap:16px; border-bottom:3px solid var(--primary); padding-bottom:14px; }
    .logo { width:64px; height:64px; border:2px solid var(--primary); border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:800; color:var(--primary); font-size:18px; }
    .head h1 { margin:0; font-size:19px; letter-spacing:.2px; }
    .head p { margin:4px 0 0; font-size:12px; color:var(--muted); }
    .title { margin:22px 0 6px; text-align:center; font-size:22px; letter-spacing:.8px; text-transform:uppercase; }
    .subtitle { text-align:center; color:var(--muted); font-size:13px; margin-bottom:18px; }
    .code-box { border:2px solid var(--primary); border-radius:10px; padding:14px 16px; display:flex; justify-content:space-between; align-items:center; gap:16px; background:#eff6ff; }
    .code-box .label { font-size:11px; text-transform:uppercase; letter-spacing:.8px; color:var(--primary); font-weight:700; }
    .code-box .code { font-size:24px; font-weight:800; font-family: Consolas, monospace; letter-spacing:1px; }
    .code-box .date { font-size:12px; color:var(--muted); text-align:right; }
    table { width:100%; border-collapse:collapse; margin-top:18px; font-size:13px; }
    th, td { border:1px solid var(--line); padding:9px 10px; vertical-align:top; text-align:left; }
    th { width:34%; background:var(--soft); color:#334155; font-weight:700; }
    .two { display:grid; grid-template-columns:1.4fr 1fr; gap:16px; margin-top:18px; }
    .panel { border:1px solid var(--line); border-radius:10px; padding:14px; }
    .panel h3 { margin:0 0 10px; font-size:13px; text-transform:uppercase; letter-spacing:.5px; color:var(--primary); }
    .panel p { margin:5px 0; font-size:12px; color:#334155; line-height:1.45; }
    .qr { text-align:center; }
    .qr img { width:150px; height:150px; display:block; margin:0 auto 6px; }
    .qr code { font-size:11px; word-break:break-all; color:#334155; }
    .note { margin-top:18px; padding:12px 14px; border-left:4px solid var(--primary); background:#eff6ff; font-size:12px; line-height:1.5; color:#1e3a8a; }
    .sign { margin-top:48px; display:flex; justify-content:space-between; gap:40px; font-size:12px; }
    .sign div { width:44%; text-align:center; }
    .sign .line { border-top:1px solid #334155; margin-bottom:6px; padding-top:6px; }
    .foot { margin-top:26px; border-top:1px solid var(--line); padding-top:10px; font-size:10px; color:var(--muted); display:flex; justify-content:space-between; gap:12px; }
    @page { size: A4; margin: 0; }
    @media print { body { padding:0; background:#fff; } .page { box-shadow:none; margin:0; width:auto; min-height:auto; padding:16mm; } .toolbar { display:none; } }
  </style>
</head>
<body>
  <div class="toolbar"><button onclick="window.print()">Imprimir / Guardar como PDF</button></div>
  <main class="page">
    <header class="head">
      <div class="logo">MP</div>
      <div>
        <h1>${esc(titulo)}</h1>
        <p>${esc(direccion)} · ${esc(email)}</p>
        <p>Sistema de Trámite Documentario con IA — Mesa de Partes</p>
      </div>
    </header>

    <h2 class="title">Constancia de recepción</h2>
    <p class="subtitle">Cargo de ingreso del expediente a mesa de partes</p>

    <section class="code-box">
      <div>
        <div class="label">Número de solicitud</div>
        <div class="code">${esc(exp.codigo_unico)}</div>
      </div>
      <div class="date">
        <div><strong>Fecha de registro</strong></div>
        <div>${esc(fecha(exp.fecha_registro))}</div>
      </div>
    </section>

    <table>
      <tr><th>Remitente</th><td>${esc(nombreAdministrado)}</td></tr>
      <tr><th>DNI / RUC</th><td>${esc(documento)}</td></tr>
      <tr><th>Correo / teléfono</th><td>${esc(administrado?.email || '—')} / ${esc(administrado?.telefono || '—')}</td></tr>
      <tr><th>Domicilio</th><td>${esc(administrado?.direccion || '—')}</td></tr>
      <tr><th>Trámite realizado</th><td>${esc(tipoTramite)}</td></tr>
      <tr><th>Asunto</th><td>${esc(exp.asunto)}</td></tr>
      <tr><th>Folios / prioridad / canal</th><td>${esc(exp.folios)} folio(s) · ${esc(exp.prioridad)} · ${esc(exp.canal)}</td></tr>
      <tr><th>Área que lo tramita</th><td>${esc(areaNombre)}</td></tr>
      <tr><th>Responsable asignado</th><td>${esc(responsableNombre)}${responsable?.cargo ? ` — ${esc(responsable.cargo)}` : ''}</td></tr>
      <tr><th>Estado actual</th><td>${esc(ESTADO_LABELS[exp.estado] ?? exp.estado)}</td></tr>
      <tr><th>Plazo de atención</th><td>${exp.fecha_limite ? esc(fecha(exp.fecha_limite, false)) : 'Según TUPA'}</td></tr>
    </table>

    <div class="two">
      <section class="panel">
        <h3>Seguimiento en línea</h3>
        <p><strong>Código de consulta:</strong> ${esc(exp.codigo_unico)}</p>
        <p>Ingresa a la ruta pública de consulta con este código y tu DNI/RUC para verificar el estado, el área responsable y la línea de tiempo del expediente.</p>
        <p><strong>Enlace:</strong><br><code>${esc(portalUrl)}</code></p>
      </section>
      <section class="panel qr">
        <h3>Escanéame</h3>
        <img src="${esc(qrUrl)}" alt="Código QR de consulta en línea">
        <code>${esc(exp.codigo_unico)}</code>
      </section>
    </div>

    <div class="note">
      <strong>Importante:</strong> conserve este documento. El número de solicitud y el código de consulta son necesarios para cualquier seguimiento. La constancia acredita la recepción del expediente, mas no la conformidad del trámite.
    </div>

    <div class="sign">
      <div>
        <div class="line">Firma del servidor de mesa de partes</div>
        <div>Mesa de Partes</div>
      </div>
      <div>
        <div class="line">Recibido por</div>
        <div>${esc(nombreAdministrado)}</div>
      </div>
    </div>

    <footer class="foot">
      <span>Documento generado automáticamente por Mesa de Partes IA.</span>
      <span>${esc(exp.codigo_unico)} · ${esc(fecha(new Date().toISOString()))}</span>
    </footer>
  </main>
</body>
</html>`;

    const download = body?.download === true;
    return new Response(html, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store',
        'Content-Type': 'text/html; charset=utf-8',
        ...(download ? { 'Content-Disposition': `attachment; filename="constancia-${exp.codigo_unico}.html"` } : {}),
      },
    });
  } catch (e) {
    console.error(e);
    return errorResponse(e instanceof Error ? e.message : 'Error interno', 500);
  }
});
