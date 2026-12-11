function compactText(value: string, max = 4500) {
  return (value || '')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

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
  const system = `Eres asistente de mesa de partes municipal (Peru).
Devuelve SOLO JSON valido:
{"resumen":"2-4 lineas","tupa":{"id":"uuid|null","codigo":"string|null","denominacion":"string|null","confianza":0-100,"motivo":"string"},"area":{"id":"uuid|null","nombre":"string","confianza":0-100,"motivo":"string"},"prioridad":{"valor":"normal|urgente","confianza":0-100,"motivo":"string"},"requisitos":{"completos":true|false|null,"faltantes":["string"],"detalle":[{"descripcion":"string","cumple":true|false|null,"evidencia":"string","confianza":0-100}]}}
Reglas: usa SOLO TUPAs/areas provistas; devuelve id exacto si hay match. Si no hay certeza TUPA, id/codigo null y baja confianza. Area = la del TUPA elegido o la mas afin. Prefiere subgerencia/oficina especializada (licencia funcionamiento->Sub Gerencia de Comercializacion; ITSE/defensa civil->Oficina de Defensa Civil; predial/autovaluo->Sub Gerencia de Registro y Determinacion; registro civil->Oficina de Registro Civil; transporte->Sub Gerencia de Transporte y Seguridad Vial). No inventes. Prioridad "urgente" solo por plazo legal/riesgo/salud/seguridad/urgencia explicita.`;

  const user = JSON.stringify({
    asunto: input.asunto,
    tipo_tramite: input.tipoTramite,
    areas: input.areas.map((a) => ({ id: a.id, n: a.nombre })),
    tupas: input.tupa.slice(0, 40).map((t) => ({ id: t.id, c: t.codigo, d: t.denominacion, a: t.area_responsable_id })),
    req: input.requisitos.slice(0, 20).map((r) => ({ d: r.descripcion, o: r.obligatorio })),
    texto: compactText(input.textoDocumento, 4500),
  });
  return { system, user };
}

export function buildTranscripcionPrompt(input: { nombreArchivo: string; mimeType: string; textoPdf?: string }) {
  const system = `Extractor de datos de FUT/solicitudes municipales (Peru).
Devuelve SOLO JSON valido:
{"texto":"transcripcion util corta","resumen":"2-4 lineas","tipo_persona":"natural|juridica","dni_ruc":"8 u 11 digitos o null","nombres":"string|null","apellidos_o_razon_social":"string|null","correo":"string|null","telefono":"string|null","direccion":"string|null","asunto":"string","tramite_sugerido":"string","area_responsable_sugerida":"string|null","tupa":{"codigo":"string|null","denominacion":"string|null","confianza":0-100}}
Reglas:
- Extrae SOLO datos llenados por el solicitante. IGNORA texto impreso de plantilla.
- Prohibido devolver etiquetas: "Riesgo bajo DITSE", "DITSE/ITSE", "/ Razon social", "Apellidos y Nombres", "DNI / RUC", "Telefono", "Correo electronico", "Asunto", "/ Domicilio", grilla "Av./Jr./Ca./Pje... Provincia/Departamento/Distrito", "Fundamento del pedido", "Documentos que se adjuntan".
- Direccion valida solo si fue escrita por el solicitante; si solo hay grilla/etiquetas => null.
- No confundas datos de la municipalidad/expediente/folio/fecha/cuenta/ITSE con datos del solicitante.
- DNI=8 digitos (natural), RUC=11 (juridica), celular 9 digitos inicia en 9, correo con @.
- nombres y apellidos_o_razon_social no deben repetir ni contener etiquetas.
- asunto = sumilla/motivo real. tramite_sugerido breve (ej. Certificado ITSE, Licencia de funcionamiento).
- area_responsable_sugerida segun tramite (ITSE/Defensa Civil->Oficina de Defensa Civil; licencia funcionamiento->Sub Gerencia de Comercializacion).
- Si no aparece o es ilegible: null. No inventes.`;
  const textoPdf = compactText(input.textoPdf ?? '', 4500);
  const user = `Documento: "${input.nombreArchivo}" (${input.mimeType}).

` +
    (textoPdf
      ? `TEXTO EXTRAIDO DEL DOCUMENTO (compactado):
"""
${textoPdf}
"""

`
      : '') +
    'Extrae solo datos reales del solicitante (tipo persona, DNI/RUC, nombres, apellidos o razon social, correo, telefono, direccion real, asunto, tramite TUPA, area responsable). Ignora etiquetas FUT. Responde JSON.';
  return { system, user };
}
