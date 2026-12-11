export type DatosFut = {
  tipo_persona: 'natural' | 'juridica';
  dni_ruc: string;
  nombres: string;
  apellidos_o_razon_social: string;
  correo: string;
  telefono: string;
  direccion: string;
  asunto: string;
  tramite_sugerido: string;
};

export type TranscripcionNormalizada = DatosFut & {
  texto: string;
  resumen: string;
  remitente: {
    tipo_persona: 'natural' | 'juridica';
    numero_documento: string;
    nombres: string;
    apellidos: string;
    razon_social: string;
    email: string;
    telefono: string;
    direccion: string;
  };
};

const VACIO: DatosFut = {
  tipo_persona: 'natural',
  dni_ruc: '',
  nombres: '',
  apellidos_o_razon_social: '',
  correo: '',
  telefono: '',
  direccion: '',
  asunto: '',
  tramite_sugerido: '',
};

function txt(valor: unknown) {
  if (typeof valor === 'string') return valor.trim();
  if (typeof valor === 'number') return String(valor);
  return '';
}

function primero(...valores: unknown[]) {
  for (const valor of valores) {
    const texto = txt(valor);
    if (texto && !/^(null|undefined|n\/?a|no\s+indica|no\s+aparece)$/i.test(texto)) return texto;
  }
  return '';
}

const limpiar = (valor: string) =>
  valor
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[:\-–—.\s]+/, '')
    .replace(/[.;,]+$/, '')
    .trim();

const soloDigitos = (valor: string) => valor.replace(/\D/g, '');

/**
 * Etiquetas y encabezados impresos del FUT. Nunca son datos del solicitante:
 * si un campo solo contiene estas etiquetas, está en blanco.
 */
const ETIQUETAS_FORMULARIO = [
  'razon social',
  'apellidos y nombres',
  'nombres y apellidos',
  'nombre completo',
  'apellidos',
  'nombres',
  'dni / ruc',
  'dni/ruc',
  'dni',
  'ruc',
  'riesgo bajo',
  'riesgo medio',
  'riesgo alto',
  'ditse',
  'itse',
  'inspeccion tecnica de seguridad en edificaciones',
  'fundamento del pedido',
  'documentos que se adjuntan',
  'fundamento',
  'pedido',
  'documentos adjuntos',
  'documento nacional de identidad',
  'documento de identidad',
  'carnet de extranjeria',
  'telefono fijo',
  'telefono',
  'celular',
  'movil',
  'whatsapp',
  'anexo',
  'correo electronico',
  'correo',
  'e-mail',
  'email',
  'domicilio real',
  'domicilio',
  'direccion',
  'residencia',
  'ubicacion',
  'av./jr./ca./pje.',
  'av./jr./ca./pje',
  'av',
  'avenida',
  'jr',
  'jiron',
  'ca',
  'calle',
  'pje',
  'pasaje',
  'otros',
  'otro',
  'urb',
  'urbanizacion',
  'aa.hh',
  'aa hh',
  'asentamiento humano',
  'mz',
  'manzana',
  'lt',
  'lote',
  'int',
  'interior',
  'n°',
  'nº',
  'nro',
  'numero',
  's/n',
  'provincia',
  'distrito',
  'departamento',
  'region',
  'solicitante',
  'remitente',
  'administrado',
  'asunto',
  'sumilla',
  'motivo',
  'petitorio',
  'tipo de tramite',
  'tramite',
  'procedimiento',
  'documento',
  'folio',
  'folios',
  'fecha',
  'hora',
  'use letra',
  'letra de imprenta',
  'letra legible',
  'letra clara',
  'letra',
  'imprenta',
  'legible',
  'clara',
  'claro',
  'lapicero',
  'tinta',
  'mayusculas',
  'minusculas',
  'solo',
  'digitos',
  'con',
  'de',
  'llenar',
  'llene',
  'marcar',
  'marque',
  'completar',
  'opcional',
  'obligatorio',
];

const escaparRegex = (valor: string) => valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sinAcentos = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const RE_ETIQUETA_FORMULARIO = new RegExp(
  `(?:^|[^a-z0-9])(?:${ETIQUETAS_FORMULARIO.map(escaparRegex).join('|')})(?=$|[^a-z0-9])`,
  'gi',
);

/**
 * Detecta valores que en realidad son etiquetas impresas del formato
 * (p. ej. "/ Razón social" o "Av./Jr./Ca./Pje./ Otros N° /Int. /Mz/Lt.").
 * Para eso elimina las etiquetas conocidas y verifica si queda contenido real.
 */
