-- ============================================================================
-- PROYECTO : Sistema Administrativo de Trámite Documentario con IA
-- TESIS    : Optimización de procesos en Mesa de Partes - Gobiernos Locales
--            de Camaná, 2026
-- ARCHIVO  : 20261201000001_schema.sql
-- OBJETIVO : Esquema relacional, enums, triggers de negocio, correlativo de
--            expedientes, trazabilidad de tiempos y vistas KPI para tesis.
-- MOTOR    : PostgreSQL 15+ (Supabase)
-- ============================================================================

create extension if not exists pgcrypto;   -- gen_random_uuid()
create extension if not exists pg_trgm;    -- búsqueda difusa de asuntos
create extension if not exists unaccent;   -- normalización de texto

-- ============================================================================
-- 1. TIPOS ENUMERADOS
-- ============================================================================

do $$ begin
  create type public.tipo_municipalidad as enum ('provincial', 'distrital');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tipo_area as enum (
    'gerencia', 'subgerencia', 'oficina', 'secretaria', 'defensa_civil', 'otro'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.rol_usuario as enum (
    'superadmin',           -- soporte técnico / administrador del sistema
    'admin_municipal',      -- administrador de la municipalidad
    'operador_mesa_partes', -- recepciona, valida y deriva expedientes
    'jefe_area',            -- gerente/subgerente responsable de un área
    'funcionario',          -- personal que atiende expedientes
    'auditor'               -- solo lectura para control interno / tesis
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tipo_persona as enum ('natural', 'juridica');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.canal_expediente as enum ('virtual', 'presencial');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.estado_expediente as enum (
    'registrado',    -- ingresado en mesa de partes
    'validado_ia',   -- IA procesó y operador validó la sugerencia
    'derivado',      -- enviado al área responsable
    'en_proceso',    -- el área inició la atención
    'observado',     -- requiere subsanación del administrado
    'atendido',      -- atención concluida
    'archivado'      -- cierre definitivo del expediente
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.prioridad_expediente as enum ('normal', 'urgente');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.estado_ia as enum (
    'pendiente', 'procesando', 'completado', 'error', 'omitido'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tipo_documento_expediente as enum (
    'solicitud', 'anexo', 'cargo', 'resolucion', 'constancia', 'otro'
  );
exception when duplicate_object then null; end $$;

-- ============================================================================
-- 2. ESTRUCTURA ORGANIZACIONAL (multi-municipalidad)
-- ============================================================================

create table if not exists public.municipalidades (
  id              uuid primary key default gen_random_uuid(),
  ubigeo          varchar(6)  not null unique,
  nombre          text        not null,
  tipo            public.tipo_municipalidad not null default 'provincial',
  provincia       text,
  departamento    text        not null default 'Arequipa',
  ruc             varchar(11),
  direccion       text,
  telefono        text,
  email_contacto  text,
  zona_horaria    text        not null default 'America/Lima',
  logo_url        text,
  activo          boolean     not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.municipalidades is
  'Entidad municipal (provincial o distrital). Permite despliegue multi-tenant para Camaná y sus distritos.';

create table if not exists public.areas (
  id               uuid primary key default gen_random_uuid(),
  municipalidad_id uuid not null references public.municipalidades(id) on delete cascade,
  parent_id        uuid references public.areas(id) on delete set null,
  codigo           text not null,          -- GDU, SAT, SG, MP...
  nombre           text not null,
  tipo             public.tipo_area not null default 'oficina',
  siglas           text,
  email            text,
  telefono         text,
  responsable_id   uuid,                   -- FK a perfiles (se agrega después)
  activo           boolean not null default true,
  orden            smallint not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (municipalidad_id, codigo)
);

create index if not exists idx_areas_muni on public.areas (municipalidad_id) where activo;

-- ============================================================================
-- 3. USUARIOS / PERFILES (vinculados a auth.users de Supabase)
-- ============================================================================

create table if not exists public.perfiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  municipalidad_id uuid references public.municipalidades(id) on delete cascade,
  area_id          uuid references public.areas(id) on delete set null,
  rol              public.rol_usuario not null default 'funcionario',
  nombres          text not null,
  apellidos        text,
  dni              char(8),
  cargo            text,
  telefono         text,
  activo           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (municipalidad_id, dni)
);

alter table public.areas
  drop constraint if exists fk_areas_responsable;
alter table public.areas
  add constraint fk_areas_responsable
  foreign key (responsable_id) references public.perfiles(id) on delete set null;

create index if not exists idx_perfiles_muni_area on public.perfiles (municipalidad_id, area_id);

-- ============================================================================
-- 4. ADMINISTRADOS (DNI / RUC)
-- ============================================================================

create table if not exists public.administrados (
  id               uuid primary key default gen_random_uuid(),
  municipalidad_id uuid not null references public.municipalidades(id) on delete cascade,
  tipo_persona     public.tipo_persona not null default 'natural',
  numero_documento varchar(11) not null,   -- DNI (8) / RUC (11) / CE
  nombres          text,
  apellidos        text,
  razon_social     text,
  email            text,
  telefono         text,
  direccion        text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (municipalidad_id, numero_documento)
);

create index if not exists idx_administrados_doc on public.administrados (numero_documento);

-- ============================================================================
-- 5. CATÁLOGO TUPA
-- ============================================================================

create table if not exists public.tupa_procedimientos (
  id                  uuid primary key default gen_random_uuid(),
  municipalidad_id    uuid not null references public.municipalidades(id) on delete cascade,
  codigo              text not null,             -- TUPA-001
  denominacion        text not null,
  descripcion         text,
  area_responsable_id uuid references public.areas(id) on delete set null,
  plazo_atencion_dias integer not null default 15 check (plazo_atencion_dias >= 0),
  costo               numeric(10,2) not null default 0,
  silencio_administrativo text,
  base_legal          text,
  palabras_clave      text[] not null default '{}', -- apoyo para el enrutamiento IA
  version             integer not null default 1,
  vigente_desde       date not null default current_date,
  vigente_hasta       date,
  activo              boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (municipalidad_id, codigo, version)
);

create index if not exists idx_tupa_area on public.tupa_procedimientos (area_responsable_id);

create table if not exists public.tupa_requisitos (
  id               uuid primary key default gen_random_uuid(),
  tupa_id          uuid not null references public.tupa_procedimientos(id) on delete cascade,
  orden            smallint not null default 1,
  descripcion      text not null,
  obligatorio      boolean not null default true,
  tipo_documento   text,          -- DNI, RUC, plano, recibo, etc.
  validable_por_ia boolean not null default true,
  created_at       timestamptz not null default now(),
  unique (tupa_id, orden)
);

create index if not exists idx_tupa_req on public.tupa_requisitos (tupa_id, orden);

-- ============================================================================
-- 6. CORRELATIVO DE EXPEDIENTES (seguro ante concurrencia)
-- ============================================================================

create table if not exists public.correlativos (
  municipalidad_id uuid not null references public.municipalidades(id) on delete cascade,
  anio             smallint not null,
  ultimo_numero    bigint not null default 0,
  primary key (municipalidad_id, anio)
);

-- ============================================================================
-- 7. EXPEDIENTES (núcleo del sistema)
-- ============================================================================

create table if not exists public.expedientes (
  id                     uuid primary key default gen_random_uuid(),
  municipalidad_id       uuid not null references public.municipalidades(id) on delete cascade,
  codigo_unico           text not null,            -- EXP-2026-00001
  numero_secuencial      bigint not null,
  anio                   smallint not null,
  administrado_id        uuid not null references public.administrados(id) on delete restrict,
  tupa_id                uuid references public.tupa_procedimientos(id) on delete set null,
  tipo_tramite           text not null,            -- snapshot del TUPA al momento del registro
  asunto                 text not null,
  descripcion            text,
  folios                 integer not null default 1 check (folios > 0),
  canal                  public.canal_expediente not null default 'virtual',

  estado                 public.estado_expediente not null default 'registrado',
  prioridad              public.prioridad_expediente not null default 'normal',

  -- Resultado de la IA (pre-evaluación)
  area_actual_id         uuid references public.areas(id) on delete set null,
  area_sugerida_ia_id    uuid references public.areas(id) on delete set null,
  ia_confianza_area      numeric(5,2) check (ia_confianza_area between 0 and 100),
  prioridad_sugerida_ia  public.prioridad_expediente,
  resumen_ia             text,
  ia_estado              public.estado_ia not null default 'pendiente',
  ia_modelo              text,
  ia_requisitos_completos boolean,
  ia_confianza_requisitos numeric(5,2) check (ia_confianza_requisitos between 0 and 100),

  observacion            text,
  registrado_por         uuid references public.perfiles(id) on delete set null,

  -- Marcas de tiempo para la contrastación de hipótesis (tesis)
  fecha_registro         timestamptz not null default now(),
  fecha_validacion       timestamptz,
  fecha_derivacion       timestamptz,
  fecha_inicio_proceso   timestamptz,
  fecha_atencion         timestamptz,
  fecha_archivo          timestamptz,
  fecha_limite           timestamptz,             -- SLA calculado desde el TUPA

  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),

  unique (municipalidad_id, codigo_unico),
  unique (municipalidad_id, anio, numero_secuencial)
);

comment on column public.expedientes.codigo_unico is
  'Código único generado automáticamente: EXP-{año}-{secuencial 5 dígitos}.';
comment on column public.expedientes.fecha_limite is
  'Fecha límite (SLA) = fecha_registro + plazo_atencion_dias del TUPA.';

create index if not exists idx_expedientes_muni_estado on public.expedientes (municipalidad_id, estado);
create index if not exists idx_expedientes_area          on public.expedientes (area_actual_id);
create index if not exists idx_expedientes_administrado  on public.expedientes (administrado_id);
create index if not exists idx_expedientes_fecha         on public.expedientes (municipalidad_id, fecha_registro desc);
create index if not exists idx_expedientes_prioridad     on public.expedientes (municipalidad_id, prioridad) where estado not in ('atendido','archivado');
create index if not exists idx_expedientes_asunto_trgm   on public.expedientes using gin (asunto gin_trgm_ops);

-- ============================================================================
-- 8. DOCUMENTOS DEL EXPEDIENTE (Supabase Storage + PDF)
-- ============================================================================

create table if not exists public.expediente_documentos (
  id               uuid primary key default gen_random_uuid(),
  expediente_id    uuid not null references public.expedientes(id) on delete cascade,
  municipalidad_id uuid not null references public.municipalidades(id) on delete cascade,
  tipo             public.tipo_documento_expediente not null default 'solicitud',
  nombre_archivo   text not null,
  storage_path     text not null,          -- {municipalidad_id}/{expediente_id}/{uuid}.pdf
  mime_type        text not null default 'application/pdf',
  tamano_bytes     bigint,
  paginas          integer,
  hash_sha256      text,
  texto_extraido   text,                   -- caché del texto del PDF / OCR
  ocr_usado        boolean not null default false,
  es_principal     boolean not null default false,
  visible_portal   boolean not null default false, -- constancias/resoluciones descargables
  generado_por_ia  boolean not null default false,
  subido_por       uuid references public.perfiles(id) on delete set null,
  created_at       timestamptz not null default now()
);

create index if not exists idx_documentos_expediente on public.expediente_documentos (expediente_id);
create unique index if not exists uq_documento_principal
  on public.expediente_documentos (expediente_id) where es_principal;

-- ============================================================================
-- 9. TRAZABILIDAD / MOVIMIENTOS (fuente de los KPI de tiempo)
-- ============================================================================

create table if not exists public.expediente_movimientos (
  id               bigserial primary key,
  expediente_id    uuid not null references public.expedientes(id) on delete cascade,
  municipalidad_id uuid not null references public.municipalidades(id) on delete cascade,
  estado_anterior  public.estado_expediente,
  estado_nuevo     public.estado_expediente not null,
  area_origen_id   uuid references public.areas(id) on delete set null,
  area_destino_id  uuid references public.areas(id) on delete set null,
  usuario_id       uuid references public.perfiles(id) on delete set null,
  accion           text not null default 'cambio_estado', -- registro|validacion_ia|derivacion|observacion|atencion|archivo
  comentario       text,
  metadata         jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now()
);

create index if not exists idx_movimientos_expediente on public.expediente_movimientos (expediente_id, created_at);
create index if not exists idx_movimientos_area       on public.expediente_movimientos (area_destino_id, created_at);
create index if not exists idx_movimientos_muni_fecha on public.expediente_movimientos (municipalidad_id, created_at);

-- ============================================================================
-- 10. CHECKLIST DE REQUISITOS POR EXPEDIENTE (validación IA + operador)
-- ============================================================================

create table if not exists public.expediente_requisitos (
  id                     uuid primary key default gen_random_uuid(),
  expediente_id          uuid not null references public.expedientes(id) on delete cascade,
  municipalidad_id       uuid not null references public.municipalidades(id) on delete cascade,
  requisito_id           uuid references public.tupa_requisitos(id) on delete set null,
  descripcion            text not null,
  obligatorio            boolean not null default true,
  cumple                 boolean,               -- null = no evaluado
  verificado_por_ia      boolean not null default false,
  confianza              numeric(5,2) check (confianza between 0 and 100),
  evidencia              text,                  -- cita textual / página del PDF
  corregido_por_usuario  boolean not null default false,
  verificado_por         uuid references public.perfiles(id) on delete set null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index if not exists idx_exp_requisitos on public.expediente_requisitos (expediente_id);

-- ============================================================================
-- 11. LOGS DE IA (auditoría técnica + costos + latencia)
-- ============================================================================

create table if not exists public.ia_analisis (
  id                    uuid primary key default gen_random_uuid(),
  municipalidad_id      uuid not null references public.municipalidades(id) on delete cascade,
  expediente_id         uuid references public.expedientes(id) on delete cascade,
  documento_id          uuid references public.expediente_documentos(id) on delete set null,
  tipo_analisis         text not null default 'validacion_completa',
                        -- resumen | enrutamiento | requisitos | prioridad | validacion_completa
  proveedor             text not null default 'google' check (proveedor in ('google','openai','otro')),
  modelo                text not null,
  prompt_version        text not null default 'v1',
  estado                public.estado_ia not null default 'pendiente',

  latencia_ms           integer,
  tokens_entrada        integer,
  tokens_salida         integer,
  costo_estimado_usd    numeric(10,6),

  respuesta_raw         jsonb,               -- respuesta completa del LLM (trazabilidad)
  resumen               text,
  area_sugerida_id      uuid references public.areas(id) on delete set null,
  confianza_area        numeric(5,2),
  prioridad_sugerida    public.prioridad_expediente,
  confianza_prioridad   numeric(5,2),
  requisitos_completos  boolean,
  requisitos_faltantes  jsonb not null default '[]'::jsonb,
  error_mensaje         text,
  created_at            timestamptz not null default now()
);

create index if not exists idx_ia_analisis_expediente on public.ia_analisis (expediente_id, created_at desc);
create index if not exists idx_ia_analisis_muni       on public.ia_analisis (municipalidad_id, created_at desc);

-- Feedback humano sobre la sugerencia de la IA -> tasa de acierto (tesis)
create table if not exists public.ia_feedback (
  id               uuid primary key default gen_random_uuid(),
  municipalidad_id uuid not null references public.municipalidades(id) on delete cascade,
  analisis_id      uuid references public.ia_analisis(id) on delete set null,
  expediente_id    uuid not null references public.expedientes(id) on delete cascade,
  campo            text not null check (campo in ('area','prioridad','resumen','requisitos')),
  valor_sugerido   text,
  valor_aceptado   text,
  aceptado         boolean not null,
  motivo_correccion text,
  usuario_id       uuid references public.perfiles(id) on delete set null,
  created_at       timestamptz not null default now()
);

create index if not exists idx_ia_feedback_analisis on public.ia_feedback (analisis_id);
create index if not exists idx_ia_feedback_muni     on public.ia_feedback (municipalidad_id, created_at);

-- ============================================================================
-- 12. CONFIGURACIÓN DE IA POR MUNICIPALIDAD
-- ============================================================================

create table if not exists public.configuracion_ia (
  municipalidad_id        uuid primary key references public.municipalidades(id) on delete cascade,
  proveedor               text not null default 'google' check (proveedor in ('google','openai')),
  modelo                  text not null default 'gemini-2.0-flash',
  prompt_version          text not null default 'v1',
  umbral_confianza_area   numeric(5,2) not null default 75,
  umbral_confianza_req    numeric(5,2) not null default 70,
  max_tokens              integer not null default 1024,
  temperatura             numeric(3,2) not null default 0.20,
  activo                  boolean not null default true,
  updated_at              timestamptz not null default now()
);

-- ============================================================================
-- 13. NOTIFICACIONES, CONSULTAS PÚBLICAS Y AUDITORÍA
-- ============================================================================

create table if not exists public.notificaciones (
  id               uuid primary key default gen_random_uuid(),
  municipalidad_id uuid not null references public.municipalidades(id) on delete cascade,
  destinatario_id  uuid not null references public.perfiles(id) on delete cascade,
  expediente_id    uuid references public.expedientes(id) on delete cascade,
  tipo             text not null default 'info',
  titulo           text not null,
  mensaje          text,
  leida            boolean not null default false,
  created_at       timestamptz not null default now()
);

create index if not exists idx_notificaciones_dest on public.notificaciones (destinatario_id, leida);

create table if not exists public.consultas_publicas (
  id                      bigserial primary key,
  expediente_id           uuid references public.expedientes(id) on delete set null,
  codigo_consultado       text not null,
  documento_consultado_hash text,          -- nunca se guarda el DNI/RUC en claro
  exitosa                 boolean not null default false,
  ip_hash                 text,
  user_agent              text,
  created_at              timestamptz not null default now()
);

create index if not exists idx_consultas_publicas_fecha on public.consultas_publicas (created_at desc);

create table if not exists public.auditoria (
  id               bigserial primary key,
  municipalidad_id uuid,
  usuario_id       uuid,
  tabla            text not null,
  registro_id      uuid,
  accion           text not null,
  datos_antes      jsonb,
  datos_despues    jsonb,
  ip               inet,
  created_at       timestamptz not null default now()
);

create index if not exists idx_auditoria_tabla on public.auditoria (tabla, created_at desc);

-- ============================================================================
-- 14. FUNCIONES DE NEGOCIO
-- ============================================================================

-- 14.1 updated_at automático -------------------------------------------------
create or replace function public.fn_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'municipalidades','areas','perfiles','administrados',
    'tupa_procedimientos','expedientes','expediente_requisitos','configuracion_ia'
  ]
  loop
    execute format('drop trigger if exists trg_touch_%1$s on public.%1$s', t);
    execute format(
      'create trigger trg_touch_%1$s before update on public.%1$s
       for each row execute function public.fn_touch_updated_at()', t);
  end loop;
end;
$$;

-- 14.2 Correlativo atómico por municipalidad y año ---------------------------
create or replace function public.fn_siguiente_correlativo(
  p_municipalidad_id uuid,
  p_anio smallint
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_num bigint;
begin
  insert into public.correlativos (municipalidad_id, anio, ultimo_numero)
  values (p_municipalidad_id, p_anio, 1)
  on conflict (municipalidad_id, anio)
  do update set ultimo_numero = public.correlativos.ultimo_numero + 1
  returning ultimo_numero into v_num;

  return v_num;
end;
$$;

-- 14.3 BEFORE INSERT expedientes: código único + SLA ------------------------
create or replace function public.fn_expediente_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_anio smallint;
  v_num  bigint;
  v_dias integer;
begin
  v_anio := coalesce(
    new.anio,
    extract(year from coalesce(new.fecha_registro, now()))::smallint
  );
  new.anio := v_anio;

  if new.codigo_unico is null or btrim(new.codigo_unico) = '' then
    v_num := public.fn_siguiente_correlativo(new.municipalidad_id, v_anio);
    new.numero_secuencial := v_num;
    new.codigo_unico := 'EXP-' || v_anio::text || '-' || lpad(v_num::text, 5, '0');
  end if;

  new.fecha_registro := coalesce(new.fecha_registro, now());

  if new.fecha_limite is null and new.tupa_id is not null then
    select t.plazo_atencion_dias into v_dias
    from public.tupa_procedimientos t
    where t.id = new.tupa_id;

    if v_dias is not null then
      new.fecha_limite := new.fecha_registro + make_interval(days => v_dias);
    end if;
  end if;

  return new;
end;
$$;

-- 14.4 Validación de consistencia multi-municipalidad ------------------------
create or replace function public.fn_expediente_validar_muni()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.administrados a
    where a.id = new.administrado_id
      and a.municipalidad_id = new.municipalidad_id
  ) then
    raise exception 'El administrado no pertenece a la municipalidad del expediente';
  end if;

  if new.tupa_id is not null and not exists (
    select 1 from public.tupa_procedimientos t
    where t.id = new.tupa_id
      and t.municipalidad_id = new.municipalidad_id
  ) then
    raise exception 'El procedimiento TUPA no pertenece a la municipalidad del expediente';
  end if;

  if new.area_actual_id is not null and not exists (
    select 1 from public.areas ar
    where ar.id = new.area_actual_id
      and ar.municipalidad_id = new.municipalidad_id
  ) then
    raise exception 'El área actual no pertenece a la municipalidad del expediente';
  end if;

  if new.area_sugerida_ia_id is not null and not exists (
    select 1 from public.areas ar
    where ar.id = new.area_sugerida_ia_id
      and ar.municipalidad_id = new.municipalidad_id
  ) then
    raise exception 'El área sugerida por la IA no pertenece a la municipalidad del expediente';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_expediente_validar_muni on public.expedientes;
create trigger trg_expediente_validar_muni
  before insert or update on public.expedientes
  for each row execute function public.fn_expediente_validar_muni();

-- 14.5 BEFORE UPDATE expedientes: marcas de tiempo por estado ---------------
create or replace function public.fn_expediente_before_update()
returns trigger
language plpgsql
as $$
begin
  if new.estado is distinct from old.estado then
    case new.estado
      when 'validado_ia'   then new.fecha_validacion     := coalesce(new.fecha_validacion, now());
      when 'derivado'      then new.fecha_derivacion     := coalesce(new.fecha_derivacion, now());
      when 'en_proceso'    then new.fecha_inicio_proceso := coalesce(new.fecha_inicio_proceso, now());
      when 'atendido'      then new.fecha_atencion       := coalesce(new.fecha_atencion, now());
      when 'archivado'     then new.fecha_archivo        := coalesce(new.fecha_archivo, now());
      else null;
    end case;
  end if;
  return new;
end;
$$;

-- 14.6 AFTER INSERT/UPDATE: bitácora de movimientos + feedback automático ---
create or replace function public.fn_expediente_after_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_accion text;
begin
  if tg_op = 'INSERT' then
    insert into public.expediente_movimientos (
      expediente_id, municipalidad_id, estado_anterior, estado_nuevo,
      area_origen_id, area_destino_id, usuario_id, accion, comentario
    ) values (
      new.id, new.municipalidad_id, null, new.estado,
      null, new.area_actual_id, coalesce(new.registrado_por, auth.uid()),
      'registro', 'Expediente registrado en mesa de partes'
    );
    return new;
  end if;

  if new.estado is distinct from old.estado then
    v_accion := 'cambio_estado';
  elsif new.area_actual_id is distinct from old.area_actual_id then
    v_accion := 'derivacion';
  else
    return new;
  end if;

  insert into public.expediente_movimientos (
    expediente_id, municipalidad_id, estado_anterior, estado_nuevo,
    area_origen_id, area_destino_id, usuario_id, accion, comentario
  ) values (
    new.id, new.municipalidad_id, old.estado, new.estado,
    old.area_actual_id, new.area_actual_id, auth.uid(),
    v_accion, new.observacion
  );

  -- Registro automático de acierto de enrutamiento IA
  if new.area_actual_id is distinct from old.area_actual_id
     and new.area_sugerida_ia_id is not null then
    insert into public.ia_feedback (
      municipalidad_id, expediente_id, campo,
      valor_sugerido, valor_aceptado, aceptado, usuario_id
    ) values (
      new.municipalidad_id, new.id, 'area',
      new.area_sugerida_ia_id::text, new.area_actual_id::text,
      new.area_actual_id = new.area_sugerida_ia_id, auth.uid()
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_expediente_bi on public.expedientes;
create trigger trg_expediente_bi
  before insert on public.expedientes
  for each row execute function public.fn_expediente_before_insert();

drop trigger if exists trg_expediente_bu on public.expedientes;
create trigger trg_expediente_bu
  before update on public.expedientes
  for each row execute function public.fn_expediente_before_update();

drop trigger if exists trg_expediente_aiu on public.expedientes;
create trigger trg_expediente_aiu
  after insert or update on public.expedientes
  for each row execute function public.fn_expediente_after_change();

-- 14.7 Completar municipalidad_id desde el expediente ----------------------
create or replace function public.fn_set_muni_desde_expediente()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.municipalidad_id is null then
    select e.municipalidad_id into new.municipalidad_id
    from public.expedientes e
    where e.id = new.expediente_id;
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'expediente_documentos','expediente_movimientos',
    'expediente_requisitos','ia_analisis','ia_feedback'
  ]
  loop
    execute format('drop trigger if exists trg_muni_%1$s on public.%1$s', t);
    execute format(
      'create trigger trg_muni_%1$s before insert on public.%1$s
       for each row execute function public.fn_set_muni_desde_expediente()', t);
  end loop;
end;
$$;

-- 14.8 Protección de campos sensibles en perfiles ---------------------------
create or replace function public.fn_perfil_before_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_es_admin boolean;
begin
  if auth.uid() is null then
    return new; -- service_role / migraciones
  end if;

  select coalesce(bool_or(rol in ('superadmin','admin_municipal')), false)
  into v_es_admin
  from public.perfiles
  where id = auth.uid() and activo;

  if not v_es_admin then
    new.rol              := old.rol;
    new.municipalidad_id := old.municipalidad_id;
    new.activo           := old.activo;
    new.dni              := old.dni;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_perfil_bu on public.perfiles;
create trigger trg_perfil_bu
  before update on public.perfiles
  for each row execute function public.fn_perfil_before_update();

-- 14.9 Auditoría genérica ----------------------------------------------------
create or replace function public.fn_auditar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old jsonb;
  v_new jsonb;
begin
  if tg_op = 'DELETE' then v_old := to_jsonb(old); else v_new := to_jsonb(new); end if;
  if tg_op = 'UPDATE' then v_old := to_jsonb(old); end if;

  insert into public.auditoria (
    municipalidad_id, usuario_id, tabla, registro_id, accion, datos_antes, datos_despues
  ) values (
    coalesce((v_new->>'municipalidad_id')::uuid, (v_old->>'municipalidad_id')::uuid),
    auth.uid(),
    tg_table_name,
    coalesce((v_new->>'id')::uuid, (v_old->>'id')::uuid),
    tg_op,
    v_old,
    v_new
  );
  return null;
end;
$$;

drop trigger if exists trg_auditoria_expedientes on public.expedientes;
create trigger trg_auditoria_expedientes
  after insert or update or delete on public.expedientes
  for each row execute function public.fn_auditar();

-- ============================================================================
-- 15. CONSULTA PÚBLICA SEGURA (RPC para el portal ciudadano)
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
  v_result jsonb;
begin
  select
    e.*,
    a.nombres, a.apellidos, a.razon_social,
    ar.nombre as area_actual_nombre
  into v_exp
  from public.expedientes e
  join public.administrados a on a.id = e.administrado_id
  left join public.areas ar on ar.id = e.area_actual_id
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

  select jsonb_build_object(
    'encontrado', true,
    'codigo', v_exp.codigo_unico,
    'estado', v_exp.estado,
    'prioridad', v_exp.prioridad,
    'tipo_tramite', v_exp.tipo_tramite,
    'asunto', v_exp.asunto,
    'area_actual', v_exp.area_actual_nombre,
    'fecha_registro', v_exp.fecha_registro,
    'fecha_limite', v_exp.fecha_limite,
    'resumen', v_exp.resumen_ia,
    'ciudadano', nullif(btrim(concat_ws(' ', v_exp.nombres, v_exp.apellidos, v_exp.razon_social)), ''),
    'linea_tiempo', coalesce((
      select jsonb_agg(jsonb_build_object(
        'estado', m.estado_nuevo,
        'area', ar2.nombre,
        'fecha', m.created_at,
        'detalle', m.comentario
      ) order by m.created_at)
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
-- 16. VISTAS KPI PARA LA CONTRASTACIÓN DE HIPÓTESIS (TESIS)
-- ============================================================================

-- 16.1 Tiempos por expediente (minutos) -------------------------------------
create or replace view public.vw_kpi_tiempos_expediente
with (security_invoker = true) as
select
  e.id,
  e.municipalidad_id,
  e.codigo_unico,
  e.estado,
  e.prioridad,
  e.canal,
  e.tupa_id,
  e.area_actual_id,
  e.area_sugerida_ia_id,
  e.registrado_por,
  e.fecha_registro,
  e.fecha_validacion,
  e.fecha_derivacion,
  e.fecha_atencion,
  e.fecha_limite,
  round(extract(epoch from (e.fecha_validacion - e.fecha_registro)) / 60.0, 2)              as min_recepcion,
  round(extract(epoch from (e.fecha_derivacion - coalesce(e.fecha_validacion, e.fecha_registro))) / 60.0, 2) as min_derivacion,
  round(extract(epoch from (e.fecha_inicio_proceso - e.fecha_derivacion)) / 60.0, 2)        as min_asignacion,
  round(extract(epoch from (e.fecha_atencion - e.fecha_derivacion)) / 60.0, 2)              as min_atencion,
  round(extract(epoch from (coalesce(e.fecha_atencion, e.fecha_archivo, now()) - e.fecha_registro)) / 60.0, 2) as min_total,
  case
    when e.fecha_limite is null then null
    when e.estado in ('atendido','archivado')
      then coalesce(e.fecha_atencion, e.fecha_archivo) <= e.fecha_limite
    else now() <= e.fecha_limite
  end as dentro_sla
from public.expedientes e;

-- 16.2 Embudo por estado ----------------------------------------------------
create or replace view public.vw_kpi_embudo_estado
with (security_invoker = true) as
select
  e.municipalidad_id,
  e.estado,
  count(*) as total,
  round(avg(extract(epoch from (now() - e.fecha_registro)) / 3600.0)::numeric, 2) as horas_promedio_desde_registro
from public.expedientes e
group by e.municipalidad_id, e.estado;

-- 16.3 Volumen diario (serie de tiempo, día calendario en hora de Lima) ----
create or replace view public.vw_kpi_volumen_diario
with (security_invoker = true) as
select
  e.municipalidad_id,
  (e.fecha_registro at time zone 'America/Lima')::date as dia,
  e.canal,
  count(*) as total,
  count(*) filter (where e.prioridad = 'urgente') as urgentes
from public.expedientes e
group by e.municipalidad_id, (e.fecha_registro at time zone 'America/Lima')::date, e.canal;

-- 16.4 Tasa de acierto de la IA por campo y mes -----------------------------
create or replace view public.vw_kpi_acierto_ia
with (security_invoker = true) as
select
  f.municipalidad_id,
  date_trunc('month', f.created_at at time zone 'America/Lima')::date as periodo,
  f.campo,
  count(*) as total_sugerencias,
  count(*) filter (where f.aceptado) as aceptadas,
  round(100.0 * count(*) filter (where f.aceptado) / nullif(count(*), 0), 2) as tasa_acierto_pct
from public.ia_feedback f
group by f.municipalidad_id, date_trunc('month', f.created_at at time zone 'America/Lima')::date, f.campo;

-- 16.5 Tiempo promedio por etapa del flujo ----------------------------------
create or replace view public.vw_kpi_tiempo_por_etapa
with (security_invoker = true) as
with pasos as (
  select
    m.municipalidad_id,
    m.expediente_id,
    m.estado_nuevo,
    m.created_at,
    lead(m.created_at) over (partition by m.expediente_id order by m.created_at) as siguiente
  from public.expediente_movimientos m
)
select
  p.municipalidad_id,
  p.estado_nuevo as etapa,
  count(*) as transiciones,
  round(avg(extract(epoch from (p.siguiente - p.created_at)) / 3600.0)::numeric, 2) as horas_promedio
from pasos p
where p.siguiente is not null
group by p.municipalidad_id, p.estado_nuevo;

-- 16.6 Cuellos de botella por área ------------------------------------------
create or replace view public.vw_kpi_cuellos_botella
with (security_invoker = true) as
with pasos as (
  select
    m.municipalidad_id,
    m.expediente_id,
    m.area_destino_id,
    m.created_at,
    lead(m.created_at) over (partition by m.expediente_id order by m.created_at) as siguiente
  from public.expediente_movimientos m
  where m.area_destino_id is not null
)
select
  p.municipalidad_id,
  p.area_destino_id,
  a.nombre as area,
  count(*) as expedientes,
  round(avg(extract(epoch from (p.siguiente - p.created_at)) / 3600.0)::numeric, 2) as horas_promedio_permanencia,
  round(
    percentile_cont(0.5) within group (
      order by (extract(epoch from (p.siguiente - p.created_at)) / 3600.0)::double precision
    )::numeric, 2
  ) as mediana_horas
from pasos p
join public.areas a on a.id = p.area_destino_id
where p.siguiente is not null
group by p.municipalidad_id, p.area_destino_id, a.nombre;

-- 16.7 Resumen general para el dashboard ------------------------------------
create or replace view public.vw_kpi_resumen_municipalidad
with (security_invoker = true) as
select
  e.municipalidad_id,
  count(*) as total_expedientes,
  count(*) filter (where e.estado not in ('atendido','archivado')) as en_tramite,
  count(*) filter (where e.estado = 'atendido') as atendidos,
  count(*) filter (where e.estado = 'archivado') as archivados,
  count(*) filter (where e.prioridad = 'urgente' and e.estado not in ('atendido','archivado')) as urgentes_pendientes,
  count(*) filter (where e.fecha_limite is not null and now() > e.fecha_limite and e.estado not in ('atendido','archivado')) as vencidos,
  round(avg(extract(epoch from (coalesce(e.fecha_atencion, now()) - e.fecha_registro)) / 3600.0)::numeric, 2) as horas_promedio_total
from public.expedientes e
group by e.municipalidad_id;
