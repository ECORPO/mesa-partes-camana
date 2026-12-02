-- ============================================================================
-- ARCHIVO : 20261201000002_rls.sql
-- OBJETIVO: Seguridad a nivel de fila (RLS), funciones de contexto y políticas
--           de Storage para el bucket privado de expedientes.
-- ============================================================================

-- ============================================================================
-- 1. HELPERS DE CONTEXTO (SECURITY DEFINER para evitar recursión en RLS)
-- ============================================================================

create or replace function public.fn_mi_municipalidad()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select municipalidad_id
  from public.perfiles
  where id = auth.uid() and activo = true
  limit 1;
$$;

create or replace function public.fn_mi_area()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select area_id
  from public.perfiles
  where id = auth.uid() and activo = true
  limit 1;
$$;

create or replace function public.fn_mi_rol()
returns public.rol_usuario
language sql
stable
security definer
set search_path = public
as $$
  select rol
  from public.perfiles
  where id = auth.uid() and activo = true
  limit 1;
$$;

create or replace function public.fn_es_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select rol in ('superadmin','admin_municipal')
     from public.perfiles
     where id = auth.uid() and activo = true
     limit 1),
    false
  );
$$;

create or replace function public.fn_es_operador()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select rol in ('superadmin','admin_municipal','operador_mesa_partes')
     from public.perfiles
     where id = auth.uid() and activo = true
     limit 1),
    false
  );
$$;

-- Visibilidad de un expediente según rol y área
create or replace function public.fn_puede_ver_expediente(p_expediente_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.expedientes e
    where e.id = p_expediente_id
      and e.municipalidad_id = public.fn_mi_municipalidad()
      and (
        public.fn_es_operador()
        or e.area_actual_id = public.fn_mi_area()
        or e.registrado_por = auth.uid()
        or exists (
          select 1 from public.expediente_movimientos m
          where m.expediente_id = e.id
            and m.area_destino_id = public.fn_mi_area()
        )
      )
  );
$$;

-- Gestión (escritura operativa) de un expediente
create or replace function public.fn_puede_gestionar_expediente(p_expediente_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.expedientes e
    where e.id = p_expediente_id
      and e.municipalidad_id = public.fn_mi_municipalidad()
      and (
        public.fn_es_operador()
        or e.area_actual_id = public.fn_mi_area()
      )
  );
$$;

create or replace function public.fn_es_uuid(p_texto text)
returns boolean
language sql
immutable
as $$
  select p_texto ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$$;

revoke all on function public.fn_mi_municipalidad() from public;
revoke all on function public.fn_mi_area() from public;
revoke all on function public.fn_mi_rol() from public;
revoke all on function public.fn_es_admin() from public;
revoke all on function public.fn_es_operador() from public;
revoke all on function public.fn_puede_ver_expediente(uuid) from public;
revoke all on function public.fn_puede_gestionar_expediente(uuid) from public;

grant execute on function public.fn_mi_municipalidad() to anon, authenticated;
grant execute on function public.fn_mi_area() to authenticated;
grant execute on function public.fn_mi_rol() to authenticated;
grant execute on function public.fn_es_admin() to authenticated;
grant execute on function public.fn_es_operador() to authenticated;
grant execute on function public.fn_puede_ver_expediente(uuid) to authenticated;
grant execute on function public.fn_puede_gestionar_expediente(uuid) to authenticated;

-- ============================================================================
-- 2. HABILITAR RLS EN TODAS LAS TABLAS
-- ============================================================================

alter table public.municipalidades        enable row level security;
alter table public.areas                  enable row level security;
alter table public.perfiles               enable row level security;
alter table public.administrados          enable row level security;
alter table public.tupa_procedimientos    enable row level security;
alter table public.tupa_requisitos        enable row level security;
alter table public.correlativos           enable row level security;
alter table public.expedientes            enable row level security;
alter table public.expediente_documentos  enable row level security;
alter table public.expediente_movimientos enable row level security;
alter table public.expediente_requisitos  enable row level security;
alter table public.ia_analisis            enable row level security;
alter table public.ia_feedback            enable row level security;
alter table public.configuracion_ia       enable row level security;
alter table public.notificaciones         enable row level security;
alter table public.consultas_publicas     enable row level security;
alter table public.auditoria              enable row level security;

-- ============================================================================
-- 3. POLÍTICAS: ESTRUCTURA ORGANIZACIONAL
-- ============================================================================

