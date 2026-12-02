-- ============================================================================
-- ARCHIVO : 20261201000003_seed.sql
-- OBJETIVO: Datos iniciales para la Municipalidad Provincial de Camaná:
--           áreas orgánicas, catálogo TUPA de ejemplo y configuración de IA.
-- NOTA    : Es idempotente. Los usuarios se crean vía Supabase Auth y luego
--           se inserta su fila en public.perfiles (ver docs/arquitectura).
-- ============================================================================

do $$
declare
  v_muni uuid;
  v_ga   uuid;
  v_sg   uuid;
  v_tupa uuid;
begin
  -- ------------------------------------------------------------------------
  -- Municipalidad
  -- ------------------------------------------------------------------------
  insert into public.municipalidades (
    ubigeo, nombre, tipo, provincia, departamento, direccion, email_contacto
  ) values (
    '040101',
    'Municipalidad Provincial de Camaná',
    'provincial',
    'Camaná',
    'Arequipa',
    'Plaza de Armas s/n, Camaná',
    'mesadepartes@municamana.gob.pe'
  )
  on conflict (ubigeo) do update
    set nombre = excluded.nombre,
        direccion = excluded.direccion
  returning id into v_muni;

  -- ------------------------------------------------------------------------
  -- Áreas orgánicas
  -- ------------------------------------------------------------------------
  insert into public.areas (municipalidad_id, codigo, nombre, tipo, siglas, orden)
  values
    (v_muni, 'MP',  'Mesa de Partes',                              'oficina',     'MP',  1),
    (v_muni, 'SG',  'Secretaría General',                          'secretaria',  'SG',  2),
    (v_muni, 'GA',  'Gerencia de Administración',                  'gerencia',    'GA',  3),
    (v_muni, 'GDU', 'Gerencia de Desarrollo Urbano',               'gerencia',    'GDU', 4),
    (v_muni, 'GDE', 'Gerencia de Desarrollo Económico',            'gerencia',    'GDE', 5),
    (v_muni, 'GDS', 'Gerencia de Desarrollo Social',               'gerencia',    'GDS', 6),
    (v_muni, 'GDI', 'Gerencia de Infraestructura',                 'gerencia',    'GDI', 7),
    (v_muni, 'OAJ', 'Oficina de Asesoría Jurídica',                'oficina',     'OAJ', 8),
    (v_muni, 'ODC', 'Oficina de Defensa Civil',                    'defensa_civil','ODC', 9),
    (v_muni, 'OAC', 'Oficina de Atención al Ciudadano',            'oficina',     'OAC', 10)
  on conflict (municipalidad_id, codigo) do nothing;

  select id into v_ga from public.areas where municipalidad_id = v_muni and codigo = 'GA';
  select id into v_sg from public.areas where municipalidad_id = v_muni and codigo = 'SG';

  -- Subgerencias dependientes
  insert into public.areas (municipalidad_id, parent_id, codigo, nombre, tipo, siglas, orden)
  values
    (v_muni, v_ga, 'SAT', 'Subgerencia de Administración Tributaria', 'subgerencia', 'SAT', 11),
    (v_muni, v_sg, 'SRC', 'Subgerencia de Registro Civil',             'subgerencia', 'SRC', 12)
  on conflict (municipalidad_id, codigo) do nothing;

  -- ------------------------------------------------------------------------
  -- Catálogo TUPA (ejemplos representativos)
  -- ------------------------------------------------------------------------
  insert into public.tupa_procedimientos (
    municipalidad_id, codigo, denominacion, descripcion,
    area_responsable_id, plazo_atencion_dias, costo, base_legal, palabras_clave
  )
  select v_muni, 'TUPA-001', 'Licencia de funcionamiento',
         'Autorización municipal para el desarrollo de actividad económica en un establecimiento.',
         a.id, 15, 45.00, 'Ley 28976 - Ley Marco de Licencia de Funcionamiento',
         array['licencia','funcionamiento','negocio','establecimiento','comercio']
  from public.areas a
  where a.municipalidad_id = v_muni and a.codigo = 'GDE'
  on conflict (municipalidad_id, codigo, version) do nothing;

  insert into public.tupa_procedimientos (
    municipalidad_id, codigo, denominacion, descripcion,
    area_responsable_id, plazo_atencion_dias, costo, base_legal, palabras_clave
  )
  select v_muni, 'TUPA-002', 'Licencia de edificación',
         'Autorización para ejecutar obras de edificación nueva, ampliación o remodelación.',
         a.id, 20, 120.00, 'Ley 29090 - Ley de Regulación de Habilitaciones Urbanas y Edificaciones',
         array['licencia','edificación','construcción','plano','obra','predio']
  from public.areas a
  where a.municipalidad_id = v_muni and a.codigo = 'GDU'
  on conflict (municipalidad_id, codigo, version) do nothing;

  insert into public.tupa_procedimientos (
    municipalidad_id, codigo, denominacion, descripcion,
    area_responsable_id, plazo_atencion_dias, costo, base_legal, palabras_clave
  )
  select v_muni, 'TUPA-003', 'Certificado de posesión',
         'Documento que acredita la posesión del predio por el solicitante.',
         a.id, 15, 30.00, 'TUPA Municipal vigente',
         array['certificado','posesión','predio','terreno','lote']
  from public.areas a
  where a.municipalidad_id = v_muni and a.codigo = 'GDU'
  on conflict (municipalidad_id, codigo, version) do nothing;

  insert into public.tupa_procedimientos (
    municipalidad_id, codigo, denominacion, descripcion,
    area_responsable_id, plazo_atencion_dias, costo, base_legal, palabras_clave
  )
  select v_muni, 'TUPA-004', 'Constancia de residencia',
         'Constancia que acredita la residencia del ciudadano en el distrito.',
         a.id, 2, 5.00, 'TUPA Municipal vigente',
         array['constancia','residencia','domicilio','ciudadano']
  from public.areas a
  where a.municipalidad_id = v_muni and a.codigo = 'SRC'
  on conflict (municipalidad_id, codigo, version) do nothing;

  insert into public.tupa_procedimientos (
    municipalidad_id, codigo, denominacion, descripcion,
    area_responsable_id, plazo_atencion_dias, costo, base_legal, palabras_clave
  )
  select v_muni, 'TUPA-005', 'Acceso a la información pública',
         'Solicitud de información pública conforme a la Ley de Transparencia.',
         a.id, 10, 0.00, 'Ley 27806 - Ley de Transparencia y Acceso a la Información Pública',
         array['información','transparencia','documento','copia','acceso']
  from public.areas a
  where a.municipalidad_id = v_muni and a.codigo = 'SG'
  on conflict (municipalidad_id, codigo, version) do nothing;

  insert into public.tupa_procedimientos (
    municipalidad_id, codigo, denominacion, descripcion,
    area_responsable_id, plazo_atencion_dias, costo, base_legal, palabras_clave
  )
  select v_muni, 'TUPA-006', 'Queja o reclamo ciudadano',
         'Atención de quejas y reclamos registrados por los administrados.',
         a.id, 5, 0.00, 'Ley 27444 - Procedimiento Administrativo General',
         array['queja','reclamo','disconformidad','atención','reclamo ciudadano']
  from public.areas a
  where a.municipalidad_id = v_muni and a.codigo = 'OAC'
  on conflict (municipalidad_id, codigo, version) do nothing;

  insert into public.tupa_procedimientos (
    municipalidad_id, codigo, denominacion, descripcion,
    area_responsable_id, plazo_atencion_dias, costo, base_legal, palabras_clave
  )
  select v_muni, 'TUPA-007', 'Aprobación de planos para habilitación urbana',
         'Revisión y aprobación de planos de habilitación urbana.',
         a.id, 25, 250.00, 'Ley 29090',
         array['planos','habilitación','urbana','aprobación','loteo']
  from public.areas a
  where a.municipalidad_id = v_muni and a.codigo = 'GDU'
  on conflict (municipalidad_id, codigo, version) do nothing;

  insert into public.tupa_procedimientos (
    municipalidad_id, codigo, denominacion, descripcion,
    area_responsable_id, plazo_atencion_dias, costo, base_legal, palabras_clave
  )
  select v_muni, 'TUPA-008', 'Autorización para eventos públicos',
         'Autorización municipal para la realización de eventos en espacios públicos.',
         a.id, 7, 35.00, 'TUPA Municipal vigente',
         array['evento','autorización','espectáculo','actividad','espacio público']
  from public.areas a
  where a.municipalidad_id = v_muni and a.codigo = 'GDS'
  on conflict (municipalidad_id, codigo, version) do nothing;

  -- ------------------------------------------------------------------------
  -- Requisitos de la Licencia de Funcionamiento (TUPA-001)
  -- ------------------------------------------------------------------------
  select id into v_tupa
  from public.tupa_procedimientos
  where municipalidad_id = v_muni and codigo = 'TUPA-001' and version = 1;

  if v_tupa is not null then
    insert into public.tupa_requisitos (tupa_id, orden, descripcion, obligatorio, tipo_documento)
    values
      (v_tupa, 1, 'Solicitud dirigida al alcalde indicando el tipo de licencia', true, 'solicitud'),
      (v_tupa, 2, 'Copia simple del DNI del titular', true, 'DNI'),
      (v_tupa, 3, 'RUC activo del titular o empresa', true, 'RUC'),
      (v_tupa, 4, 'Certificado de compatibilidad de uso', true, 'certificado'),
      (v_tupa, 5, 'Croquis de ubicación del establecimiento', true, 'plano'),
      (v_tupa, 6, 'Título de propiedad o contrato de arrendamiento vigente', true, 'contrato'),
      (v_tupa, 7, 'Recibo de pago por derecho de trámite', true, 'recibo')
    on conflict do nothing;
  end if;

  -- ------------------------------------------------------------------------
  -- Requisitos de Licencia de Edificación (TUPA-002)
  -- ------------------------------------------------------------------------
  select id into v_tupa
  from public.tupa_procedimientos
  where municipalidad_id = v_muni and codigo = 'TUPA-002' and version = 1;

  if v_tupa is not null then
    insert into public.tupa_requisitos (tupa_id, orden, descripcion, obligatorio, tipo_documento)
    values
      (v_tupa, 1, 'Formato único de solicitud (FUE)', true, 'solicitud'),
      (v_tupa, 2, 'Copia simple del DNI del propietario', true, 'DNI'),
      (v_tupa, 3, 'Documento que acredite la propiedad del predio', true, 'título'),
      (v_tupa, 4, 'Juego de planos firmado por profesional habilitado', true, 'plano'),
      (v_tupa, 5, 'Memoria descriptiva del proyecto', true, 'memoria'),
      (v_tupa, 6, 'Recibo de pago por derecho de trámite', true, 'recibo')
    on conflict do nothing;
  end if;

  -- ------------------------------------------------------------------------
  -- Configuración de IA por defecto
  -- ------------------------------------------------------------------------
  insert into public.configuracion_ia (municipalidad_id)
  values (v_muni)
  on conflict (municipalidad_id) do nothing;
end;
$$;
