import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// El worker debe apuntar a un asset real servido por la app. Vite lo resuelve
// con `?url` y lo publica con hash en `dist/assets`.
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/** Si una página tiene menos texto nativo que esto, también se le aplica OCR. */
export const UMBRAL_TEXTO_PAGINA = 600;

export type PdfPagina = {
  numero: number;
  /** Texto seleccionable nativo de la página. */
  texto: string;
  /** Imagen JPEG de la página, solo si necesita OCR. */
  imagen: string | null;
};

export type PdfExtraccion = {
  paginas: PdfPagina[];
  texto: string;
  total_paginas: number;
  paginas_procesadas: number;
};

function mensajeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

/**
 * Reconstruye el texto de una página respetando los saltos de línea que
 * pdf.js marca con `hasEOL`. Conservar las líneas es clave para que los
 * extractores encuentren etiquetas tipo "DNI:", "RUC:", "Domicilio:", etc.
 */
function textoDePagina(items: unknown[]): string {
  const lineas: string[] = [];
  let actual = '';

  for (const item of items) {
    if (!item || typeof item !== 'object' || !('str' in item)) continue;
    const str = String((item as { str: unknown }).str ?? '');
    const hasEOL = Boolean((item as { hasEOL?: unknown }).hasEOL);
    actual += str;
    if (hasEOL) {
      lineas.push(actual);
      actual = '';
    } else {
      actual += ' ';
    }
  }
  if (actual.trim()) lineas.push(actual);

  return lineas
    .map((linea) => linea.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * Extrae el texto de TODAS las páginas del PDF en el navegador y renderiza a
 * JPEG cada página con poco texto nativo, para aplicarle OCR local.
 */
export async function extraerPdf(
  file: File,
  maxPaginas = 50,
  escala = 2,
): Promise<PdfExtraccion> {
  let pdf: pdfjsLib.PDFDocumentProxy;
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    const loadingTask = pdfjsLib.getDocument({
      data,
      useSystemFonts: true,
    });
    pdf = await loadingTask.promise;
  } catch (error) {
    throw new Error(`No se pudo abrir el PDF (${mensajeError(error)})`);
  }

  try {
    const total = Math.min(pdf.numPages, maxPaginas);
    const paginas: PdfPagina[] = [];

    for (let numero = 1; numero <= total; numero += 1) {
      let page: pdfjsLib.PDFPageProxy;
      try {
        page = await pdf.getPage(numero);
      } catch (error) {
        throw new Error(`No se pudo leer la página ${numero} del PDF (${mensajeError(error)})`);
      }

      try {
        let texto = '';
        try {
          const contenido = await page.getTextContent();
          texto = textoDePagina(contenido.items as unknown[]);
        } catch (error) {
          throw new Error(`No se pudo extraer el texto de la página ${numero} (${mensajeError(error)})`);
        }

        let imagen: string | null = null;
        // Renderizar también cuando la página tiene poco texto: puede ser un
        // FUT con secciones escaneadas o un PDF mixto.
        if (texto.length < UMBRAL_TEXTO_PAGINA) {
          try {
            const viewport = page.getViewport({ scale: escala });
            const canvas = document.createElement('canvas');
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const contexto = canvas.getContext('2d');
            if (!contexto) throw new Error('El navegador no pudo crear el canvas 2D');

            await page.render({ canvasContext: contexto, canvas, viewport }).promise;
            imagen = canvas.toDataURL('image/jpeg', 0.85);
          } catch (error) {
            throw new Error(`No se pudo convertir la página ${numero} a imagen (${mensajeError(error)})`);
          }
        }

        paginas.push({ numero, texto, imagen });
      } finally {
        page.cleanup();
      }
    }

    return {
      paginas,
      texto: paginas.map((p) => p.texto).filter(Boolean).join('\n\n').trim(),
      total_paginas: pdf.numPages,
      paginas_procesadas: total,
    };
  } finally {
    await pdf.destroy();
  }
}
