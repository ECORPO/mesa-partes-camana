-- ============================================================================
-- ARCHIVO : 20261201000004_organigrama_camana.sql
-- OBJETIVO: Catálogo oficial de áreas según el Organigrama Estructural de la
--           Municipalidad Provincial de Camaná (2016), columnas de
--           trazabilidad por responsable, RPC de consulta pública enriquecida
--           y RPC de flujo por área (recepcionar / derivar / atender).
-- NOTA    : Idempotente. Puede ejecutarse en el SQL Editor de Supabase.
-- ============================================================================

-- ============================================================================
-- 1. COLUMNAS DE TRAZABILIDAD EN EXPEDIENTES
-- ============================================================================

alter table public.expedientes
  add column if not exists responsable_actual_id uuid references public.perfiles(id) on delete set null;
alter table public.expedientes
  add column if not exists respuesta text;
alter table public.expedientes
  add column if not exists numero_resolucion text;

create index if not exists idx_expedientes_responsable
  on public.expedientes (responsable_actual_id);

-- ============================================================================
-- 2. CATÁLOGO OFICIAL DE ÁREAS (jerarquía + siglas)
-- ============================================================================

do $$
declare
  v_muni uuid;
begin
  select id into v_muni
  from public.municipalidades
  where ubigeo = '040101'
  limit 1;

  if v_muni is null then
    raise notice 'Municipalidad 040101 no encontrada; se omite el organigrama.';
    return;
  end if;

  -- 2.1 Alta Dirección y Control + raíces
  insert into public.areas (municipalidad_id, codigo, nombre, tipo, siglas, email, orden, activo)
  values
    (v_muni, 'ALCALDIA', 'Alcaldía',                              'oficina',    'ALCALDIA', 'alcaldia@municamana.gob.pe', 1,  true),
    (v_muni, 'OCI',      'Órgano de Control Institucional',        'oficina',    'OCI',      'oci@municamana.gob.pe',      2,  true),
    (v_muni, 'SG',       'Secretaría General',                     'secretaria', 'SG',       'sg@municamana.gob.pe',       3,  true),
    (v_muni, 'PPM',      'Procuraduría Pública Municipal',         'oficina',    'PPM',      'ppm@municamana.gob.pe',      4,  true),
    (v_muni, 'GM',       'Gerencia Municipal',                     'gerencia',   'GM',       'gm@municamana.gob.pe',       5,  true)
  on conflict (municipalidad_id, codigo) do update set
    nombre = excluded.nombre, tipo = excluded.tipo, siglas = excluded.siglas,
    email = excluded.email, orden = excluded.orden, activo = true, updated_at = now();

  -- 2.2 Órganos de Asesoramiento y Apoyo
  insert into public.areas (municipalidad_id, codigo, nombre, tipo, siglas, email, orden, activo)
  values
    (v_muni, 'GAJ',    'Gerencia de Asesoría Jurídica',                                   'gerencia',    'GAJ',    'gaj@municamana.gob.pe',    6,  true),
    (v_muni, 'OPI',    'Oficina de Programación e Inversiones',                           'oficina',     'OPI',    'opi@municamana.gob.pe',    7,  true),
    (v_muni, 'GPPR',   'Gerencia de Planificación, Presupuesto y Racionalización',        'gerencia',    'GPPR',   'gppr@municamana.gob.pe',   8,  true),
    (v_muni, 'SGP',    'Sub Gerencia de Presupuesto',                                     'subgerencia', 'SGP',    'sgp@municamana.gob.pe',    9,  true),
    (v_muni, 'SGPR',   'Sub Gerencia de Planificación y Racionalización',                 'subgerencia', 'SGPR',   'sgpr@municamana.gob.pe',   10, true),
    (v_muni, 'GAF',    'Gerencia de Administración y Finanzas',                           'gerencia',    'GAF',    'gaf@municamana.gob.pe',    11, true),
    (v_muni, 'SGC',    'Sub Gerencia de Contabilidad',                                    'subgerencia', 'SGC',    'sgc@municamana.gob.pe',    12, true),
    (v_muni, 'SGT',    'Sub Gerencia de Tesorería',                                       'subgerencia', 'SGT',    'sgt@municamana.gob.pe',    13, true),
    (v_muni, 'SGLCP',  'Sub Gerencia de Logística y Control Patrimonial',                 'subgerencia', 'SGLCP',  'sglcp@municamana.gob.pe',  14, true),
    (v_muni, 'SGRRHH', 'Sub Gerencia de Recursos Humanos',                                'subgerencia', 'SGRRHH', 'sgrrhh@municamana.gob.pe', 15, true),
    (v_muni, 'SGI',    'Sub Gerencia de Informática',                                     'subgerencia', 'SGI',    'sgi@municamana.gob.pe',    16, true)
  on conflict (municipalidad_id, codigo) do update set
    nombre = excluded.nombre, tipo = excluded.tipo, siglas = excluded.siglas,
    email = excluded.email, orden = excluded.orden, activo = true, updated_at = now();

  -- 2.3 Órganos de Línea
  insert into public.areas (municipalidad_id, codigo, nombre, tipo, siglas, email, orden, activo)
  values
    (v_muni, 'GAT',      'Gerencia de Administración Tributaria',                                    'gerencia',    'GAT',      'gat@municamana.gob.pe',      17, true),
    (v_muni, 'SGRD',     'Sub Gerencia de Registro y Determinación',                                 'subgerencia', 'SGRD',     'sgrd@municamana.gob.pe',     18, true),
    (v_muni, 'SGRC',     'Sub Gerencia de Recaudación y Control',                                    'subgerencia', 'SGRC',     'sgrc@municamana.gob.pe',     19, true),
    (v_muni, 'SGF',      'Sub Gerencia de Fiscalización',                                            'subgerencia', 'SGF',      'sgf@municamana.gob.pe',      20, true),
    (v_muni, 'SGEC',     'Sub Gerencia de Ejecución Coactiva',                                       'subgerencia', 'SGEC',     'sgec@municamana.gob.pe',     21, true),
    (v_muni, 'GSCA',     'Gerencia de Servicios y Control Ambiental',                                'gerencia',    'GSCA',     'gsca@municamana.gob.pe',     22, true),
    (v_muni, 'SGOC',     'Sub Gerencia de Ornato de la Ciudad',                                      'subgerencia', 'SGOC',     'sgoc@municamana.gob.pe',     23, true),
    (v_muni, 'SGECA',    'Sub Gerencia de Ecología y Control Ambiental',                             'subgerencia', 'SGECA',    'sgeca@municamana.gob.pe',    24, true),
    (v_muni, 'SGSC',     'Sub Gerencia de Seguridad Ciudadana',                                      'subgerencia', 'SGSC',     'sgsc@municamana.gob.pe',     25, true),
    (v_muni, 'GIDU',     'Gerencia de Infraestructura y Desarrollo Urbano',                          'gerencia',    'GIDU',     'gidu@municamana.gob.pe',     26, true),
    (v_muni, 'SGOPP',    'Sub Gerencia de Obras Públicas y Proyectos',                               'subgerencia', 'SGOPP',    'sgopp@municamana.gob.pe',    27, true),
    (v_muni, 'SGOPCHU',  'Sub Gerencia de Obras Privadas, Catastro y Habilitaciones Urbanas',        'subgerencia', 'SGOPCHU',  'sgopchu@municamana.gob.pe',  28, true),
    (v_muni, 'ODCPD',    'Oficina de Defensa Civil y Prevención de Desastres',                       'defensa_civil','ODCPD',  'odcpd@municamana.gob.pe',    29, true),
    (v_muni, 'GPDHS',    'Gerencia de Promoción del Desarrollo Humano y Social',                     'gerencia',    'GPDHS',    'gpdhs@municamana.gob.pe',    30, true),
    (v_muni, 'SGPSPC',   'Sub Gerencia de Promoción Social y Participación Ciudadana',               'subgerencia', 'SGPSPC',   'sgpspc@municamana.gob.pe',   31, true),
    (v_muni, 'SGECDR',   'Sub Gerencia de Educación, Cultura, Deporte y Recreación',                 'subgerencia', 'SGECDR',   'sgecdr@municamana.gob.pe',   32, true),
    (v_muni, 'ORC',      'Oficina de Registro Civil',                                                 'oficina',     'ORC',      'orc@municamana.gob.pe',      33, true),
    (v_muni, 'OMAPED',   'OMAPED',                                                                    'oficina',     'OMAPED',   'omaped@municamana.gob.pe',   34, true),
    (v_muni, 'GDE',      'Gerencia de Desarrollo Económico',                                          'gerencia',    'GDE',      'gde@municamana.gob.pe',      35, true),
    (v_muni, 'SGPPDPT',  'Sub Gerencia de Promoción de PYMES, Desarrollo Productivo y Turismo',      'subgerencia', 'SGPPDPT',  'sgppdpt@municamana.gob.pe',  36, true),
    (v_muni, 'SGC_COM',  'Sub Gerencia de Comercialización',                                          'subgerencia', 'SGC_COM',  'sgc_com@municamana.gob.pe',  37, true),
    (v_muni, 'SGTSV',    'Sub Gerencia de Transporte y Seguridad Vial',                               'subgerencia', 'SGTSV',    'sgtsv@municamana.gob.pe',    38, true),
    (v_muni, 'IVP',      'Instituto Vial Provincial',                                                  'otro',        'IVP',      'ivp@municamana.gob.pe',      39, true)
  on conflict (municipalidad_id, codigo) do update set
    nombre = excluded.nombre, tipo = excluded.tipo, siglas = excluded.siglas,
    email = excluded.email, orden = excluded.orden, activo = true, updated_at = now();

  -- 2.4 Jerarquía (padre_id)
  update public.areas set parent_id = null
   where municipalidad_id = v_muni
     and codigo in ('ALCALDIA','OCI','SG','PPM','GM');

  update public.areas a
     set parent_id = p.id
    from public.areas p
   where a.municipalidad_id = v_muni
     and p.municipalidad_id = v_muni
     and p.codigo = 'GM'
     and a.codigo in ('GAJ','OPI','GPPR','GAF','GAT','GSCA','GIDU','GPDHS','GDE','IVP');

  update public.areas a
     set parent_id = p.id
    from public.areas p
   where a.municipalidad_id = v_muni
     and p.municipalidad_id = v_muni
     and p.codigo = 'GPPR'
     and a.codigo in ('SGP','SGPR');

  update public.areas a
     set parent_id = p.id
    from public.areas p
   where a.municipalidad_id = v_muni
     and p.municipalidad_id = v_muni
     and p.codigo = 'GAF'
     and a.codigo in ('SGC','SGT','SGLCP','SGRRHH','SGI');

  update public.areas a
     set parent_id = p.id
    from public.areas p
   where a.municipalidad_id = v_muni
     and p.municipalidad_id = v_muni
     and p.codigo = 'GAT'
     and a.codigo in ('SGRD','SGRC','SGF','SGEC');

  update public.areas a
     set parent_id = p.id
    from public.areas p
   where a.municipalidad_id = v_muni
     and p.municipalidad_id = v_muni
     and p.codigo = 'GSCA'
     and a.codigo in ('SGOC','SGECA','SGSC');

  update public.areas a
     set parent_id = p.id
    from public.areas p
   where a.municipalidad_id = v_muni
     and p.municipalidad_id = v_muni
     and p.codigo = 'GIDU'
     and a.codigo in ('SGOPP','SGOPCHU','ODCPD');

  update public.areas a
     set parent_id = p.id
    from public.areas p
   where a.municipalidad_id = v_muni
     and p.municipalidad_id = v_muni
     and p.codigo = 'GPDHS'
     and a.codigo in ('SGPSPC','SGECDR','ORC','OMAPED');

  update public.areas a
     set parent_id = p.id
    from public.areas p
   where a.municipalidad_id = v_muni
     and p.municipalidad_id = v_muni
     and p.codigo = 'GDE'
     and a.codigo in ('SGPPDPT','SGC_COM','SGTSV');

  -- 2.5 Desactivar áreas legadas que no pertenecen al organigrama oficial
  update public.areas
     set activo = false, updated_at = now()
   where municipalidad_id = v_muni
     and codigo not in (
       'ALCALDIA','OCI','SG','PPM','GM','GAJ','OPI','GPPR','SGP','SGPR',
       'GAF','SGC','SGT','SGLCP','SGRRHH','SGI','GAT','SGRD','SGRC','SGF',
       'SGEC','GSCA','SGOC','SGECA','SGSC','GIDU','SGOPP','SGOPCHU','ODCPD',
       'GPDHS','SGPSPC','SGECDR','ORC','OMAPED','GDE','SGPPDPT','SGC_COM',
       'SGTSV','IVP'
     );

  -- 2.6 Reasignar los TUPA existentes a las áreas oficiales
  update public.tupa_procedimientos t
     set area_responsable_id = a.id, updated_at = now()
    from (values
      ('TUPA-001', 'SGC_COM'),
      ('TUPA-002', 'SGOPCHU'),
      ('TUPA-003', 'SGOPCHU'),
      ('TUPA-004', 'ORC'),
      ('TUPA-005', 'SG'),
      ('TUPA-006', 'SGPSPC'),
      ('TUPA-007', 'SGOPCHU'),
      ('TUPA-008', 'SGECDR')
    ) as m(tupa_codigo, area_codigo)
    join public.areas a
      on a.municipalidad_id = v_muni
     and a.codigo = m.area_codigo
   where t.municipalidad_id = v_muni
     and t.codigo = m.tupa_codigo;

  -- 2.7 Nuevos procedimientos que alimentan el enrutamiento automático
  insert into public.tupa_procedimientos (
    municipalidad_id, codigo, denominacion, descripcion,
    area_responsable_id, plazo_atencion_dias, costo, base_legal, palabras_clave, version
  )
  select
    v_muni, m.codigo, m.denominacion, m.descripcion, a.id,
    m.plazo, m.costo, m.base, m.palabras, 1
  from (values
    ('TUPA-009', 'Certificado ITSE',
     'Inspección Técnica de Seguridad en Edificaciones para establecimientos.',
     'ODCPD', 15, 85.00, 'Ley 28976 y D.S. 002-2018-PCM',
     array['itse','inspeccion tecnica','defensa civil','seguridad','riesgo','desastre','establecimiento']::text[]),
    ('TUPA-010', 'Declaración jurada de autovalúo e impuesto predial',
     'Registro y determinación del impuesto predial y arbitrios municipales.',
     'SGRD', 10, 0.00, 'TUO de la Ley de Tributación Municipal',
     array['predial','autovaluo','autoavaluo','impuesto','arbitrio','tributo','deuda','rentas']::text[]),
    ('TUPA-011', 'Fraccionamiento de deuda tributaria',
     'Solicitud de fraccionamiento o cronograma de pago de deuda tributaria.',
     'SGRC', 15, 20.00, 'TUO de la Ley de Tributación Municipal',
     array['fraccionamiento','pago','recaudacion','cronograma','deuda','no adeudo']::text[]),
    ('TUPA-012', 'Fiscalización tributaria',
     'Verificación del cumplimiento de obligaciones tributarias municipales.',
     'SGF', 20, 0.00, 'TUO de la Ley de Tributación Municipal',
     array['fiscalizacion','fiscalizador','inspectores','tributario']::text[]),
    ('TUPA-013', 'Autorización de transporte de pasajeros y carga',
     'Autorización municipal para el servicio de transporte y seguridad vial.',
     'SGTSV', 15, 60.00, 'Ley 27181 - Ley General de Transporte y Tránsito Terrestre',
     array['transporte','transito','seguridad vial','vehiculo','ruta','pasajeros','carga','licencia de conducir']::text[]),
    ('TUPA-014', 'Inscripción de nacimiento, matrimonio o defunción',
     'Registro civil de actos vitales y expedición de actas.',
     'ORC', 5, 0.00, 'Ley 26497 - Ley Orgánica del Registro Nacional de Identificación y Estado Civil',
     array['registro civil','nacimiento','matrimonio','defuncion','acta','residencia','domicilio']::text[]),
    ('TUPA-015', 'Certificado OMAPED para persona con discapacidad',
     'Registro y certificación de personas con discapacidad.',
     'OMAPED', 10, 0.00, 'Ley 29973 - Ley General de la Persona con Discapacidad',
     array['omaped','discapacidad','persona con discapacidad','certificado']::text[]),
    ('TUPA-016', 'Registro de PYMES y promoción productiva',
     'Registro y apoyo a la micro y pequeña empresa, desarrollo productivo y turismo.',
     'SGPPDPT', 12, 0.00, 'D.S. 013-2013-PRODUCE',
     array['pyme','mype','turismo','desarrollo productivo','empresa','emprendimiento']::text[]),
    ('TUPA-017', 'Recojo de residuos sólidos y control ambiental',
     'Servicio de recolección de residuos y control de contaminación ambiental.',
     'SGECA', 7, 0.00, 'Ley 27314 - Ley General de Residuos Sólidos',
     array['residuos solidos','basura','limpieza publica','ecologia','ambiental','medio ambiente','contaminacion']::text[])
  ) as m(codigo, denominacion, descripcion, area_codigo, plazo, costo, base, palabras)
  join public.areas a
    on a.municipalidad_id = v_muni
   and a.codigo = m.area_codigo
  on conflict (municipalidad_id, codigo, version) do update set
    denominacion = excluded.denominacion,
    descripcion = excluded.descripcion,
    area_responsable_id = excluded.area_responsable_id,
    plazo_atencion_dias = excluded.plazo_atencion_dias,
    costo = excluded.costo,
    base_legal = excluded.base_legal,
    palabras_clave = excluded.palabras_clave,
    activo = true,
    updated_at = now();
