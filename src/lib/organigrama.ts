export const CATEGORIAS_ORGANIGRAMA = [
  'Alta Dirección y Control',
  'Órganos de Asesoramiento y Apoyo',
  'Órganos de Línea',
  'Órgano Desconcentrado',
] as const;

export type CategoriaOrganigrama = (typeof CATEGORIAS_ORGANIGRAMA)[number];

export type OrganigramaArea = {
  siglas: string;
  nombre: string;
  tipo: 'gerencia' | 'subgerencia' | 'oficina' | 'secretaria' | 'defensa_civil' | 'otro';
  parent: string | null;
  categoria: CategoriaOrganigrama;
};

export const PASSWORD_AREA = 'Camana2026!';
export const DOMINIO_MUNICIPAL = 'municamana.gob.pe';

export function emailArea(siglas: string) {
  return `${siglas.trim().toLowerCase()}@${DOMINIO_MUNICIPAL}`;
}

export const ORGANIGRAMA: OrganigramaArea[] = [
  { siglas: 'ALCALDIA', nombre: 'Alcaldía', tipo: 'oficina', parent: null, categoria: 'Alta Dirección y Control' },
  { siglas: 'OCI', nombre: 'Órgano de Control Institucional', tipo: 'oficina', parent: null, categoria: 'Alta Dirección y Control' },
  { siglas: 'SG', nombre: 'Secretaría General (incluye Mesa de Partes)', tipo: 'secretaria', parent: null, categoria: 'Alta Dirección y Control' },
  { siglas: 'PPM', nombre: 'Procuraduría Pública Municipal', tipo: 'oficina', parent: null, categoria: 'Alta Dirección y Control' },
  { siglas: 'GM', nombre: 'Gerencia Municipal', tipo: 'gerencia', parent: null, categoria: 'Alta Dirección y Control' },

  { siglas: 'GAJ', nombre: 'Gerencia de Asesoría Jurídica', tipo: 'gerencia', parent: 'GM', categoria: 'Órganos de Asesoramiento y Apoyo' },
  { siglas: 'OPI', nombre: 'Oficina de Programación e Inversiones', tipo: 'oficina', parent: 'GM', categoria: 'Órganos de Asesoramiento y Apoyo' },
  { siglas: 'GPPR', nombre: 'Gerencia de Planificación, Presupuesto y Racionalización', tipo: 'gerencia', parent: 'GM', categoria: 'Órganos de Asesoramiento y Apoyo' },
  { siglas: 'SGP', nombre: 'Sub Gerencia de Presupuesto', tipo: 'subgerencia', parent: 'GPPR', categoria: 'Órganos de Asesoramiento y Apoyo' },
  { siglas: 'SGPR', nombre: 'Sub Gerencia de Planificación y Racionalización', tipo: 'subgerencia', parent: 'GPPR', categoria: 'Órganos de Asesoramiento y Apoyo' },
  { siglas: 'GAF', nombre: 'Gerencia de Administración y Finanzas', tipo: 'gerencia', parent: 'GM', categoria: 'Órganos de Asesoramiento y Apoyo' },
  { siglas: 'SGC', nombre: 'Sub Gerencia de Contabilidad', tipo: 'subgerencia', parent: 'GAF', categoria: 'Órganos de Asesoramiento y Apoyo' },
  { siglas: 'SGT', nombre: 'Sub Gerencia de Tesorería', tipo: 'subgerencia', parent: 'GAF', categoria: 'Órganos de Asesoramiento y Apoyo' },
  { siglas: 'SGLCP', nombre: 'Sub Gerencia de Logística y Control Patrimonial', tipo: 'subgerencia', parent: 'GAF', categoria: 'Órganos de Asesoramiento y Apoyo' },
  { siglas: 'SGRRHH', nombre: 'Sub Gerencia de Recursos Humanos', tipo: 'subgerencia', parent: 'GAF', categoria: 'Órganos de Asesoramiento y Apoyo' },
  { siglas: 'SGI', nombre: 'Sub Gerencia de Informática', tipo: 'subgerencia', parent: 'GAF', categoria: 'Órganos de Asesoramiento y Apoyo' },

  { siglas: 'GAT', nombre: 'Gerencia de Administración Tributaria', tipo: 'gerencia', parent: 'GM', categoria: 'Órganos de Línea' },
  { siglas: 'SGRD', nombre: 'Sub Gerencia de Registro y Determinación', tipo: 'subgerencia', parent: 'GAT', categoria: 'Órganos de Línea' },
  { siglas: 'SGRC', nombre: 'Sub Gerencia de Recaudación y Control', tipo: 'subgerencia', parent: 'GAT', categoria: 'Órganos de Línea' },
  { siglas: 'SGF', nombre: 'Sub Gerencia de Fiscalización', tipo: 'subgerencia', parent: 'GAT', categoria: 'Órganos de Línea' },
  { siglas: 'SGEC', nombre: 'Sub Gerencia de Ejecución Coactiva', tipo: 'subgerencia', parent: 'GAT', categoria: 'Órganos de Línea' },
  { siglas: 'GSCA', nombre: 'Gerencia de Servicios y Control Ambiental', tipo: 'gerencia', parent: 'GM', categoria: 'Órganos de Línea' },
  { siglas: 'SGOC', nombre: 'Sub Gerencia de Ornato de la Ciudad', tipo: 'subgerencia', parent: 'GSCA', categoria: 'Órganos de Línea' },
  { siglas: 'SGECA', nombre: 'Sub Gerencia de Ecología y Control Ambiental', tipo: 'subgerencia', parent: 'GSCA', categoria: 'Órganos de Línea' },
  { siglas: 'SGSC', nombre: 'Sub Gerencia de Seguridad Ciudadana', tipo: 'subgerencia', parent: 'GSCA', categoria: 'Órganos de Línea' },
  { siglas: 'GIDU', nombre: 'Gerencia de Infraestructura y Desarrollo Urbano', tipo: 'gerencia', parent: 'GM', categoria: 'Órganos de Línea' },
  { siglas: 'SGOPP', nombre: 'Sub Gerencia de Obras Públicas y Proyectos', tipo: 'subgerencia', parent: 'GIDU', categoria: 'Órganos de Línea' },
  { siglas: 'SGOPCHU', nombre: 'Sub Gerencia de Obras Privadas, Catastro y Habilitaciones Urbanas', tipo: 'subgerencia', parent: 'GIDU', categoria: 'Órganos de Línea' },
  { siglas: 'ODCPD', nombre: 'Oficina de Defensa Civil y Prevención de Desastres', tipo: 'defensa_civil', parent: 'GIDU', categoria: 'Órganos de Línea' },
  { siglas: 'GPDHS', nombre: 'Gerencia de Promoción del Desarrollo Humano y Social', tipo: 'gerencia', parent: 'GM', categoria: 'Órganos de Línea' },
  { siglas: 'SGPSPC', nombre: 'Sub Gerencia de Promoción Social y Participación Ciudadana', tipo: 'subgerencia', parent: 'GPDHS', categoria: 'Órganos de Línea' },
  { siglas: 'SGECDR', nombre: 'Sub Gerencia de Educación, Cultura, Deporte y Recreación', tipo: 'subgerencia', parent: 'GPDHS', categoria: 'Órganos de Línea' },
  { siglas: 'ORC', nombre: 'Oficina de Registro Civil', tipo: 'oficina', parent: 'GPDHS', categoria: 'Órganos de Línea' },
  { siglas: 'OMAPED', nombre: 'OMAPED', tipo: 'oficina', parent: 'GPDHS', categoria: 'Órganos de Línea' },
  { siglas: 'GDE', nombre: 'Gerencia de Desarrollo Económico', tipo: 'gerencia', parent: 'GM', categoria: 'Órganos de Línea' },
  { siglas: 'SGPPDPT', nombre: 'Sub Gerencia de Promoción de PYMES, Desarrollo Productivo y Turismo', tipo: 'subgerencia', parent: 'GDE', categoria: 'Órganos de Línea' },
  { siglas: 'SGC_COM', nombre: 'Sub Gerencia de Comercialización', tipo: 'subgerencia', parent: 'GDE', categoria: 'Órganos de Línea' },
  { siglas: 'SGTSV', nombre: 'Sub Gerencia de Transporte y Seguridad Vial', tipo: 'subgerencia', parent: 'GDE', categoria: 'Órganos de Línea' },

  { siglas: 'IVP', nombre: 'Instituto Vial Provincial', tipo: 'otro', parent: 'GM', categoria: 'Órgano Desconcentrado' },
];
