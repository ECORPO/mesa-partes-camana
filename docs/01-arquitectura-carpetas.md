# Arquitectura del proyecto — Mesa de Partes IA

Documento de referencia para la organización del código del sistema de trámite
documentario con IA (Camaná, 2026). Aplica una arquitectura **feature-first**
por dominio de negocio, con capas claras de UI, estado del servidor, acceso a
datos y funciones serverless.

---

## 1. Principios de diseño

1. **Feature-first**: cada módulo funcional (mesa de partes, bandejas, portal,
   métricas) vive aislado en `src/features/<feature>` con sus propias páginas,
   componentes, hooks, esquemas y llamadas API.
2. **Separación de responsabilidades**:
   - `api/` → única puerta de entrada a Supabase (queries, RPC, Edge Functions).
   - `hooks/` → estado del servidor con TanStack Query y lógica reutilizable.
   - `components/` → presentación, sin acceso directo a Supabase.
   - `schemas/` → validación Zod compartida entre formularios y respuestas API.
3. **Seguridad en el backend**: el cliente nunca llama directamente a la API del
   LLM. Toda integración con IA pasa por Edge Functions con `service_role`.
4. **Tipado extremo a extremo**: tipos generados desde PostgreSQL
   (`database.types.ts`) + Zod para validar respuestas de IA en runtime.
5. **Trazabilidad**: cada transición de estado genera un movimiento con timestamp;
   los KPI se calculan en vistas SQL, no en el cliente.
6. **Multi-municipalidad**: todas las tablas de negocio llevan `municipalidad_id`
   y las políticas RLS filtran por el perfil autenticado.

---

## 2. Árbol de carpetas