end;
$$;

-- ============================================================================
-- 3. CONSULTA CIUDADANA: ubicación actual + responsable + trazabilidad
-- ============================================================================

create or replace function public.fn_consultar_expediente_publico(
  p_codigo text,
  p_documento text,
  p_ubigeo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_exp record;
  v_mov record;
  v_result jsonb;
  v_responsable text;
  v_responsable_id uuid;
  v_recepcionado boolean;
begin
  select
    e.*,
    a.nombres, a.apellidos, a.razon_social,
    ar.nombre as area_actual_nombre,
    ar.siglas as area_actual_siglas,
    ar.responsable_id as area_responsable_id,
    rc.nombres as resp_nombres,
    rc.apellidos as resp_apellidos,
    rr.nombres as area_resp_nombres,
    rr.apellidos as area_resp_apellidos
  into v_exp
  from public.expedientes e
  join public.administrados a on a.id = e.administrado_id
  left join public.areas ar on ar.id = e.area_actual_id
  left join public.perfiles rc on rc.id = e.responsable_actual_id
  left join public.perfiles rr on rr.id = ar.responsable_id
  where upper(e.codigo_unico) = upper(btrim(p_codigo))
    and a.numero_documento = btrim(p_documento)
    and (
      p_ubigeo is null
      or e.municipalidad_id = (
        select m.id from public.municipalidades m where m.ubigeo = p_ubigeo limit 1
      )
    )
  limit 1;

  if v_exp.id is null then
    insert into public.consultas_publicas (codigo_consultado, exitosa)
    values (p_codigo, false);
    return jsonb_build_object('encontrado', false);
  end if;

  insert into public.consultas_publicas (expediente_id, codigo_consultado, exitosa)
  values (v_exp.id, p_codigo, true);

  v_responsable := coalesce(
    nullif(btrim(concat_ws(' ', v_exp.resp_nombres, v_exp.resp_apellidos)), ''),
    nullif(btrim(concat_ws(' ', v_exp.area_resp_nombres, v_exp.area_resp_apellidos)), '')
  );
  v_responsable_id := coalesce(v_exp.responsable_actual_id, v_exp.area_responsable_id);
  v_recepcionado := v_exp.responsable_actual_id is not null;

  select
    m.created_at, m.accion, m.comentario, m.estado_nuevo,
    ar2.nombre as area_nombre, ar2.siglas as area_siglas
  into v_mov
  from public.expediente_movimientos m
  left join public.areas ar2 on ar2.id = m.area_destino_id
  where m.expediente_id = v_exp.id
  order by m.created_at desc, m.id desc
  limit 1;

  select jsonb_build_object(
    'encontrado', true,
    'codigo', v_exp.codigo_unico,
    'estado', v_exp.estado,
    'prioridad', v_exp.prioridad,
    'tipo_tramite', v_exp.tipo_tramite,
    'asunto', v_exp.asunto,
    'area_actual', v_exp.area_actual_nombre,
    'area_actual_siglas', v_exp.area_actual_siglas,
    'area_actual_id', v_exp.area_actual_id,
    'responsable_actual', v_responsable,
    'responsable_actual_id', v_responsable_id,
    'recepcionado', v_recepcionado,
    'ultimo_movimiento', case
      when v_mov.created_at is null then null
      else jsonb_build_object(
        'fecha', v_mov.created_at,
        'accion', v_mov.accion,
        'area', v_mov.area_nombre,
        'area_siglas', v_mov.area_siglas,
        'estado', v_mov.estado_nuevo,
        'detalle', v_mov.comentario
      )
    end,
    'fecha_registro', v_exp.fecha_registro,
    'fecha_limite', v_exp.fecha_limite,
    'resumen', v_exp.resumen_ia,
    'respuesta', v_exp.respuesta,
    'numero_resolucion', v_exp.numero_resolucion,
    'ciudadano', nullif(btrim(concat_ws(' ', v_exp.nombres, v_exp.apellidos, v_exp.razon_social)), ''),
    'linea_tiempo', coalesce((
      select jsonb_agg(jsonb_build_object(
        'estado', m.estado_nuevo,
        'accion', m.accion,
        'area', ar2.nombre,
        'area_siglas', ar2.siglas,
        'fecha', m.created_at,
        'detalle', m.comentario
      ) order by m.created_at, m.id)
      from public.expediente_movimientos m
      left join public.areas ar2 on ar2.id = m.area_destino_id
      where m.expediente_id = v_exp.id
    ), '[]'::jsonb),
    'documentos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'nombre', d.nombre_archivo,
        'tipo', d.tipo,
        'fecha', d.created_at
      ) order by d.created_at)
      from public.expediente_documentos d
      where d.expediente_id = v_exp.id
        and d.visible_portal = true
        and d.tipo in ('constancia','resolucion','cargo')
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.fn_consultar_expediente_publico(text, text, text) from public;
grant execute on function public.fn_consultar_expediente_publico(text, text, text) to anon, authenticated;

