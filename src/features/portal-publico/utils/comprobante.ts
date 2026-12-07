import type { ConsultaPublicaResult } from '../api/portal.api';
import { ESTADO_LABELS, PRIORIDAD_LABELS } from '@/lib/constants';
import { buildPortalUrl, buildQrImageUrl } from '@/lib/portal';
import { formatDate } from '@/lib/utils';

function esc(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

export function buildComprobantePublicoHtml(result: ConsultaPublicaResult) {
  const codigo = result.codigo ?? '';
  const portalUrl = buildPortalUrl(codigo);
  const qrUrl = buildQrImageUrl(portalUrl);
  const estado = ESTADO_LABELS[result.estado as keyof typeof ESTADO_LABELS] ?? result.estado ?? '—';
  const prioridad = PRIORIDAD_LABELS[result.prioridad ?? ''] ?? result.prioridad ?? '—';
  const timeline = (result.linea_tiempo ?? [])
    .map(
      (m) => `<tr>
        <td>${esc(ESTADO_LABELS[m.estado as keyof typeof ESTADO_LABELS] ?? m.estado)}</td>
        <td>${esc(m.area || '—')}${m.area_siglas ? ` (${esc(m.area_siglas)})` : ''}</td>
        <td>${esc(formatDate(m.fecha))}</td>
        <td>${esc(m.detalle || '')}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Comprobante de consulta ${esc(codigo)}</title>
  <style>
    * { box-sizing:border-box; }
    body { margin:0; padding:24px; font-family:Arial, Helvetica, sans-serif; color:#0f172a; background:#e2e8f0; }
    .page { width:210mm; min-height:297mm; margin:0 auto; padding:18mm 16mm; background:#fff; box-shadow:0 8px 24px rgba(15,23,42,.12); }
    .toolbar { width:210mm; margin:0 auto 12px; display:flex; justify-content:flex-end; }
    .toolbar button { border:0; border-radius:8px; padding:10px 16px; background:#1d4ed8; color:#fff; font-weight:700; cursor:pointer; }
    .head { border-bottom:3px solid #1d4ed8; padding-bottom:14px; }
    .head h1 { margin:0; font-size:19px; }
    .head p { margin:4px 0 0; font-size:12px; color:#64748b; }
    h2 { text-align:center; margin:22px 0 4px; font-size:21px; text-transform:uppercase; letter-spacing:.6px; }
    .sub { text-align:center; color:#64748b; font-size:12px; margin-bottom:18px; }
    .code { border:2px solid #1d4ed8; border-radius:10px; padding:14px 16px; background:#eff6ff; display:flex; justify-content:space-between; gap:16px; align-items:center; }
    .code small { display:block; color:#1d4ed8; font-size:10px; font-weight:700; letter-spacing:.8px; text-transform:uppercase; }
    .code strong { font-family:Consolas, monospace; font-size:24px; letter-spacing:1px; }
    table { width:100%; border-collapse:collapse; margin-top:16px; font-size:12px; }
    th, td { border:1px solid #cbd5e1; padding:8px 9px; text-align:left; vertical-align:top; }
    th { background:#f1f5f9; width:32%; }
    .two { display:grid; grid-template-columns:1.5fr 1fr; gap:16px; margin-top:16px; }
    .panel { border:1px solid #cbd5e1; border-radius:10px; padding:14px; }
    .panel h3 { margin:0 0 8px; font-size:12px; color:#1d4ed8; text-transform:uppercase; letter-spacing:.5px; }
    .panel p { font-size:12px; line-height:1.5; margin:5px 0; color:#334155; }
    .qr { text-align:center; }
    .qr img { width:140px; height:140px; display:block; margin:0 auto 6px; }
    .note { margin-top:16px; border-left:4px solid #1d4ed8; background:#eff6ff; padding:11px 13px; font-size:12px; color:#1e3a8a; line-height:1.5; }
    .foot { margin-top:24px; border-top:1px solid #cbd5e1; padding-top:9px; font-size:10px; color:#64748b; }
    @page { size:A4; margin:0; }
    @media print { body { padding:0; background:#fff; } .page { width:auto; min-height:auto; margin:0; padding:16mm; box-shadow:none; } .toolbar { display:none; } }
  </style>
</head>
<body>
  <div class="toolbar"><button onclick="window.print()">Imprimir / Guardar como PDF</button></div>
  <main class="page">
    <header class="head">
      <h1>Mesa de Partes IA — Camaná</h1>
      <p>Comprobante de consulta ciudadana del expediente</p>
    </header>
    <h2>Estado del expediente</h2>
    <p class="sub">Información obtenida de la consulta pública en línea</p>

    <section class="code">
      <div><small>Número de solicitud / código de consulta</small><strong>${esc(codigo)}</strong></div>
      <div style="text-align:right;font-size:12px;color:#475569">${esc(estado)}</div>
    </section>

    <table>
      <tr><th>Ciudadano</th><td>${esc(result.ciudadano || '—')}</td></tr>
      <tr><th>Trámite</th><td>${esc(result.tipo_tramite || '—')}</td></tr>
      <tr><th>Asunto</th><td>${esc(result.asunto || '—')}</td></tr>
      <tr><th>Área actual</th><td>${esc(result.area_actual || 'Por asignar')}</td></tr>
      <tr><th>Siglas del área</th><td>${esc(result.area_actual_siglas || '�?"')}</td></tr>
      <tr><th>Responsable actual</th><td>${esc(result.responsable_actual || 'Pendiente de recepci��n')}</td></tr>
      <tr><th>Recepcionado</th><td>${esc(result.recepcionado ? 'S��' : 'No')}</td></tr>
      <tr><th>Último movimiento</th><td>${esc(result.ultimo_movimiento ? `${ESTADO_LABELS[result.ultimo_movimiento.estado as keyof typeof ESTADO_LABELS] ?? result.ultimo_movimiento.estado} �?" ${result.ultimo_movimiento.area || '�?"'} �?" ${formatDate(result.ultimo_movimiento.fecha)}` : 'Sin movimientos')}</td></tr>
      ${result.numero_resolucion ? `<tr><th>Documento emitido</th><td>${esc(result.numero_resolucion)}</td></tr>` : ''}
      ${result.respuesta ? `<tr><th>Respuesta</th><td>${esc(result.respuesta)}</td></tr>` : ''}
      <tr><th>Prioridad</th><td>${esc(prioridad)}</td></tr>
      <tr><th>Fecha de registro</th><td>${esc(formatDate(result.fecha_registro))}</td></tr>
      <tr><th>Fecha límite</th><td>${esc(formatDate(result.fecha_limite))}</td></tr>
    </table>

    <div class="two">
      <section class="panel">
        <h3>Seguimiento en línea</h3>
        <p>Consulta nuevamente el estado en la ruta pública usando el código <strong>${esc(codigo)}</strong> y tu DNI/RUC.</p>
        <p><strong>Enlace:</strong><br>${esc(portalUrl)}</p>
      </section>
      <section class="panel qr">
        <h3>Acceso rápido</h3>
        <img src="${esc(qrUrl)}" alt="QR de consulta pública">
        <p>${esc(codigo)}</p>
      </section>
    </div>

    ${timeline ? `<table><thead><tr><th style="width:22%">Estado</th><th>Área</th><th style="width:24%">Fecha</th><th>Detalle</th></tr></thead><tbody>${timeline}</tbody></table>` : ''}

    <div class="note"><strong>Nota:</strong> este comprobante refleja el estado del expediente al momento de la consulta. Para efectos oficiales, solicita la constancia de recepción en mesa de partes.</div>
    <footer class="foot">Documento generado automáticamente desde la consulta pública de Mesa de Partes IA.</footer>
  </main>
</body>
</html>`;
}