export function esEtiquetaFormulario(valor: unknown): boolean {
  const texto = txt(valor);
  if (!texto) return true;

  const limpio = sinAcentos(limpiar(texto).toLowerCase());
  if (!limpio) return true;

  const sinEtiquetas = limpio.replace(RE_ETIQUETA_FORMULARIO, ' ');
  const letras = (sinEtiquetas.match(/[a-z]/g) ?? []).length;
  const digitos = (sinEtiquetas.match(/\d/g) ?? []).length;

  // Quedan al menos 3 letras: es un nombre, vía o texto real.
  if (letras >= 3) return false;
  // Quedan letras y números mezclados: valor real (p. ej. "Mz. B Lt. 4").
  if (letras >= 1 && digitos >= 1) return false;
  // Quedan 4+ dígitos: DNI, RUC, teléfono u otro número real.
  if (digitos >= 4) return false;
  return true;
}

/** Valor de texto que no sea una etiqueta del formulario ni solo números. */
function textoReal(valor: unknown) {
  const texto = primero(valor);
  if (!texto || esEtiquetaFormulario(texto)) return '';
  if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]{2}/.test(texto)) return '';
  return texto;
}

function lineasDe(texto: string) {
  return texto
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((linea) => linea.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function valorDeEtiqueta(texto: string, etiqueta: RegExp) {
  const lineas = lineasDe(texto);
  for (let i = 0; i < lineas.length; i += 1) {
    const match = lineas[i].match(etiqueta);
    if (!match) continue;
    const valor = limpiar(match[1] ?? '');
    if (valor) return valor;
    const siguiente = lineas[i + 1];
    if (siguiente && !/^(?:DNI|RUC|Nombre|Apellido|Solicitante|Domicilio|Direcci[oó]n|Tel[eé]fono|Correo|Asunto|Sumilla|Tr[aá]mite)\b/i.test(siguiente)) {
      return limpiar(siguiente);
    }
  }
  return '';
}

function separarNombreCompleto(valor: string, orden: 'apellidos' | 'nombres' | 'auto') {
  const palabras = limpiar(valor).replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return { nombres: '', apellidos: '' };
  if (palabras.length === 1) return { nombres: palabras[0], apellidos: '' };
  if (palabras.length === 2) return { nombres: palabras[0], apellidos: palabras[1] };

  if (orden === 'apellidos') {
    return { apellidos: palabras.slice(0, 2).join(' '), nombres: palabras.slice(2).join(' ') };
  }
  if (orden === 'nombres') {
    return {
      nombres: palabras.slice(0, Math.max(1, palabras.length - 2)).join(' '),
      apellidos: palabras.slice(-2).join(' '),
    };
  }
  return {
    nombres: palabras.slice(0, -2).join(' ') || palabras[0],
    apellidos: palabras.length > 2 ? palabras.slice(-2).join(' ') : '',
  };
}

function extraerNombre(texto: string) {
  const etiqueta = /^(?:[-•*]\s*)?(?:Apellidos?\s+y\s+Nombres?|Nombres?\s+y\s+Apellidos?|Nombre\s+completo|Nombre\s+del\s+solicitante|Solicitante|Remitente|Raz[oó]n\s+Social)\s*[:.\-]?\s*(.*)$/i;
  const soloEtiqueta = /^(?:datos(?:\s+(?:del|de\s+la))?\s+)?(?:solicitante|remitente|persona|administrado)\s*[:.\-]?\s*$/i;
  const lineas = lineasDe(texto);

  for (let i = 0; i < lineas.length; i += 1) {
    const match = lineas[i].match(etiqueta);
    const esSoloEtiqueta = soloEtiqueta.test(lineas[i]);
    if (!match && !esSoloEtiqueta) continue;

    let valor = limpiar(match?.[1] ?? '');
    if (!valor) {
      const siguiente = lineas[i + 1];
      if (siguiente && !/^(?:DNI|RUC|Domicilio|Direcci[oó]n|Tel[eé]fono|Correo|Asunto|Sumilla|Tr[aá]mite|SOLICITO)\b/i.test(siguiente)) {
        valor = limpiar(siguiente);
      }
    }
    if (!valor) continue;

    valor = limpiar(valor.replace(/\s*,?\s*(?:identificad[oa]|con\s+DNI|de\s+DNI|DNI\b).*$/i, ''));
    if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]{3}/.test(valor)) continue;
    if (esEtiquetaFormulario(valor)) continue;
    if (/\b(?:texto|relleno|datos|documento|p[aá]gina|formulario|municipalidad|mesa\s+de\s+partes|sin\s+datos)\b/i.test(valor)) continue;

    if (/raz[oó]n\s+social/i.test(match?.[0] ?? '')) {
      return { nombre: valor, esJuridica: true, orden: 'auto' as const };
    }
    const orden = /apellidos/i.test(match?.[0] ?? '')
      ? ('apellidos' as const)
      : /nombres/i.test(match?.[0] ?? '')
        ? ('nombres' as const)
        : ('auto' as const);
    return { nombre: valor, esJuridica: false, orden };
  }

  const yo = texto.match(/\bYo,?\s+([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ. ]{3,90}?)\s*,?\s+(?:identificad[oa]|con\s+DNI|de\s+DNI)/i);
  if (yo?.[1]) return { nombre: limpiar(yo[1]), esJuridica: false, orden: 'auto' as const };

  return { nombre: '', esJuridica: false, orden: 'auto' as const };
}

