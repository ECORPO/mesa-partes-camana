type AreaLite = { id: string; nombre: string; codigo: string; siglas?: string | null };
type TupaLite = {
  id: string;
  codigo: string;
  denominacion: string;
  area_responsable_id: string | null;
  palabras_clave: string[];
};

const REGLAS_AREA: { codigo: string; palabras: string[] }[] = [
  { codigo: 'SG', palabras: ['mesa de partes', 'recepcion documentaria', 'registro de documento', 'expediente', 'cargo', 'constancia de recepcion'] },
  { codigo: 'GAJ', palabras: ['asesoria juridica', 'legal', 'demanda', 'denuncia', 'recurso', 'apelacion', 'contrato', 'convenio', 'opinion legal'] },
  { codigo: 'OPI', palabras: ['inversion publica', 'proyecto de inversion', 'expediente tecnico', 'preinversion', 'invierte.pe'] },
  { codigo: 'GPPR', palabras: ['planificacion', 'presupuesto', 'plan operativo', 'poi', 'racionalizacion', 'indicador'] },
  { codigo: 'SGP', palabras: ['presupuesto', 'credito presupuestal', 'certificacion presupuestal', 'modificacion presupuestal'] },
  { codigo: 'GAF', palabras: ['administracion y finanzas', 'finanzas', 'pago', 'orden de servicio', 'orden de compra'] },
  { codigo: 'SGC', palabras: ['contabilidad', 'balance', 'estado financiero', 'comprobante de pago', 'factura'] },
  { codigo: 'SGT', palabras: ['tesoreria', 'caja', 'recaudacion municipal', 'deposito', 'pago de arbitrios'] },
  { codigo: 'SGLCP', palabras: ['logistica', 'control patrimonial', 'bienes', 'almacen', 'inventario', 'patrimonio'] },
  { codigo: 'SGRRHH', palabras: ['recursos humanos', 'personal', 'trabajador', 'contrato de trabajo', 'planilla', 'licencia', 'permiso laboral'] },
  { codigo: 'SGI', palabras: ['informatica', 'sistema', 'software', 'hardware', 'pagina web', 'soporte tecnico', 'datos'] },
  { codigo: 'GAT', palabras: ['administracion tributaria', 'tributo', 'impuesto', 'arbitrio', 'rentas'] },
  { codigo: 'SGRD', palabras: ['predial', 'autovaluo', 'autoavaluo', 'declaracion jurada', 'determinacion tributaria', 'registro tributario'] },
  { codigo: 'SGRC', palabras: ['fraccionamiento', 'recaudacion', 'cronograma de pago', 'deuda tributaria', 'no adeudo', 'amortizacion'] },
  { codigo: 'SGF', palabras: ['fiscalizacion', 'fiscalizador', 'inspectores', 'tributario', 'verificacion tributaria'] },
  { codigo: 'SGEC', palabras: ['ejecucion coactiva', 'coactiva', 'cobro coactivo', 'embargo', 'mandato de ejecucion'] },
  { codigo: 'GSCA', palabras: ['servicios', 'control ambiental', 'limpieza', 'ornato', 'seguridad ciudadana', 'ecologia'] },
  { codigo: 'SGOC', palabras: ['ornato', 'jardin', 'areas verdes', 'limpieza publica', 'barrido', 'parques'] },
  { codigo: 'SGECA', palabras: ['residuos solidos', 'basura', 'recojo', 'contaminacion', 'medio ambiente', 'ecologia', 'ambiental', 'ruido'] },
  { codigo: 'SGSC', palabras: ['seguridad ciudadana', 'serenazgo', 'patrullaje', 'vigilancia', 'denuncia policial'] },
  { codigo: 'GIDU', palabras: ['infraestructura', 'desarrollo urbano', 'obra', 'construccion'] },
  { codigo: 'SGOPP', palabras: ['obras publicas', 'proyecto', 'pista', 'vereda', 'loseta', 'asfalto', 'mejoramiento'] },
  { codigo: 'SGOPCHU', palabras: ['licencia de edificacion', 'licencia de construccion', 'obra privada', 'catastro', 'habilitacion urbana', 'vivienda', 'plano', 'certificado de parametros'] },
  { codigo: 'ODCPD', palabras: ['defensa civil', 'itse', 'inspeccion tecnica', 'seguridad en edificaciones', 'riesgo', 'desastre', 'evacuacion', 'zona segura'] },
  { codigo: 'GPDHS', palabras: ['desarrollo humano', 'desarrollo social', 'promocion social'] },
  { codigo: 'SGPSPC', palabras: ['programa social', 'vaso de leche', 'participacion ciudadana', 'organizacion social', 'apoyo social', 'comedor'] },
  { codigo: 'SGECDR', palabras: ['educacion', 'cultura', 'deporte', 'recreacion', 'biblioteca', 'actividad cultural', 'taller'] },
  { codigo: 'ORC', palabras: ['registro civil', 'nacimiento', 'matrimonio', 'defuncion', 'acta', 'residencia', 'domicilio'] },
  { codigo: 'OMAPED', palabras: ['omaped', 'discapacidad', 'persona con discapacidad', 'certificado de discapacidad'] },
  { codigo: 'GDE', palabras: ['desarrollo economico', 'empresa', 'comercio', 'produccion'] },
  { codigo: 'SGPPDPT', palabras: ['pyme', 'mype', 'turismo', 'desarrollo productivo', 'emprendimiento', 'feria', 'artesano'] },
  { codigo: 'SGC_COM', palabras: ['comercializacion', 'licencia de funcionamiento', 'comercio ambulatorio', 'mercado', 'puesto', 'giro comercial'] },
  { codigo: 'SGTSV', palabras: ['transporte', 'transito', 'seguridad vial', 'vehiculo', 'ruta', 'pasajeros', 'carga', 'licencia de conducir', 'taxi', 'mototaxi'] },
  { codigo: 'IVP', palabras: ['instituto vial', 'via provincial', 'camino rural', 'trocha'] },
];

