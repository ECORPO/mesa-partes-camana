import { createWorker, type Worker } from 'tesseract.js';
import { UMBRAL_TEXTO_PAGINA, extraerPdf } from './pdf';

export type OcrNavegador = {
  texto: string;
  paginasImagen: string[];
  totalPaginas?: number;
  paginasProcesadas?: number;
  paginasOcr?: number;
};

/** Máximo de caracteres que se envían a `transcribir-documento`. */
export const OCR_CHARS_MAX = 18000;
/** Límite de seguridad: un FUT no suele superar esta cantidad de páginas. */
const OCR_PAGINAS_MAX = 50;

/** Líneas que contienen datos clave del solicitante. */
const RE_DATO_CLAVE = /(?<!\d)(?:\d{11}|\d{8})(?!\d)|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\b(?:D\.?N\.?I\.?|R\.?U\.?C\.?|Tel[eé]fono|Celular|Telf\.?|Tel\.?|WhatsApp|M[oó]vil|Correo(?:\s+electr[oó]nico)?|E-?mail|Domicilio(?:\s+Real)?|Direcci[oó]n|Residencia|Ubicaci[oó]n|Solicitante|Remitente|Apellidos?|Nombres?|Raz[oó]n\s+Social|Asunto|Sumilla|Tr[aá]mite|Procedimiento)\b/i;
const RE_ETIQUETA = /^(?:D\.?N\.?I\.?|R\.?U\.?C\.?|Tel[eé]fono|Celular|Telf\.?|Tel\.?|WhatsApp|M[oó]vil|Correo|E-?mail|Domicilio|Direcci[oó]n|Direccion|Residencia|Solicitante|Remitente|Apellidos?|Nombres?|Raz[oó]n\s+Social|Asunto|Sumilla|Tr[aá]mite|Procedimiento)\b/i;

/**
 * Ajusta el texto OCR al límite del modelo. Si el documento es más largo,
 * conserva el inicio y añade los bloques con datos clave (DNI/RUC, correo,
 * teléfono, dirección, asunto) que aparezcan en CUALQUIER página.
 */