const RE_ENTIDAD =
  /\b(?:municipalidad|entidad|expediente|resoluci[oó]n|oficio|informe|recibo|cuenta|colegio|ruc\s+de\s+la\s+entidad|ruc\s+de\s+la\s+municipalidad)\b/i;

function extraerDocumento(texto: string): { ruc: string; dni: string } {
  const lineas = lineasDe(texto);
  let ruc = '';
  let dni = '';

  const esRucEntidad = (indice: number) =>
    RE_ENTIDAD.test(lineas[indice] ?? '') ||
    /\b(?:municipalidad|entidad|gobierno\s+(?:regional|local)|pliego)\b/i.test(lineas[indice - 1] ?? '');

  for (let i = 0; i < lineas.length; i += 1) {
    const linea = lineas[i];
    if (!ruc && /\bR\.?U\.?C\.?\b/i.test(linea) && !esRucEntidad(i)) {
      const match = linea.match(/(?<!\d)(\d{11})(?!\d)/);
      if (match) ruc = match[1];
    }
    if (!dni && /\bD\.?N\.?I\.?\b/i.test(linea) && !RE_ENTIDAD.test(linea)) {
      const match = linea.match(/(?<!\d)(\d{8})(?!\d)/);
      if (match) dni = match[1];
    }
  }

  if (!ruc || !dni) {
    for (let i = 0; i < lineas.length; i += 1) {
      const linea = lineas[i];
      const siguiente = lineas[i + 1] ?? '';
      if (!ruc && /\bR\.?U\.?C\.?\b/i.test(linea) && !esRucEntidad(i)) {
        const match = linea.match(/(?<!\d)(\d{11})(?!\d)/) ?? siguiente.match(/(?<!\d)(\d{11})(?!\d)/);
        if (match) ruc = match[1];
      }
      if (!dni && /\bD\.?N\.?I\.?\b/i.test(linea) && !RE_ENTIDAD.test(linea)) {
        const match = linea.match(/(?<!\d)(\d{8})(?!\d)/) ?? siguiente.match(/(?<!\d)(\d{8})(?!\d)/);
        if (match) dni = match[1];
      }
    }
  }

  if (!ruc) {
    for (let i = 0; i < lineas.length; i += 1) {
      const linea = lineas[i];
      if (RE_ENTIDAD.test(linea)) continue;
      if (/\b(?:municipalidad|entidad|gobierno\s+(?:regional|local))\b/i.test(lineas[i - 1] ?? '')) continue;
      const match = linea.match(/(?<!\d)((?:10|15|17|20)\d{9})(?!\d)/);
      if (match) {
        ruc = match[1];
        break;
      }
    }
  }

  if (!dni) {
    for (const linea of lineas) {
      if (RE_ENTIDAD.test(linea)) continue;
      if (/\b(?:fecha|expediente|folio|fojas|año|periodo|d[ií]a|mes|hora)\b/i.test(linea)) continue;
      const match = linea.match(/(?<!\d)(\d{8})(?!\d)/);
      if (match) {
        dni = match[1];
        break;
      }
    }
  }

  return { ruc, dni };
}