```text
mesa-de-partes/
├── .env.example
├── .env.local                      # no versionado
├── .eslintrc.cjs
├── .prettierrc
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.ts
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── vitest.config.ts
├── playwright.config.ts
├── README.md
│
├── docs/
│   ├── 01-arquitectura-carpetas.md # este documento
│   ├── 02-modelo-datos.md          # diccionario de tablas y RLS
│   ├── 03-contratos-ia.md          # JSON de entrada/salida de Edge Functions
│   └── 04-manual-usuario.md        # guía para la sustentación
│
├── public/
│   ├── favicon.svg
│   └── brand/
│       ├── escudo-camana.svg
│       └── logo-sistema.svg
│
├── supabase/
│   ├── config.toml
│   ├── README.md                   # comandos, secretos y bootstrap de usuarios
│   ├── migrations/
│   │   ├── 20261201000001_schema.sql
│   │   ├── 20261201000002_rls.sql
│   │   └── 20261201000003_seed.sql
│   ├── functions/
│   │   ├── _shared/
│   │   │   ├── cors.ts             # headers CORS reutilizables
│   │   │   ├── supabase.ts         # clientes anon y service_role
│   │   │   ├── auth.ts             # validación de JWT y rol del solicitante
│   │   │   ├── http.ts             # helpers de respuesta JSON / errores
│   │   │   ├── logger.ts           # logs estructurados
│   │   │   ├── pdf/
│   │   │   │   ├── extract-text.ts # extracción de texto (pdfjs / unpdf)
│   │   │   │   └── pdf-info.ts     # páginas, tamaño, hash
│   │   │   └── ai/
│   │   │       ├── provider.ts     # selector Google / OpenAI
│   │   │       ├── gemini.ts       # implementación Gemini
│   │   │       ├── openai.ts       # implementación OpenAI
│   │   │       ├── prompts.ts      # prompts versionados
│   │   │       ├── schemas.ts      # Zod del JSON esperado del LLM
│   │   │       └── fallback.ts     # reintentos y respuesta degradada
│   │   ├── analizar-expediente/
│   │   │   └── index.ts            # resumen + área + prioridad + requisitos
│   │   ├── transcribir-documento/
│   │   │   └── index.ts            # OCR / texto de PDF para búsquedas
│   │   ├── generar-constancia/
│   │   │   └── index.ts            # constancia / resolución en PDF
│   │   └── notificar-derivacion/
│   │       └── index.ts            # correo / notificación interna
│   └── tests/
│       ├── schema.test.sql
│       └── rls.test.sql
│
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css
│   ├── router.tsx                  # React Router (rutas + lazy loading)
│   ├── vite-env.d.ts
│   │
│   ├── assets/
│   │   ├── icons/
│   │   └── images/
│   │
│   ├── components/                 # componentes transversales (sin dominio)
│   │   ├── ui/                     # Button, Input, Dialog, Badge, Toast...
│   │   ├── layout/                 # AppShell, Sidebar, Topbar, Breadcrumbs
│   │   ├── data-table/             # tabla reutilizable con filtros/paginación
│   │   └── feedback/               # EmptyState, ErrorState, Skeleton
│   │
│   ├── features/
│   │   ├── auth/
│   │   │   ├── api/auth.api.ts
│   │   │   ├── components/LoginForm.tsx
│   │   │   ├── hooks/useAuth.ts
│   │   │   ├── pages/LoginPage.tsx
│   │   │   └── schemas/auth.schema.ts
│   │   │
│   │   ├── mesa-partes/            # registro presencial y virtual
│   │   │   ├── api/expedientes.api.ts
│   │   │   ├── api/ia.api.ts       # invoca Edge Function analizar-expediente
│   │   │   ├── components/
│   │   │   │   ├── RegistroExpedienteForm.tsx
│   │   │   │   ├── UploadDocumento.tsx
│   │   │   │   ├── AsistenteIaPanel.tsx
│   │   │   │   ├── ResumenSugeridoCard.tsx
│   │   │   │   ├── AreaSugeridaCard.tsx
│   │   │   │   ├── RequisitosChecklist.tsx
│   │   │   │   └── PrioridadBadge.tsx
│   │   │   ├── hooks/useRegistrarExpediente.ts
│   │   │   ├── hooks/useAnalisisIa.ts
│   │   │   ├── pages/MesaPartesPage.tsx
│   │   │   ├── pages/NuevoExpedientePage.tsx
│   │   │   ├── pages/DetalleExpedientePage.tsx
│   │   │   └── schemas/expediente.schema.ts
│   │   │
│   │   ├── expedientes/            # consulta y línea de tiempo interna
│   │   │   ├── api/expedientes.api.ts
│   │   │   ├── components/TimelineExpediente.tsx
│   │   │   ├── components/EstadoBadge.tsx
│   │   │   ├── hooks/useExpediente.ts
│   │   │   └── pages/ExpedientesPage.tsx
│   │   │
│   │   ├── bandeja-gerencias/      # atención por área
│   │   │   ├── api/bandeja.api.ts
│   │   │   ├── components/BandejaArea.tsx
│   │   │   ├── components/AccionesExpediente.tsx
│   │   │   ├── hooks/useBandeja.ts
│   │   │   └── pages/BandejaGerenciaPage.tsx
│   │   │
│   │   ├── portal-publico/         # consulta ciudadana (sin login)
│   │   │   ├── api/portal.api.ts   # RPC fn_consultar_expediente_publico
│   │   │   ├── components/BuscadorExpediente.tsx
│   │   │   ├── components/LineaTiempoPublica.tsx
│   │   │   ├── pages/PortalPage.tsx
│   │   │   └── schemas/consulta.schema.ts
│   │   │
│   │   ├── tupa/
│   │   │   ├── api/tupa.api.ts
│   │   │   ├── components/TupaForm.tsx
│   │   │   ├── components/RequisitosEditor.tsx
│   │   │   ├── pages/TupaPage.tsx
│   │   │   └── schemas/tupa.schema.ts
│   │   │
│   │   ├── administrados/
│   │   │   ├── api/administrados.api.ts
│   │   │   ├── components/AdministradoForm.tsx
│   │   │   ├── components/BuscarPorDocumento.tsx
│   │   │   └── pages/AdministradosPage.tsx
│   │   │
│   │   ├── areas/
│   │   │   ├── api/areas.api.ts
│   │   │   ├── components/AreaTree.tsx
│   │   │   └── pages/AreasPage.tsx
│   │   │
│   │   ├── metricas/               # dashboard de tesis
│   │   │   ├── api/metricas.api.ts
│   │   │   ├── components/KpiCard.tsx
│   │   │   ├── components/TiempoRecepcionChart.tsx
│   │   │   ├── components/AciertoIaChart.tsx
│   │   │   ├── components/CuellosBotellaChart.tsx
│   │   │   ├── components/VolumenDiarioChart.tsx
│   │   │   ├── hooks/useKpis.ts
│   │   │   └── pages/MetricasPage.tsx
│   │   │
│   │   ├── notificaciones/
│   │   │   ├── api/notificaciones.api.ts
│   │   │   ├── components/CampanaNotificaciones.tsx
│   │   │   └── hooks/useNotificaciones.ts
│   │   │
│   │   └── configuracion/
│   │       ├── api/configuracion.api.ts
│   │       ├── components/ConfiguracionIaForm.tsx
│   │       ├── components/PerfilForm.tsx
│   │       └── pages/ConfiguracionPage.tsx
│   │
│   ├── hooks/
│   │   ├── useDebounce.ts
│   │   ├── usePagination.ts
│   │   └── useMediaQuery.ts
│   │
│   ├── lib/
│   │   ├── supabase.ts             # createClient con VITE_SUPABASE_*
│   │   ├── query-client.ts         # configuración de TanStack Query
│   │   ├── edge-functions.ts       # helper invoke + manejo de errores
│   │   ├── dates.ts                # formateo con zona America/Lima
│   │   ├── format.ts               # moneda, DNI/RUC, números
│   │   ├── constants.ts            # estados, colores, labels
│   │   └── errors.ts               # normalización de errores
│   │
│   ├── providers/
│   │   ├── AppProviders.tsx        # QueryClient + Auth + Toaster
│   │   └── AuthProvider.tsx        # sesión, perfil y permisos
│   │
│   ├── routes/
│   │   ├── ProtectedRoute.tsx      # exige sesión
│   │   ├── RoleGuard.tsx           # exige rol/área
│   │   └── paths.ts                # rutas tipadas
│   │
│   ├── schemas/
│   │   └── common.schema.ts        # DNI, RUC, paginación, archivos
│   │
│   ├── types/
│   │   ├── database.types.ts       # generado por Supabase CLI
│   │   ├── expediente.types.ts
│   │   ├── ia.types.ts
│   │   └── index.ts
│   │
│   └── utils/
│       ├── cn.ts
│       ├── file.ts                 # validación de PDF/tamaño
│       └── download.ts
│
└── tests/
    ├── e2e/
    │   ├── login.spec.ts
    │   ├── registro-expediente.spec.ts
    │   └── portal.spec.ts
    └── unit/
        ├── expediente.schema.test.ts
        └── format.test.ts
```

