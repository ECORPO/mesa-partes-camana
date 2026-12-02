# Supabase — guía operativa

## 1. Requisitos

- Supabase CLI (`npm i -g supabase` o `scoop install supabase`)
- Docker Desktop (para `supabase start`)
- Node.js 20+

## 2. Levantar el entorno local

```bash
supabase init          # solo la primera vez
supabase start
supabase db reset      # aplica migrations/ + seed.sql
```

La URL y las claves locales se muestran al final de `supabase start`.
Cópialas en `.env.local`.

## 3. Aplicar migraciones a un proyecto remoto

```bash
supabase link --project-ref <ref>
supabase db push
```

El orden de ejecución es:

1. `20261201000001_schema.sql` — tablas, triggers, correlativo y vistas KPI.
2. `20261201000002_rls.sql` — helpers, políticas RLS y Storage.
3. `20261201000003_seed.sql` — Camaná, áreas y TUPA de ejemplo.

## 4. Crear el primer administrador

1. Crea el usuario en **Authentication → Users** (o con
   `supabase.auth.admin.createUser`).
2. Copia su `id` y ejecuta:

```sql
insert into public.perfiles (
  id, municipalidad_id, area_id, rol, nombres, apellidos, dni, cargo
)
values (
  '<AUTH_USER_ID>',
  (select id from public.municipalidades where ubigeo = '040101'),
  (select a.id from public.areas a
     join public.municipalidades m on m.id = a.municipalidad_id
    where m.ubigeo = '040101' and a.codigo = 'MP'),
  'admin_municipal',
  'Nombre', 'Apellido', '12345678', 'Administrador del sistema'
);
```

Después crea los operadores de mesa de partes (`operador_mesa_partes`), jefes
de área (`jefe_area`) y funcionarios (`funcionario`) con el mismo patrón.

## 5. Secretos de las Edge Functions

```bash
supabase secrets set \
  GROQ_API_KEY=... \
  AI_PROVIDER=groq
```

Para usar Google AI Studio en lugar de Groq:

```bash
supabase secrets set GEMINI_API_KEY=... AI_PROVIDER=google
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` los inyecta
Supabase automáticamente en runtime. **Nunca** pongas la service role key en el
frontend.

## 6. Desplegar funciones

```bash
supabase functions deploy analizar-expediente
supabase functions deploy transcribir-documento
supabase functions deploy generar-constancia
supabase functions deploy notificar-derivacion
```

## 7. Verificar RLS

```bash
supabase db lint                  # avisos de esquema
supabase test db                  # pruebas SQL (pgTAP)
```

Pruebas mínimas recomendadas:

- Un usuario de otra municipalidad no ve expedientes ajenos.
- Un funcionario solo ve expedientes de su área.
- `anon` no puede leer `expedientes` ni `expediente_documentos`.
- `anon` sí puede ejecutar `fn_consultar_expediente_publico` con código + DNI.
- Un operador no puede cambiar su propio `rol` (trigger de protección).