-- ============================================================================
-- 4. FLUJO POR ÁREA: recepcionar / derivar / atender
-- ============================================================================

create or replace function public.fn_recepcionar_expediente(p_expediente_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_exp public.expedientes%rowtype;
  v_nombre text;
  v_mov_id bigint;
  v_nuevo_estado public.estado_expediente;
  v_comentario text;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;

  select * into v_exp from public.expedientes where id = p_expediente_id;
  if v_exp.id is null then
    raise exception 'Expediente no encontrado';
  end if;
  if not public.fn_puede_gestionar_expediente(p_expediente_id) then
    raise exception 'No tiene permiso para recepcionar este expediente';
  end if;

  select nullif(btrim(concat_ws(' ', nombres, apellidos)), '')
    into v_nombre
  from public.perfiles
  where id = auth.uid();

  v_nuevo_estado := case
    when v_exp.estado in ('registrado','validado_ia','derivado')
      then 'en_proceso'::public.estado_expediente
    else v_exp.estado
  end;
  v_comentario := format('Expediente recepcionado por %s', coalesce(v_nombre, 'usuario del área'));

  update public.expedientes
     set responsable_actual_id = coalesce(responsable_actual_id, auth.uid()),
         estado = v_nuevo_estado,
         fecha_inicio_proceso = coalesce(fecha_inicio_proceso, now())
   where id = p_expediente_id;

  select id into v_mov_id
  from public.expediente_movimientos
  where expediente_id = p_expediente_id
    and created_at >= now() - interval '10 seconds'
  order by id desc
  limit 1;

  if v_mov_id is not null and v_exp.estado is distinct from v_nuevo_estado then
    update public.expediente_movimientos
       set accion = 'recepcion',
           comentario = v_comentario,
           usuario_id = auth.uid(),
           metadata = jsonb_build_object('responsable_id', auth.uid(), 'responsable', v_nombre)
     where id = v_mov_id;
  else
    insert into public.expediente_movimientos (
      expediente_id, municipalidad_id, estado_anterior, estado_nuevo,
      area_origen_id, area_destino_id, usuario_id, accion, comentario, metadata
    ) values (
      v_exp.id, v_exp.municipalidad_id, v_exp.estado, v_nuevo_estado,
      v_exp.area_actual_id, v_exp.area_actual_id, auth.uid(), 'recepcion', v_comentario,
      jsonb_build_object('responsable_id', auth.uid(), 'responsable', v_nombre)
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'estado', v_nuevo_estado,
    'responsable', v_nombre
  );
end;
$$;

create or replace function public.fn_derivar_expediente(
  p_expediente_id uuid,
  p_area_destino_id uuid,
  p_comentario text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_exp public.expedientes%rowtype;
  v_area public.areas%rowtype;
  v_mov_id bigint;
  v_comentario text;
  v_nombre text;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;

  select * into v_exp from public.expedientes where id = p_expediente_id;
  if v_exp.id is null then
    raise exception 'Expediente no encontrado';
  end if;
  if not public.fn_puede_gestionar_expediente(p_expediente_id) then
    raise exception 'No tiene permiso para derivar este expediente';
  end if;

  select * into v_area
  from public.areas
  where id = p_area_destino_id
    and municipalidad_id = v_exp.municipalidad_id
    and activo = true;
  if v_area.id is null then
    raise exception 'Área destino no válida';
  end if;

  select nullif(btrim(concat_ws(' ', nombres, apellidos)), '')
    into v_nombre
  from public.perfiles
  where id = auth.uid();

  v_comentario := nullif(btrim(coalesce(p_comentario, '')), '');
  if v_comentario is null then
    v_comentario := format('Derivado a %s por %s', v_area.nombre, coalesce(v_nombre, 'usuario del área'));
  end if;

  update public.expedientes
     set area_actual_id = v_area.id,
         responsable_actual_id = v_area.responsable_id,
         estado = 'derivado',
         fecha_derivacion = coalesce(fecha_derivacion, now()),
         observacion = v_comentario
   where id = p_expediente_id;

  select id into v_mov_id
  from public.expediente_movimientos
  where expediente_id = p_expediente_id
    and created_at >= now() - interval '10 seconds'
  order by id desc
  limit 1;

  if v_mov_id is not null then
    update public.expediente_movimientos
       set accion = 'derivacion',
           comentario = v_comentario,
           usuario_id = auth.uid(),
           metadata = jsonb_build_object(
             'area_origen_id', v_exp.area_actual_id,
             'area_destino_id', v_area.id,
             'area_destino', v_area.nombre,
             'responsable_id', v_area.responsable_id
           )
     where id = v_mov_id;
  else
    insert into public.expediente_movimientos (
      expediente_id, municipalidad_id, estado_anterior, estado_nuevo,
      area_origen_id, area_destino_id, usuario_id, accion, comentario, metadata
    ) values (
      v_exp.id, v_exp.municipalidad_id, v_exp.estado, 'derivado',
      v_exp.area_actual_id, v_area.id, auth.uid(), 'derivacion', v_comentario,
      jsonb_build_object(
        'area_origen_id', v_exp.area_actual_id,
        'area_destino_id', v_area.id,
        'area_destino', v_area.nombre,
        'responsable_id', v_area.responsable_id
      )
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'area', v_area.nombre,
    'area_id', v_area.id,
    'responsable_id', v_area.responsable_id
  );
end;
$$;

create or replace function public.fn_atender_expediente(
  p_expediente_id uuid,
  p_respuesta text,
  p_numero_resolucion text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_exp public.expedientes%rowtype;
  v_mov_id bigint;
  v_comentario text;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;

  select * into v_exp from public.expedientes where id = p_expediente_id;
  if v_exp.id is null then
    raise exception 'Expediente no encontrado';
  end if;
  if not public.fn_puede_gestionar_expediente(p_expediente_id) then
    raise exception 'No tiene permiso para atender este expediente';
  end if;
  if p_respuesta is null or btrim(p_respuesta) = '' then
    raise exception 'La respuesta o conclusión es obligatoria';
  end if;

  v_comentario := concat_ws(' · ',
    nullif(btrim(coalesce(p_numero_resolucion, '')), ''),
    btrim(p_respuesta)
  );

  update public.expedientes
     set estado = 'atendido',
         respuesta = btrim(p_respuesta),
         numero_resolucion = nullif(btrim(coalesce(p_numero_resolucion, '')), ''),
         observacion = v_comentario,
         fecha_atencion = coalesce(fecha_atencion, now()),
         responsable_actual_id = coalesce(responsable_actual_id, auth.uid())
   where id = p_expediente_id;

  select id into v_mov_id
  from public.expediente_movimientos
  where expediente_id = p_expediente_id
    and created_at >= now() - interval '10 seconds'
  order by id desc
  limit 1;

  if v_mov_id is not null and v_exp.estado is distinct from 'atendido'::public.estado_expediente then
    update public.expediente_movimientos
       set accion = 'atencion',
           comentario = v_comentario,
           usuario_id = auth.uid(),
           metadata = jsonb_build_object(
             'numero_resolucion', nullif(btrim(coalesce(p_numero_resolucion, '')), ''),
             'respuesta', btrim(p_respuesta)
           )
     where id = v_mov_id;
  else
    insert into public.expediente_movimientos (
      expediente_id, municipalidad_id, estado_anterior, estado_nuevo,
      area_origen_id, area_destino_id, usuario_id, accion, comentario, metadata
    ) values (
      v_exp.id, v_exp.municipalidad_id, v_exp.estado, 'atendido',
      v_exp.area_actual_id, v_exp.area_actual_id, auth.uid(), 'atencion', v_comentario,
      jsonb_build_object(
        'numero_resolucion', nullif(btrim(coalesce(p_numero_resolucion, '')), ''),
        'respuesta', btrim(p_respuesta)
      )
    );
  end if;

  return jsonb_build_object('ok', true, 'estado', 'atendido');
end;
$$;

revoke all on function public.fn_recepcionar_expediente(uuid) from public, anon;
revoke all on function public.fn_derivar_expediente(uuid, uuid, text) from public, anon;
revoke all on function public.fn_atender_expediente(uuid, text, text) from public, anon;

grant execute on function public.fn_recepcionar_expediente(uuid) to authenticated;
grant execute on function public.fn_derivar_expediente(uuid, uuid, text) to authenticated;
grant execute on function public.fn_atender_expediente(uuid, text, text) to authenticated;