---

## 3. Estructura interna de un feature

Todos los módulos siguen el mismo contrato:

```text
features/<nombre>/
├── api/            # funciones async: supabase.from(...), rpc(...), invoke(...)
├── components/     # UI del dominio (no acceden a Supabase)
├── hooks/          # useQuery / useMutation + lógica de estado
├── pages/          # pantallas enlazadas al router
├── schemas/        # Zod: formularios y respuestas
└── types/          # tipos locales del dominio (opcional)
```

Regla de dependencias:

```text
pages → hooks → api → lib/supabase
pages → components → components/ui
components ↛ api        (los componentes reciben datos por props)
feature A ↛ feature B   (si comparten algo, se mueve a components/ o lib/)
```

---

## 4. Flujo de la pre-evaluación con IA

```text
Operador                Frontend                    Edge Function              LLM
   │                       │                             │                      │
   │ 1. Sube PDF + asunto  │                             │                      │
   ├──────────────────────►│ 2. upload Storage           │                      │
   │                       ├────────────────────────────►│                      │
   │                       │ 3. invoke('analizar-...')   │                      │
   │                       ├────────────────────────────►│                      │
   │                       │                             │ 4. descarga PDF      │
   │                       │                             │ 5. extrae texto      │
   │                       │                             │ 6. prompt + JSON     │
   │                       │                             ├─────────────────────►│
   │                       │                             │ 7. respuesta         │
   │                       │                             │◄─────────────────────┤
   │                       │                             │ 8. valida con Zod    │
   │                       │                             │ 9. guarda ia_analisis│
   │                       │                             │10. actualiza exp.    │
   │                       │ 11. JSON sugerencias        │                      │
   │                       │◄────────────────────────────┤                      │
   │ 12. Revisa y aprueba  │                             │                      │
   ├──────────────────────►│ 13. UPDATE expediente       │                      │
   │                       ├────────────────────────────►│ (trigger: movimiento │
   │                       │                             │  + feedback IA)      │
```

### Contrato de `POST /functions/v1/analizar-expediente`

Entrada:

```json
{
  "expediente_id": "uuid",
  "documento_id": "uuid",
  "forzar": false
}
```

Salida:

```json
{
  "analisis_id": "uuid",
  "resumen": "Resumen de 2 líneas...",
  "area": {
    "id": "uuid",
    "nombre": "Gerencia de Desarrollo Urbano",
    "confianza": 92.5
  },
  "prioridad": {
    "valor": "normal",
    "confianza": 88.0,
    "motivo": "No se identifican plazos perentorios."
  },
  "requisitos": {
    "completos": false,
    "faltantes": ["Recibo de pago por derecho de trámite"],
    "detalle": [
      { "descripcion": "DNI del titular", "cumple": true, "evidencia": "Pág. 1" }
    ]
  },
  "modelo": "gemini-2.0-flash",
  "latencia_ms": 2430
}
```

La función:

1. Valida el JWT con el cliente anónimo y verifica rol/área con `service_role`.
2. Descarga el PDF desde el bucket privado `expedientes`.
3. Extrae texto (`unpdf`/`pdfjs`); si es escaneado, aplica OCR.
4. Llama al proveedor configurado en `configuracion_ia`.
5. Valida la respuesta con Zod (`ai/schemas.ts`).
6. Inserta en `ia_analisis` (incluye `respuesta_raw`, tokens y latencia).
7. Actualiza `expedientes.resumen_ia`, `area_sugerida_ia_id`,
   `ia_confianza_area`, `prioridad_sugerida_ia`, `ia_estado`.
8. Devuelve el JSON al frontend.

---

## 5. Variables de entorno

| Variable | Dónde se usa | Descripción |
|---|---|---|
| `VITE_SUPABASE_URL` | Frontend | URL del proyecto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Frontend | Clave pública (solo RLS) |
| `VITE_APP_NAME` | Frontend | Nombre visible del sistema |
| `GROQ_API_KEY` | Edge Function (secreto) | API key de Groq (`AI_PROVIDER=groq`) |
| `GEMINI_API_KEY` | Edge Function (secreto) | API key de Google AI Studio |
| `OPENAI_API_KEY` | Edge Function (secreto) | API key de OpenAI |
| `AI_PROVIDER` | Edge Function (secreto) | `groq` \| `google` \| `openai` |
| `GROQ_MODEL` | Edge Function (secreto) | Modelo de visión opcional; se valida contra `/openai/v1/models` |
| `GROQ_TEXT_MODEL` | Edge Function (secreto) | Modelo de texto (por defecto `llama-3.3-70b-versatile`) |
| `GEMINI_MODEL` | Edge Function (secreto) | Modelo de Gemini (por defecto `gemini-2.5-flash`) |
| `AI_MODEL` | Edge Function (secreto) | Modelo de OpenAI |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Function (inyectada) | Nunca exponer al cliente |

Configuración de secretos:

```bash
supabase secrets set GROQ_API_KEY=... AI_PROVIDER=groq
```

---

## 6. Scripts de `package.json`

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "lint": "eslint . --ext ts,tsx",
    "format": "prettier --write .",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "db:start": "supabase start",
    "db:reset": "supabase db reset",
    "db:push": "supabase db push",
    "db:types": "supabase gen types typescript --local > src/types/database.types.ts",
    "fn:serve": "supabase functions serve --env-file supabase/.env.local",
    "fn:deploy": "supabase functions deploy"
  }
}
```

---

## 7. Convenciones de código

- **Nombres**: archivos de componentes en `PascalCase.tsx`; hooks `useAlgo.ts`;
  APIs `algo.api.ts`; esquemas `algo.schema.ts`.
- **Alias**: `@/` apunta a `src/` (configurado en `vite.config.ts` y `tsconfig`).
- **Estados del servidor**: TanStack Query para todo dato remoto; `useState` local
  solo para UI efímera.
- **Formularios**: React Hook Form + `zodResolver`; un esquema Zod por formulario.
- **Fechas**: se guardan en UTC (`timestamptz`) y se muestran con
  `Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima' })`.
- **Errores**: `lib/errors.ts` traduce errores de Supabase/Edge Functions a
  mensajes en español para el usuario.
- **Permisos en UI**: `RoleGuard` oculta acciones, pero la autorización real
  siempre está en RLS y en la Edge Function.
- **Accesibilidad**: componentes `ui/` con foco visible, labels y ARIA.