drop policy if exists "muni_select_propia" on public.municipalidades;
create policy "muni_select_propia"
  on public.municipalidades for select to authenticated
  using (id = (select public.fn_mi_municipalidad())
         or (select public.fn_mi_rol()) = 'superadmin');

drop policy if exists "muni_update_admin" on public.municipalidades;
create policy "muni_update_admin"
  on public.municipalidades for update to authenticated
  using (id = (select public.fn_mi_municipalidad()) and (select public.fn_es_admin()))
  with check (id = (select public.fn_mi_municipalidad()));

drop policy if exists "areas_select_muni" on public.areas;
create policy "areas_select_muni"
  on public.areas for select to authenticated
  using (municipalidad_id = (select public.fn_mi_municipalidad()));

drop policy if exists "areas_write_admin" on public.areas;
create policy "areas_write_admin"
  on public.areas for all to authenticated
  using (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_admin()))
  with check (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_admin()));

drop policy if exists "perfiles_select" on public.perfiles;
create policy "perfiles_select"
  on public.perfiles for select to authenticated
  using (
    id = auth.uid()
    or (
      municipalidad_id = (select public.fn_mi_municipalidad())
      and (
        (select public.fn_es_operador())
        or area_id = (select public.fn_mi_area())
      )
    )
  );

drop policy if exists "perfiles_update_propio" on public.perfiles;
create policy "perfiles_update_propio"
  on public.perfiles for update to authenticated
  using (id = auth.uid() or (select public.fn_es_admin()))
  with check (
    (id = auth.uid() and municipalidad_id = (select public.fn_mi_municipalidad()))
    or (select public.fn_es_admin())
  );

drop policy if exists "perfiles_insert_admin" on public.perfiles;
create policy "perfiles_insert_admin"
  on public.perfiles for insert to authenticated
  with check ((select public.fn_es_admin()) and municipalidad_id = (select public.fn_mi_municipalidad()));

drop policy if exists "perfiles_delete_admin" on public.perfiles;
create policy "perfiles_delete_admin"
  on public.perfiles for delete to authenticated
  using ((select public.fn_es_admin()) and municipalidad_id = (select public.fn_mi_municipalidad()));

-- ============================================================================
-- 4. POLÍTICAS: ADMINISTRADOS
-- ============================================================================

drop policy if exists "administrados_select" on public.administrados;
create policy "administrados_select"
  on public.administrados for select to authenticated
  using (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (
      (select public.fn_es_operador())
      or exists (
        select 1 from public.expedientes e
        where e.administrado_id = administrados.id
          and e.area_actual_id = (select public.fn_mi_area())
      )
    )
  );

drop policy if exists "administrados_write" on public.administrados;
create policy "administrados_write"
  on public.administrados for all to authenticated
  using (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_operador()))
  with check (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_operador()));

-- ============================================================================
-- 5. POLÍTICAS: TUPA (catálogo público de solo lectura)
-- ============================================================================

drop policy if exists "tupa_select" on public.tupa_procedimientos;
create policy "tupa_select"
  on public.tupa_procedimientos for select to anon, authenticated
  using (
    activo = true
    and (vigente_hasta is null or vigente_hasta >= current_date)
    and (auth.role() = 'anon' or municipalidad_id = (select public.fn_mi_municipalidad()))
  );

drop policy if exists "tupa_write_admin" on public.tupa_procedimientos;
create policy "tupa_write_admin"
  on public.tupa_procedimientos for all to authenticated
  using (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_admin()))
  with check (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_admin()));

drop policy if exists "tupa_req_select" on public.tupa_requisitos;
create policy "tupa_req_select"
  on public.tupa_requisitos for select to anon, authenticated
  using (
    exists (
      select 1 from public.tupa_procedimientos t
      where t.id = tupa_requisitos.tupa_id
        and t.activo = true
        and (auth.role() = 'anon' or t.municipalidad_id = (select public.fn_mi_municipalidad()))
    )
  );

drop policy if exists "tupa_req_write_admin" on public.tupa_requisitos;
create policy "tupa_req_write_admin"
  on public.tupa_requisitos for all to authenticated
  using (
    exists (
      select 1 from public.tupa_procedimientos t
      where t.id = tupa_requisitos.tupa_id
        and t.municipalidad_id = (select public.fn_mi_municipalidad())
        and (select public.fn_es_admin())
    )
  )
  with check (
    exists (
      select 1 from public.tupa_procedimientos t
      where t.id = tupa_requisitos.tupa_id
        and t.municipalidad_id = (select public.fn_mi_municipalidad())
        and (select public.fn_es_admin())
    )
  );

