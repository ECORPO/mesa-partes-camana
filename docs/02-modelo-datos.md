# Modelo de datos — diccionario y reglas

Complemento del archivo `supabase/migrations/20261201000001_schema.sql`.

---

## 1. Diagrama lógico

```text
municipalidades 1──N areas
       │              │
       │              └──N areas (jerarquía parent_id)
       │
       ├──1──N perfiles ──1──N auth.users
       ├──1──N administrados
       ├──1──N tupa_procedimientos 1──N tupa_requisitos
       ├──1──N expedientes
       │         ├──1──N expediente_documentos
       │         ├──1──N expediente_movimientos   (trazabilidad)
       │         ├──1──N expediente_requisitos    (checklist)
       │         ├──1──N ia_analisis              (logs IA)
       │         ├──1──N ia_feedback              (aciertos IA)
       │         └──1──N notificaciones
       ├──1──N correlativos          (correlativo por año)
       ├──1──N configuracion_ia
       ├──1──N consultas_publicas
       └──1──N auditoria
```

---

## 2. Diccionario de tablas

| Tabla | Propósito | Campos clave |
|---|---|---|
| `municipalidades` | Entidad provincial/distrital (multi-tenant) | `ubigeo`, `tipo`, `zona_horaria` |
| `areas` | Gerencias, subgerencias y oficinas | `codigo`, `parent_id`, `responsable_id` |
| `perfiles` | Usuario interno vinculado a `auth.users` | `rol`, `municipalidad_id`, `area_id` |
| `administrados` | Ciudadano o empresa | `numero_documento`, `tipo_persona` |
| `tupa_procedimientos` | Catálogo TUPA versionado | `codigo`, `plazo_atencion_dias`, `palabras_clave` |
| `tupa_requisitos` | Requisitos exigidos por procedimiento | `orden`, `obligatorio`, `validable_por_ia` |
| `correlativos` | Secuencia atómica por municipalidad/año | `(municipalidad_id, anio)`, `ultimo_numero` |
| `expedientes` | Documento principal del trámite | `codigo_unico`, `estado`, `prioridad`, `area_actual_id`, timestamps |
| `expediente_documentos` | PDFs/anexos en Storage | `storage_path`, `tipo`, `visible_portal`, `texto_extraido` |
| `expediente_movimientos` | Bitácora inmutable de estados/derivaciones | `estado_anterior`, `estado_nuevo`, `area_origen_id`, `area_destino_id`, `created_at` |
| `expediente_requisitos` | Checklist real del expediente | `cumple`, `verificado_por_ia`, `confianza`, `evidencia` |
| `ia_analisis` | Log técnico de cada llamada al LLM | `modelo`, `latencia_ms`, `tokens_*`, `respuesta_raw`, `area_sugerida_id` |
| `ia_feedback` | Decisión humana sobre la sugerencia IA | `campo`, `valor_sugerido`, `valor_aceptado`, `aceptado` |
| `configuracion_ia` | Parámetros por municipalidad | `proveedor`, `modelo`, `umbral_confianza_*` |
| `notificaciones` | Avisos internos al funcionario | `destinatario_id`, `leida` |
| `consultas_publicas` | Auditoría de consultas del portal | `codigo_consultado`, `exitosa`, `ip_hash` |
| `auditoria` | Auditoría genérica de cambios | `tabla`, `accion`, `datos_antes`, `datos_despues` |

### Estados del expediente

```text
registrado → validado_ia → derivado → en_proceso → atendido → archivado
      │                        │
      └────────── observado ◄──┘   (subsanación; puede volver a derivado)
```

### Código único

`EXP-{año}-{secuencial de 5 dígitos}` → `EXP-2026-00001`

Se genera en un trigger `BEFORE INSERT` con `INSERT ... ON CONFLICT DO UPDATE`
sobre `correlativos`, lo que garantiza atomicidad ante registros simultáneos.

---

## 3. Matriz de acceso RLS (resumen)

| Tabla | anon | operador / admin | jefe de área | funcionario | auditor |
|---|---|---|---|---|---|
| `municipalidades` | — | lectura / edición propia | lectura propia | lectura propia | lectura propia |
| `areas` | — | CRUD de su municipalidad | lectura | lectura | lectura |
| `perfiles` | — | lectura de su municipalidad | lectura de su área | lectura de su área | — |
| `administrados` | — | CRUD | lectura si tiene expediente en su área | — | — |
| `tupa_*` | lectura | CRUD | lectura | lectura | lectura |
| `expedientes` | — | CRUD | lectura/edición de su área | lectura de su área | — |
| `expediente_documentos` | — | CRUD | CRUD de su área | lectura de su área | — |
| `expediente_movimientos` | — | lectura | lectura | lectura | — |
| `ia_analisis` | — | lectura | lectura de su área | lectura de su área | — |
| `ia_feedback` | — | lectura + inserción | lectura | lectura | — |
| `consultas_publicas` | — (solo vía RPC) | — | — | — | — |
| `auditoria` | — | administrador | — | — | — |
| Storage `expedientes` | — | CRUD | lectura de su área | lectura de su área | — |

Reglas transversales:

1. Ninguna fila es visible si `municipalidad_id` no coincide con el perfil.
2. El portal público **no** tiene políticas sobre `expedientes`; usa la RPC
   `fn_consultar_expediente_publico(codigo, documento, ubigeo?)`, que exige
   coincidencia de código **y** DNI/RUC.
3. Los movimientos y los logs de IA no se pueden alterar desde el cliente.
4. El `service_role` (solo Edge Functions) omite RLS para escribir logs,
   actualizar sugerencias IA y generar documentos.

---

## 4. Fórmulas de los KPI (tesis)

| Indicador | Vista / cálculo |
|---|---|
| Tiempo promedio de recepción | `avg(min_recepcion)` de `vw_kpi_tiempos_expediente` |
| Tiempo promedio de derivación | `avg(min_derivacion)` |
| Tiempo promedio de atención | `avg(min_atencion)` |
| Tiempo total del trámite | `avg(min_total)` |
| Tasa de acierto de área IA | `aceptadas / total` de `vw_kpi_acierto_ia` donde `campo='area'` |
| Tasa de acierto de prioridad IA | idem con `campo='prioridad'` |
| Cumplimiento de SLA | `count(dentro_sla) / count(*)` |
| Cuello de botella por área | `horas_promedio_permanencia` de `vw_kpi_cuellos_botella` |
| Volumen y estacionalidad | `vw_kpi_volumen_diario` |
| Embudo por estado | `vw_kpi_embudo_estado` |

Todas las vistas usan `security_invoker = true`, por lo que respetan las RLS del
usuario que consulta (el dashboard de tesis debe abrirse con un usuario
`admin_municipal` o `auditor` con acceso global).

---

## 5. Decisiones de diseño relevantes

- **`timestamptz` en todo**: se evita perder información por zona horaria; la
  presentación usa `America/Lima`.
- **Timestamps desnormalizados en `expedientes`**: aceleran los KPI sin tener que
  recorrer toda la bitácora; la fuente de verdad sigue siendo
  `expediente_movimientos`.
- **`ia_analisis.respuesta_raw`**: permite auditar qué respondió el modelo y
  recalcular la tesis si cambia el prompt.
- **`ia_feedback`**: mide la tasa de acierto real (decisión humana), no solo la
  confianza declarada por el LLM.
- **`texto_extraido`**: cachea el texto del PDF para búsquedas y para no volver a
  invocar al LLM/OCR.
- **RLS + `security definer`**: las políticas no pueden recursar sobre
  `perfiles`; los helpers resuelven municipalidad, área y rol.