function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function contarCoincidencias(texto: string, palabras: string[]) {
  let total = 0;
  for (const palabra of palabras) {
    const p = normalizar(palabra);
    if (p && texto.includes(p)) total += p.includes(' ') ? 3 : 2;
  }
  return total;
}

export type EnrutamientoLocal = {
  areaId: string | null;
  areaCodigo: string | null;
  confianza: number;
  motivo: string;
  coincidencias: string[];
};

export function inferirAreaPorPalabras(input: {
  asunto: string;
  tipoTramite: string;
  texto: string;
  areas: AreaLite[];
  tupas: TupaLite[];
}): EnrutamientoLocal {
  const texto = normalizar([input.asunto, input.tipoTramite, input.texto].filter(Boolean).join(' '));
  const puntajes = new Map<string, { score: number; coincidencias: Set<string> }>();

  const sumar = (areaId: string | null, score: number, etiqueta: string) => {
    if (!areaId || score <= 0) return;
    const actual = puntajes.get(areaId) ?? { score: 0, coincidencias: new Set<string>() };
    actual.score += score;
    if (etiqueta) actual.coincidencias.add(etiqueta);
    puntajes.set(areaId, actual);
  };

  for (const tupa of input.tupas) {
    const score = contarCoincidencias(texto, tupa.palabras_clave ?? []);
    if (score > 0) {
      sumar(tupa.area_responsable_id, score + 2, tupa.codigo);
    }
  }

  const areaPorCodigo = new Map(input.areas.map((a) => [a.codigo, a]));
  for (const regla of REGLAS_AREA) {
    const area = areaPorCodigo.get(regla.codigo);
    const score = contarCoincidencias(texto, regla.palabras);
    if (score > 0) sumar(area?.id ?? null, score, regla.codigo);
  }

  const [areaId, mejor] = [...puntajes.entries()].sort((a, b) => b[1].score - a[1].score)[0] ?? [];
  if (!areaId || !mejor) {
    return {
      areaId: null,
      areaCodigo: null,
      confianza: 0,
      motivo: 'No se encontraron coincidencias suficientes en el texto ni en el catálogo TUPA.',
      coincidencias: [],
    };
  }

  const area = input.areas.find((a) => a.id === areaId) ?? null;
  const confianza = Math.min(95, Math.round(35 + mejor.score * 4));
  return {
    areaId,
    areaCodigo: area?.codigo ?? null,
    confianza,
    motivo: `Asignación por reglas locales (${[...mejor.coincidencias].join(', ')}).`,
    coincidencias: [...mejor.coincidencias],
  };
}
