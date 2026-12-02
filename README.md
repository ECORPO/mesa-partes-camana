# Mesa de Partes IA - Camaná

Aplicación web (Vite + React + TypeScript + Tailwind) conectada a Supabase para el sistema de trámite documentario con pre-evaluación por IA.

## Requisitos
- Node.js 20+
- Proyecto Supabase (o Supabase local con Docker)

## Configuración
1. Copia variables: `.env.example` ya sirve de base; edita `.env` con tu `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
2. Instala dependencias:
   ```bash
   npm install
   ```
3. Aplica migraciones en Supabase (SQL Editor o CLI):
   - `supabase/migrations/20261201000001_schema.sql`
   - `supabase/migrations/20261201000002_rls.sql`
   - `supabase/migrations/20261201000003_seed.sql`
4. Crea un usuario en Supabase Auth y registra su perfil en `public.perfiles` (ver `supabase/README.md`).
5. Configura secretos de Edge Functions (Groq es el proveedor por defecto):
   ```bash
   supabase secrets set GROQ_API_KEY=... AI_PROVIDER=groq
   # Alternativa con Google AI Studio:
   # supabase secrets set GEMINI_API_KEY=... AI_PROVIDER=google
   ```
6. Despliega funciones:
   ```bash
   supabase functions deploy analizar-expediente
   supabase functions deploy transcribir-documento
   supabase functions deploy generar-constancia
   supabase functions deploy notificar-derivacion
   ```

## Desarrollo
```bash
npm run dev
```

## Build
```bash
npm run build
```

## Rutas principales
- `/login` — acceso interno
- `/portal` — consulta pública por código + DNI/RUC
- `/app` — dashboard por rol
- `/app/expedientes` — listado
- `/app/expedientes/nuevo` — registro + análisis IA
- `/app/expedientes/:id` — detalle, timeline, documentos, requisitos, acciones
- `/app/bandeja` — bandeja por área
- `/app/metricas` — KPI para tesis

## Edge Functions
- `analizar-expediente`: resume, sugiere área/prioridad/requisitos, guarda en `ia_analisis` y actualiza expediente.
- `transcribir-documento`: recibe el texto extraído en el navegador (PDF.js + Tesseract.js) y estructura remitente/asunto/TUPA con IA.
- `generar-constancia`: genera constancia HTML imprimible.
- `notificar-derivacion`: crea notificaciones internas a usuarios del área destino.

## OCR local
El navegador extrae el texto antes de llamar a las Edge Functions:

- PDF: `pdfjs-dist` recorre **todas las páginas** y conserva el texto nativo.
- PDF escaneado, mixto o con poco texto por página: cada página se renderiza a JPEG y se le aplica `tesseract.js`, combinando el texto nativo con el OCR de esa misma página.
- Imagen: se aplica `tesseract.js` directamente.

A `transcribir-documento` se envían hasta **6,500 caracteres**. Si el documento es más largo, se conserva el inicio y se añaden los bloques con datos clave (DNI/RUC, correo, teléfono, dirección, asunto) detectados en cualquier página. El backend y el frontend además aplican un extractor regex de respaldo sobre el texto completo.

Los archivos de Tesseract se sirven localmente desde `public/tesseract/` (worker, core LSTM y datos `spa`/`eng`). No se depende de CDN ni de CSP externos. Si actualizas `tesseract.js`, vuelve a copiar `worker.min.js` y `tesseract-core-lstm.wasm.js` desde `node_modules`.