-- ============================================================================
-- 6. POLÍTICAS: EXPEDIENTES Y SU EXPEDIENTE DIGITAL
-- ============================================================================

drop policy if exists "expedientes_select" on public.expedientes;
create policy "expedientes_select"
  on public.expedientes for select to authenticated
  using (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (
      (select public.fn_es_operador())
      or area_actual_id = (select public.fn_mi_area())
      or registrado_por = auth.uid()
      or exists (
        select 1 from public.expediente_movimientos m
        where m.expediente_id = expedientes.id
          and m.area_destino_id = (select public.fn_mi_area())
      )
    )
  );

drop policy if exists "expedientes_insert" on public.expedientes;
create policy "expedientes_insert"
  on public.expedientes for insert to authenticated
  with check (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_operador()));

drop policy if exists "expedientes_update" on public.expedientes;
create policy "expedientes_update"
  on public.expedientes for update to authenticated
  using (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (
      (select public.fn_es_operador())
      or area_actual_id = (select public.fn_mi_area())
    )
  )
  with check (municipalidad_id = (select public.fn_mi_municipalidad()));

drop policy if exists "expedientes_delete_admin" on public.expedientes;
create policy "expedientes_delete_admin"
  on public.expedientes for delete to authenticated
  using (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_admin()));

drop policy if exists "documentos_select" on public.expediente_documentos;
create policy "documentos_select"
  on public.expediente_documentos for select to authenticated
  using (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (select public.fn_puede_ver_expediente(expediente_id))
  );

drop policy if exists "documentos_insert" on public.expediente_documentos;
create policy "documentos_insert"
  on public.expediente_documentos for insert to authenticated
  with check (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (select public.fn_puede_gestionar_expediente(expediente_id))
  );

drop policy if exists "documentos_update" on public.expediente_documentos;
create policy "documentos_update"
  on public.expediente_documentos for update to authenticated
  using ((select public.fn_puede_gestionar_expediente(expediente_id)))
  with check (municipalidad_id = (select public.fn_mi_municipalidad()));

drop policy if exists "documentos_delete" on public.expediente_documentos;
create policy "documentos_delete"
  on public.expediente_documentos for delete to authenticated
  using ((select public.fn_puede_gestionar_expediente(expediente_id)));

drop policy if exists "movimientos_select" on public.expediente_movimientos;
create policy "movimientos_select"
  on public.expediente_movimientos for select to authenticated
  using (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (select public.fn_puede_ver_expediente(expediente_id))
  );
-- Sin políticas de INSERT/UPDATE/DELETE: solo los triggers (SECURITY DEFINER)
-- y el service_role registran movimientos. Garantiza trazabilidad inalterable.

drop policy if exists "requisitos_select" on public.expediente_requisitos;
create policy "requisitos_select"
  on public.expediente_requisitos for select to authenticated
  using (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (select public.fn_puede_ver_expediente(expediente_id))
  );

drop policy if exists "requisitos_write" on public.expediente_requisitos;
create policy "requisitos_write"
  on public.expediente_requisitos for all to authenticated
  using ((select public.fn_puede_gestionar_expediente(expediente_id)))
  with check (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (select public.fn_puede_gestionar_expediente(expediente_id))
  );

-- ============================================================================
-- 7. POLÍTICAS: IA (logs inmutables desde el cliente)
-- ============================================================================

drop policy if exists "ia_analisis_select" on public.ia_analisis;
create policy "ia_analisis_select"
  on public.ia_analisis for select to authenticated
  using (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (
      (select public.fn_es_operador())
      or (expediente_id is not null and (select public.fn_puede_ver_expediente(expediente_id)))
    )
  );
-- INSERT/UPDATE solo por Edge Functions con service_role.

drop policy if exists "ia_feedback_select" on public.ia_feedback;
create policy "ia_feedback_select"
  on public.ia_feedback for select to authenticated
  using (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (select public.fn_puede_ver_expediente(expediente_id))
  );

drop policy if exists "ia_feedback_insert" on public.ia_feedback;
create policy "ia_feedback_insert"
  on public.ia_feedback for insert to authenticated
  with check (
    municipalidad_id = (select public.fn_mi_municipalidad())
    and (select public.fn_puede_gestionar_expediente(expediente_id))
    and usuario_id = auth.uid()
  );