export function recortarTextoParaModelo(texto: string, maxChars = OCR_CHARS_MAX) {
  const lineas = texto
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((linea) => linea.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);

  const limpio = lineas.join('\n');
  if (limpio.length <= maxChars) return limpio;

  const marcador = '\n\n[...texto truncado por longitud...]';
  const limite = Math.max(0, maxChars - marcador.length);
  const presupuestoCabecera = Math.floor(limite * 0.45);

  // Cabecera del documento (encabezado municipal + datos iniciales del FUT).
  const enCabecera = new Set<number>();
  const cabecera: string[] = [];
  let largoCabecera = 0;
  for (let i = 0; i < lineas.length; i += 1) {
    const suma = largoCabecera + lineas[i].length + 1;
    if (suma > presupuestoCabecera) break;
    cabecera.push(lineas[i]);
    enCabecera.add(i);
    largoCabecera = suma;
  }

  // Bloques clave de cualquier página, con la línea siguiente como valor.
  const extras: string[] = [];
  let largoExtras = largoCabecera;
  for (let i = 0; i < lineas.length; i += 1) {
    if (enCabecera.has(i)) continue;
    if (!RE_DATO_CLAVE.test(lineas[i])) continue;

    const bloque = [lineas[i]];
    const siguiente = lineas[i + 1];
    if (siguiente && !enCabecera.has(i + 1) && !RE_ETIQUETA.test(siguiente) && siguiente.length <= 200) {
      bloque.push(siguiente);
    }

    const bloqueTexto = bloque.join('\n');
    if (largoExtras + bloqueTexto.length + 2 > limite) continue;
    extras.push(bloqueTexto);
    enCabecera.add(i);
    if (bloque.length > 1) enCabecera.add(i + 1);
    largoExtras += bloqueTexto.length + 2;
  }

  if (extras.length === 0) {
    return `${limpio.slice(0, limite).trim()}${marcador}`;
  }

  const digest = [
    cabecera.join('\n'),
    `--- DATOS CLAVE (cualquier página) ---\n${extras.join('\n')}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return `${digest.slice(0, limite).trim()}${marcador}`;
}

export function mensajeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

// Los archivos de Tesseract.js se sirven localmente desde `public/tesseract`.
// Así se evitan bloqueos de CSP, redes corporativas o caídas del CDN.
function assetTesseract(ruta: string) {
  return new URL(`${import.meta.env.BASE_URL}tesseract/${ruta}`, window.location.origin).toString();
}

async function crearWorkerOcr(): Promise<Worker> {
  try {
    return await createWorker('spa+eng', 1, {
      workerPath: assetTesseract('worker.min.js'),
      corePath: assetTesseract('core/tesseract-core-lstm.wasm.js'),
      langPath: assetTesseract('lang'),
      gzip: true,
      errorHandler: (error) => console.error('Tesseract.js worker error:', error),
      logger: () => {},
    });
  } catch (error) {
    throw new Error(
      `No se pudo iniciar Tesseract.js. Verifica que existan los archivos en /tesseract/ (${mensajeError(error)})`,
    );
  }
}

/** OCR sobre una imagen (data URL o URL blob) */
async function ocrImagen(worker: Worker, imagen: string, contexto: string): Promise<string> {
  try {
    const resultado = await worker.recognize(imagen);
    return (resultado?.data?.text ?? '').trim();
  } catch (error) {
    throw new Error(`Tesseract.js falló al reconocer ${contexto} (${mensajeError(error)})`);
  }
}

/**
 * Extrae texto en el navegador:
 * - PDF: recorre TODAS las páginas, usa el texto nativo y aplica Tesseract.js
 *   en cada página con poco texto (escaneada o mixta).
 * - Imagen: aplica Tesseract.js directamente.
 * Para Groq se envía solo texto, sin imágenes pesadas.
 */
export async function extraerTextoConTesseract(file: File): Promise<OcrNavegador> {
  const mime = file.type || '';
  const esPdf = mime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (esPdf) {
    const pdf = await extraerPdf(file, OCR_PAGINAS_MAX, 2);
    const paginas = pdf.paginas;
    const base = {
      paginasImagen: [] as string[],
      totalPaginas: pdf.total_paginas,
      paginasProcesadas: pdf.paginas_procesadas,
    };

    if (paginas.length === 0) {
      throw new Error('El PDF no tiene páginas que se puedan procesar.');
    }

    const candidatas = paginas.filter(
      (pagina) => Boolean(pagina.imagen) && pagina.texto.length < UMBRAL_TEXTO_PAGINA,
    );

    // PDF completamente digital: no hace falta OCR.
    if (candidatas.length === 0) {
      const texto = pdf.texto;
      if (!texto) {
        throw new Error('El PDF no tiene texto seleccionable ni páginas para aplicar OCR.');
      }
      return { ...base, texto, paginasOcr: 0 };
    }

    const errores: string[] = [];
    let worker: Worker | null = null;
    let paginasOcr = 0;

    try {
      for (const pagina of candidatas) {
        if (!worker) {
          try {
            worker = await crearWorkerOcr();
          } catch (error) {
            errores.push(mensajeError(error));
            break;
          }
        }

        try {
          const t = await ocrImagen(worker, pagina.imagen as string, `la página ${pagina.numero} del PDF`);
          if (t) {
            pagina.texto = [pagina.texto, t].filter(Boolean).join('\n');
            paginasOcr += 1;
          }
        } catch (error) {
          errores.push(`página ${pagina.numero}: ${mensajeError(error)}`);
          console.error(`OCR local falló en la página ${pagina.numero}:`, error);
        }
      }
    } finally {
      if (worker) await worker.terminate();
    }

    const texto = paginas.map((pagina) => pagina.texto).filter(Boolean).join('\n\n').trim();
    if (!texto && errores.length > 0) {
      throw new Error(`No se pudo extraer texto del PDF. ${errores.slice(0, 3).join(' | ')}`);
    }
    if (!texto) {
      throw new Error('El PDF no contiene texto legible, incluso después de aplicar OCR local.');
    }

    return { ...base, texto, paginasOcr };
  }

  // Imagen: aplicar OCR directo
  const url = URL.createObjectURL(file);
  try {
    const worker = await crearWorkerOcr();
    try {
      const texto = await ocrImagen(worker, url, 'la imagen');
      return {
        texto,
        paginasImagen: [],
        totalPaginas: 1,
        paginasProcesadas: 1,
        paginasOcr: 1,
      };
    } finally {
      await worker.terminate();
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}