function extraerTelefono(texto: string): string {
  const lineas = lineasDe(texto);

  for (let i = 0; i < lineas.length; i += 1) {
    const etiqueta = lineas[i].match(
      /(?:Tel[eé]fono|Celular|Telf\.?|Tel\.?|WhatsApp|M[oó]vil|Contacto)\s*(?:N[°º]?|Nro\.?|:|-)?\s*(.*)$/i,
    );
    if (!etiqueta) continue;

    const candidatos = [etiqueta[1] ?? '', lineas[i + 1] ?? ''];
    for (const candidato of candidatos) {
      const match = candidato.match(/(\+?\d[\d\s().-]{5,18})/);
      if (!match) continue;
      const digitos = soloDigitos(match[1]);
      if (digitos.length >= 6 && digitos.length <= 15) return digitos;
    }
  }

  const celular = texto.match(/(?<!\d)(?:51[\s-]?)?(9\d{8})(?!\d)/);
  if (celular) return celular[1];

  const fijo = texto.match(/\(?(0\d{2})\)?[\s.-]?(\d{6,7})(?!\d)/);
  if (fijo) return `${fijo[1]}${fijo[2]}`;

  return '';
}

const RE_VIA =
  /^(?:Av\.?|Avenida|Calle|Callej[oó]n|Jr\.?|Jir[oó]n|Psje\.?|Pasaje|Prolongaci[oó]n|Carretera|Urb\.?|Urbanizaci[oó]n|Asociaci[oó]n|AA\.?HH\.?|Mz\.?|Manzana|Lote|Sector|Caser[ií]o|Centro\s+Poblado|Comunidad|Residencial|Predio|Parcela|Fundo)\b/i;

function extraerDireccion(texto: string): string {
  const conEtiqueta = valorDeEtiqueta(
    texto,
    /^(?:Domicilio(?:\s+Real)?|Direcci[oó]n|Direccion|Residencia|Ubicaci[oó]n|Predio)\s*(?:N[°º]?|:|-)?\s*(.*)$/i,
  );
  if (conEtiqueta && !esEtiquetaFormulario(conEtiqueta)) return conEtiqueta;

  const enLinea = texto.match(
    /\b(?:con\s+)?(?:domicilio|direcci[oó]n|residencia)\s+(?:real\s+)?(?:en\s+)?([^\n]{8,220})/i,
  )?.[1];
  if (enLinea) {
    let valor = enLinea.split(
      /[,;]\s*(?=(?:tel[eé]fono|celular|correo|e-?mail|dni|ruc|asunto|sumilla|tr[aá]mite)\b)/i,
    )[0];
    valor = valor.replace(/^(?:en|ubicad[oa]\s+en)\s+/i, '');
    valor = valor.replace(/\s+(?:tel[eé]fono|celular|correo|e-?mail)\b.*$/i, '');
    valor = limpiar(valor);
    if (valor.length >= 8 && !esEtiquetaFormulario(valor)) return valor;
  }

  for (const linea of lineasDe(texto)) {
    if (!RE_VIA.test(linea)) continue;
    const valor = limpiar(linea);
    if (valor.length >= 8 && valor.length <= 220 && !esEtiquetaFormulario(valor)) return valor;
  }
  return '';
}

function extraerRespaldo(texto: string): DatosFut {
  const limpio = (texto || '').replace(/\u0000/g, '');
  if (!limpio.trim()) return { ...VACIO };

  const { ruc, dni } = extraerDocumento(limpio);
  const correo = limpio.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? '';
  const telefono = extraerTelefono(limpio);
  const direccion = extraerDireccion(limpio);

  const nombre = extraerNombre(limpio);
  const nombreTexto = textoReal(nombre.nombre);
  const nombreSeparado = separarNombreCompleto(nombreTexto, nombre.orden);

  const asunto =
    textoReal(valorDeEtiqueta(limpio, /^(?:Asunto|Sumilla|Motivo|Objeto|Petitorio)\s*[:.\-]?\s*(.*)$/i)) ||
    textoReal(limpiar(limpio.match(/\b(?:SOLICITO|REQUIERO|PIDO|SOLICITA)\b[^\n.]{5,240}/i)?.[0] ?? '').slice(0, 300));
  const tramite = textoReal(
    valorDeEtiqueta(
      limpio,
      /^(?:Tr[aá]mite|Tipo\s+de\s+Tr[aá]mite|Procedimiento)\s*[:.\-]\s*(.*)$/i,
    ),
  );

  const tipo: DatosFut['tipo_persona'] = ruc
    ? 'juridica'
    : dni
      ? 'natural'
      : nombre.esJuridica || /\b(?:S\.?A\.?C|S\.?R\.?L|E\.?I\.?R\.?L|S\.?A\.?)\b/i.test(limpio)
        ? 'juridica'
        : 'natural';

  return {
    tipo_persona: tipo,
    dni_ruc: ruc || dni,
    nombres: tipo === 'juridica' ? '' : textoReal(nombreSeparado.nombres),
    apellidos_o_razon_social: tipo === 'juridica' ? nombreTexto : textoReal(nombreSeparado.apellidos),
    correo,
    telefono,
    direccion: textoReal(direccion),
    asunto,
    tramite_sugerido: tramite || asunto,
  };
}

