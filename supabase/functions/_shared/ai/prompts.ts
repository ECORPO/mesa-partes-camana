export function buildAnalisisPrompt(input: {
  asunto: string;
  tipoTramite: string;
  textoDocumento: string;
  areas: { id: string; nombre: string; codigo: string }[];
  tupa: {
    id: string;
    codigo: string;
    denominacion: string;
    area_responsable_id: string | null;
    palabras_clave: string[];
  }[];
  requisitos: { descripcion: string; obligatorio: boolean }[];
}) {
  const system = `Eres un asistente experto de mesa de partes municipal en Perú.
Devuelve SOLO JSON válido con esta forma exacta:
{
  "resumen": "string de 2-4 lineas",
  "tupa": {
    "id": "uuid del catálogo o null",
    "codigo": "TUPA-001 o null",
    "denominacion": "denominación del procedimiento o null",
    "confianza": 0-100,
    "motivo": "string"
  },
  "area": { "id": "uuid o null", "nombre": "string", "confianza": 0-100, "motivo": "string" },
  "prioridad": { "valor": "normal|urgente", "confianza": 0-100, "motivo": "string" },
  "requisitos": {
    "completos": true|false|null,
    "faltantes": ["string"],
    "detalle": [{"descripcion":"string","cumple":true|false|null,"evidencia":"string","confianza":0-100}]
  }
}
Reglas:
- Usa SOLO los procedimientos TUPA y áreas proporcionados; devuelve el id exacto cuando exista coincidencia.
- Si el documento no permite identificar un TUPA con certeza, deja id/codigo en null y baja la confianza.
- El área sugerida debe ser la del TUPA elegido cuando exista; si no, la más afín al asunto.
- Usa el organigrama oficial: gerencia general, gerencias de línea, subgerencias y oficinas. Prefiere la subgerencia u oficina especializada antes que la gerencia madre cuando el asunto lo permita.
- Ejemplos de enrutamiento: licencia de funcionamiento -> Sub Gerencia de Comercialización; ITSE/defensa civil -> Oficina de Defensa Civil; predial/autovalúo -> Sub Gerencia de Registro y Determinación; registro civil -> Oficina de Registro Civil; transporte -> Sub Gerencia de Transporte y Seguridad Vial.
- No inventes datos, documentos ni requisitos que no aparezcan en el texto.
- Para prioridad usa "urgente" solo si hay plazos legales, riesgo, salud, seguridad o urgencia explícita.`;

  const user = JSON.stringify({
    asunto: input.asunto,
    tipo_tramite: input.tipoTramite,
    areas_disponibles: input.areas,
    tupas_disponibles: input.tupa,
    requisitos_tupa: input.requisitos,
    texto_documento: input.textoDocumento.slice(0, 18000),
  });
  return { system, user };
}

export function buildTranscripcionPrompt(input: { nombreArchivo: string; mimeType: string; textoPdf?: string }) {
  const system = `Eres un extractor experto de datos de Formularios Únicos de Trámite (FUT), solicitudes, cartas y memoriales de municipalidades del Perú.
Analiza el texto OCR y devuelve SOLO un objeto JSON válido, sin markdown, con esta forma exacta:
{
  "texto": "transcripción legible del documento (conserva el contenido útil)",
  "resumen": "resumen de 2-4 líneas",
  "tipo_persona": "natural|juridica",
  "dni_ruc": "solo dígitos: 8 para DNI o 11 para RUC",
  "nombres": "nombres del solicitante o null",
  "apellidos_o_razon_social": "apellidos si es persona natural; razón social si es persona jurídica; o null",
  "correo": "correo electrónico o null",
  "telefono": "teléfono o celular o null",
  "direccion": "domicilio o dirección o null",
  "asunto": "asunto, sumilla o motivo principal de la solicitud",
  "tramite_sugerido": "procedimiento o trámite solicitado, corto y accionable",
  "tupa": {
    "codigo": "código TUPA si el documento lo menciona o null",
    "denominacion": "denominación del procedimiento si se puede inferir o null",
    "confianza": 0-100
  }
}
Reglas para FUT municipales peruanos:
- Busca los datos del solicitante en el encabezado y en las primeras líneas del documento.
- Etiquetas frecuentes: "Señor Alcalde", "Solicitante", "Remitente", "DNI", "RUC", "Nombre completo", "Apellidos y Nombres", "Nombres y Apellidos", "Razón Social", "Domicilio", "Dirección", "Correo electrónico", "Teléfono", "Celular", "Asunto", "Sumilla", "Trámite".
- IGNORA SIEMPRE las etiquetas, encabezados y textos impresos del formato FUT: solo extrae lo que el solicitante escribió realmente al lado o debajo de cada etiqueta.
  * Ejemplos de texto impreso que NUNCA es un dato: "/ Razón social", "Apellidos y Nombres", "DNI / RUC", "Teléfono", "Correo electrónico", "Asunto", "/ Domicilio", "Av./Jr./Ca./Pje./ Otros N° /Int. /Mz/Lt./ Otros Urb./ AA.HH./Otros 1 Provincia", "Departamento / Provincia / Distrito", "Use letra de imprenta", "Solo dígitos".
  * El campo de dirección del FUT suele ser una grilla impresa; si el solicitante no escribió la dirección encima de esa grilla, devuelve "direccion": null aunque el OCR muestre las etiquetas "Av.", "Jr.", "Mz.", "Lt.", "Urb.".
  * Nunca devuelvas en "razon_social" ni "apellidos_o_razon_social" fragmentos como "/ Razón social", "Razón Social" o "Apellidos y Nombres".
- Devuelve null en un campo cuando el espacio correspondiente está en blanco, tachado, o el texto es ilegible. Es preferible null a un valor dudoso.
- No confundas el RUC de la municipalidad, el número de expediente, el folio, la fecha ni el teléfono de la entidad con los datos del solicitante.
- Si hay DNI de 8 dígitos, tipo_persona debe ser "natural". Si hay RUC de 11 dígitos o razón social, debe ser "juridica".
- "nombres" y "apellidos_o_razon_social" no deben repetir el mismo contenido.
- El asunto debe ser la sumilla literal o una síntesis fiel; no inventes ni cambies el sentido.
- tramite_sugerido debe ser breve (ej. "Licencia de funcionamiento", "Constancia de posesión", "Acceso a la información pública").
- Si un dato no aparece, usa null. No inventes números, nombres, correos ni direcciones.
- Devuelve únicamente el objeto JSON.`;

  const textoPdf = (input.textoPdf ?? '').trim();
  const user = `Documento: "${input.nombreArchivo}" (${input.mimeType}).\n\n`
    + (textoPdf
      ? `TEXTO OCR DEL DOCUMENTO (hasta 6,500 caracteres; incluye datos clave de cualquier página):\n"""\n${textoPdf.slice(0, 6500)}\n"""\n\n`
      : '')
    + 'Extrae los datos del solicitante y el asunto. Si el texto está desordenado por el OCR, usa las etiquetas y el contexto del FUT para ubicar cada dato. Devuelve el JSON solicitado.';
  return { system, user };
}