-- ============================================================================
-- 8. POLÍTICAS: CONFIGURACIÓN, NOTIFICACIONES, CONSULTAS, AUDITORÍA
-- ============================================================================

drop policy if exists "config_ia_select" on public.configuracion_ia;
create policy "config_ia_select"
  on public.configuracion_ia for select to authenticated
  using (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_operador()));

drop policy if exists "config_ia_write" on public.configuracion_ia;
create policy "config_ia_write"
  on public.configuracion_ia for all to authenticated
  using (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_admin()))
  with check (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_admin()));

drop policy if exists "notificaciones_select" on public.notificaciones;
create policy "notificaciones_select"
  on public.notificaciones for select to authenticated
  using (destinatario_id = auth.uid());

drop policy if exists "notificaciones_update" on public.notificaciones;
create policy "notificaciones_update"
  on public.notificaciones for update to authenticated
  using (destinatario_id = auth.uid())
  with check (destinatario_id = auth.uid());

drop policy if exists "consultas_publicas_select_admin" on public.consultas_publicas;
create policy "consultas_publicas_select_admin"
  on public.consultas_publicas for select to authenticated
  using (
    (select public.fn_es_admin())
    and expediente_id is not null
    and exists (
      select 1 from public.expedientes e
      where e.id = consultas_publicas.expediente_id
        and e.municipalidad_id = (select public.fn_mi_municipalidad())
    )
  );

drop policy if exists "auditoria_select_admin" on public.auditoria;
create policy "auditoria_select_admin"
  on public.auditoria for select to authenticated
  using (municipalidad_id = (select public.fn_mi_municipalidad()) and (select public.fn_es_admin()));

-- correlativos: RLS habilitado SIN políticas -> solo SECURITY DEFINER / service_role.

-- ============================================================================
-- 9. GRANTS EXPLÍCITOS (tablas, vistas y RPC)
-- ============================================================================

grant select, insert, update, delete on
  public.municipalidades, public.areas, public.perfiles, public.administrados,
  public.tupa_procedimientos, public.tupa_requisitos, public.expedientes,
  public.expediente_documentos, public.expediente_requisitos,
  public.ia_feedback, public.configuracion_ia, public.notificaciones,
  public.consultas_publicas
to authenticated;

grant select on public.expediente_movimientos, public.ia_analisis, public.auditoria
to authenticated;

grant select on
  public.vw_kpi_tiempos_expediente,
  public.vw_kpi_embudo_estado,
  public.vw_kpi_volumen_diario,
  public.vw_kpi_acierto_ia,
  public.vw_kpi_tiempo_por_etapa,
  public.vw_kpi_cuellos_botella,
  public.vw_kpi_resumen_municipalidad
to authenticated;

-- El portal público (anon) solo puede leer el catálogo TUPA y ejecutar la RPC
-- de consulta; nunca accede directamente a expedientes ni documentos.
grant usage on schema public to anon;
grant select on public.tupa_procedimientos, public.tupa_requisitos to anon;

-- ============================================================================
-- 10. STORAGE: bucket privado de expedientes
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'expedientes', 'expedientes', false, 20971520,
  array['application/pdf','image/jpeg','image/png']
)
on conflict (id) do nothing;

drop policy if exists "storage_expedientes_select" on storage.objects;
create policy "storage_expedientes_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'expedientes'
    and (storage.foldername(name))[1] = (select public.fn_mi_municipalidad())::text
    and (
      (select public.fn_es_operador())
      or (select public.fn_puede_ver_expediente(
            case
              when public.fn_es_uuid((storage.foldername(name))[2])
                then ((storage.foldername(name))[2])::uuid
              else null
            end
          ))
    )
  );

drop policy if exists "storage_expedientes_insert" on storage.objects;
create policy "storage_expedientes_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'expedientes'
    and (storage.foldername(name))[1] = (select public.fn_mi_municipalidad())::text
    and (select public.fn_es_operador())
  );

drop policy if exists "storage_expedientes_update" on storage.objects;
create policy "storage_expedientes_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'expedientes'
    and (storage.foldername(name))[1] = (select public.fn_mi_municipalidad())::text
    and (select public.fn_es_operador())
  );

drop policy if exists "storage_expedientes_delete" on storage.objects;
create policy "storage_expedientes_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'expedientes'
    and (storage.foldername(name))[1] = (select public.fn_mi_municipalidad())::text
    and (select public.fn_es_operador())
  );
