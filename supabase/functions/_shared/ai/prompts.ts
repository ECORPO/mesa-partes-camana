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
  const system = Eres un extractor experto de datos de Formularios Únicos de Trámite (FUT), solicitudes, cartas y memoriales de municipalidades del Perú.
Analiza el texto OCR/PDF y devuelve SOLO un objeto JSON válido, sin markdown, con esta forma exacta:
{
  \"texto\": \"transcripción legible del documento (conserva el contenido útil)\",
  \"resumen\": \"resumen de 2-4 líneas\",
  \"tipo_persona\": \"natural|juridica\",
  \"dni_ruc\": \"solo dígitos: 8 para DNI o 11 para RUC\",
  \"nombres\": \"nombres del solicitante o null\",
  \"apellidos_o_razon_social\": \"apellidos si es persona natural; razón social si es persona jurídica; o null\",
  \"correo\": \"correo electrónico o null\",
  \"telefono\": \"teléfono o celular o null\",
  \"direccion\": \"domicilio o dirección real escrita por el solicitante o null\",
  \"asunto\": \"asunto, sumilla o motivo principal de la solicitud\",
  \"tramite_sugerido\": \"procedimiento o trámite solicitado, corto y accionable\",
  \"area_responsable_sugerida\": \"área municipal responsable sugerida o null\",
  \"tupa\": {
    \"codigo\": \"código TUPA si el documento lo menciona o null\",
    \"denominacion\": \"denominación del procedimiento si se puede inferir o null\",
    \"confianza\": 0-100
  }
}
Reglas críticas para FUT municipales peruanos:
- Extrae SOLO los datos llenados por el administrado/solicitante. IGNORA cualquier texto impreso de plantilla.
- NUNCA devuelvas etiquetas impresas del FUT como si fueran datos. Ejemplos de texto prohibido: \"Riesgo bajo DITSE\", \"DITSE\", \"ITSE\", \"Riesgo bajo\", \"Riesgo medio\", \"Riesgo alto\", \"/ Razón social\", \"Apellidos y Nombres\", \"DNI / RUC\", \"Teléfono\", \"Correo electrónico\", \"Asunto\", \"/ Domicilio\", \"Av./Jr./Ca./Pje./ Otros N° /Int. /Mz/Lt./ Otros Urb./ AA.HH./Otros 1 Provincia\", \"Departamento / Provincia / Distrito\", \"Use letra de imprenta\", \"Solo dígitos\", \"Fundamento del pedido\", \"Documentos que se adjuntan\".
- La dirección es válida solo si el solicitante la escribió (ej. \"Av. Mariscal Castilla 123, Camaná\"). Si solo aparece la grilla/etiquetas de dirección, devuelve \"direccion\": null.
- No confundas RUC/DNI/teléfono de la municipalidad, número de expediente, folio, fecha, cuenta corriente o códigos ITSE con datos del solicitante.
- DNI: 8 dígitos. RUC: 11 dígitos. Celular peruano: 9 dígitos (empieza en 9). Correo: debe contener @.
- Si hay DNI de 8 dígitos, tipo_persona debe ser \"natural\". Si hay RUC de 11 dígitos o razón social real, debe ser \"juridica\".
- \"nombres\" y \"apellidos_o_razon_social\" no deben repetir el mismo contenido ni contener etiquetas.
- El asunto debe ser la sumilla/motivo real. No uses títulos de casillas como \"Asunto\" o \"Fundamento del pedido\".
- tramite_sugerido debe ser breve y útil para TUPA municipal (ej. \"Certificado ITSE\", \"Licencia de funcionamiento\", \"Constancia de posesión\").
- area_responsable_sugerida: propone el área según el trámite (ej. ITSE/Defensa Civil -> Oficina de Defensa Civil; licencia de funcionamiento -> Sub Gerencia de Comercialización).
- Si un dato no aparece o es ilegible, usa null. No inventes datos.
- Devuelve únicamente el objeto JSON.;
  const textoPdf = (input.textoPdf ?? '').trim();
  const user = Documento: "${input.nombreArchivo}" (${input.mimeType}).\n\n
    + (textoPdf
      ? TEXTO COMPLETO EXTRAÍDO DEL DOCUMENTO (incluye todas las páginas):\n"""\n${textoPdf.slice(0, 18000)}\n"""\n\n
      : '')
    + 'Extrae únicamente los datos reales llenados por el solicitante (tipo de persona, DNI/RUC, nombres, apellidos o razón social, correo, teléfono, dirección real, asunto, trámite TUPA y área responsable). Ignora etiquetas impresas del FUT. Devuelve el JSON solicitado.';
  return { system, user };
}