function documentoValido(valor: string) {
  return valor.length === 8 || valor.length === 11;
}

/**
 * Normaliza la respuesta de la IA. Acepta tanto el formato plano como el
 * anidado (`remitente.numero_documento`, `email`, etc.) y completa campos
 * vacíos con el extractor regex sobre el texto OCR.
 */
export function normalizarTranscripcion(parsed: any, textoOcr: string): TranscripcionNormalizada {
  const rem = parsed?.remitente ?? {};
  const respaldo = extraerRespaldo(textoOcr);

  const documentoIA = soloDigitos(
    primero(
      parsed?.dni_ruc,
      parsed?.numero_documento,
      parsed?.documento,
      rem?.dni_ruc,
      rem?.numero_documento,
      rem?.documento,
      rem?.dni,
      rem?.ruc,
    ),
  ).slice(0, 11);
  const dni = documentoValido(documentoIA) ? documentoIA : respaldo.dni_ruc;

  const tipoRaw = primero(parsed?.tipo_persona, rem?.tipo_persona, respaldo.tipo_persona).toLowerCase();
  const tipo: DatosFut['tipo_persona'] = dni.length === 11
    ? 'juridica'
    : dni.length === 8
      ? 'natural'
      : /jur[ií]dica|empresa|persona\s+jur/i.test(tipoRaw) || respaldo.tipo_persona === 'juridica'
        ? 'juridica'
        : 'natural';

  const nombres = textoReal(
    primero(parsed?.nombres, parsed?.nombres_solicitante, rem?.nombres, rem?.nombres_solicitante, respaldo.nombres),
  );

  const apellidosRazon = textoReal(
    primero(
      parsed?.apellidos_o_razon_social,
      parsed?.apellidos,
      parsed?.razon_social,
      rem?.apellidos_o_razon_social,
      rem?.apellidos,
      rem?.razon_social,
      respaldo.apellidos_o_razon_social,
    ),
  );
  const apellidos = textoReal(
    primero(parsed?.apellidos, rem?.apellidos, tipo === 'natural' ? apellidosRazon : '', respaldo.apellidos_o_razon_social),
  );
  const razonSocial = textoReal(
    primero(parsed?.razon_social, rem?.razon_social, tipo === 'juridica' ? apellidosRazon : '', respaldo.apellidos_o_razon_social),
  );
  const apellidosFinal = tipo === 'juridica' ? razonSocial : apellidos || apellidosRazon;
  const razonFinal = tipo === 'juridica' ? razonSocial || apellidosRazon : '';

  const correoIA = primero(parsed?.correo, parsed?.email, rem?.correo, rem?.email);
  const correo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoIA) ? correoIA : respaldo.correo;

  const telefonoIA = limpiar(primero(parsed?.telefono, parsed?.celular, rem?.telefono, rem?.celular)).replace(/[^\d+]/g, '');
  const telefono = telefonoIA.length >= 6 && telefonoIA.length <= 15 ? telefonoIA : respaldo.telefono;

  const direccion = textoReal(
    primero(parsed?.direccion, parsed?.domicilio, rem?.direccion, rem?.domicilio, respaldo.direccion),
  );
  const asunto = textoReal(
    primero(parsed?.asunto, parsed?.sumilla, parsed?.motivo, parsed?.objeto, rem?.asunto, respaldo.asunto),
  );
  const tramite = textoReal(
    primero(
      parsed?.tramite_sugerido,
      parsed?.tipo_tramite,
      parsed?.tramite,
      rem?.tramite_sugerido,
      rem?.tipo_tramite,
      respaldo.tramite_sugerido,
      asunto,
    ),
  );

  return {
    texto: primero(parsed?.texto, textoOcr),
    resumen: textoReal(primero(parsed?.resumen)) || asunto,
    tipo_persona: tipo,
    dni_ruc: dni,
    nombres: tipo === 'juridica' ? '' : nombres,
    apellidos_o_razon_social: apellidosFinal,
    correo,
    telefono,
    direccion,
    asunto,
    tramite_sugerido: tramite,
    remitente: {
      tipo_persona: tipo,
      numero_documento: dni,
      nombres: tipo === 'juridica' ? '' : nombres,
      apellidos: tipo === 'juridica' ? '' : apellidosFinal,
      razon_social: razonFinal,
      email: correo,
      telefono,
      direccion,
    },
  };
}

