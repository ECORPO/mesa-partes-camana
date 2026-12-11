type Prompt = { system: string; user: string };
type AIFile = { mimeType: string; base64: string };
type ProviderName = 'google' | 'openai' | 'groq';

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta';
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELS_ENDPOINT = 'https://api.groq.com/openai/v1/models';
const OPENAI_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

function normalizeKey(value: string | undefined) {
  return (value ?? '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/^(?:GEMINI_API_KEY|GROQ_API_KEY|OPENAI_API_KEY)\s*=\s*/i, '')
    .replace(/^bearer\s*/i, '')
    .replace(/\s+/g, '')
    .replace(/^["']|["']$/g, '');
}

function getGeminiApiKey() {
  return normalizeKey(Deno.env.get('GEMINI_API_KEY'));
}

function getGroqApiKey() {
  return normalizeKey(Deno.env.get('GROQ_API_KEY'));
}

function getOpenAiApiKey() {
  return normalizeKey(Deno.env.get('OPENAI_API_KEY'));
}

export function getAIProvider(): ProviderName {
  const raw = (Deno.env.get('AI_PROVIDER') || 'google')
    .trim()
    .replace(/^["']|["']$/g, '')
    .toLowerCase();
  if (raw === 'groq') return 'groq';
  if (raw === 'openai') return 'openai';
  return 'google';
}

function geminiKeyKind(key: string) {
  if (key.startsWith('AQ.')) return 'AQ.';
  if (key.startsWith('AIza')) return 'AIza';
  return 'desconocido';
}

function dataUrl(file: AIFile) {
  return `data:${file.mimeType};base64,${file.base64}`;
}

// Cache simple por invocación del worker (mejor esfuerzo)
let groqVisionModelCache: string | null | undefined = undefined;
let groqTextModelCache: string | null = null;

function looksLikeVisionModel(id: string) {
  const lower = id.toLowerCase();
  return /vision|scout|maverick|llava|pixtral|llama-?4|qwen.*vl/.test(lower);
}

function looksLikeTextModel(id: string) {
  const lower = id.toLowerCase();
  if (/whisper|tts|embed|guard|moderation|distil-whisper|playai|orpheus/.test(lower)) return false;
  return /llama|mixtral|gemma|qwen|deepseek|gpt-oss|kimi|compound/.test(lower);
}

async function resolveGroqModels(apiKey: string): Promise<{ visionModel: string | null; textModel: string | null }> {
  try {
    const res = await fetch(GROQ_MODELS_ENDPOINT, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      console.warn(`[groq] No se pudieron listar modelos (${res.status}). Se usarán defaults.`);
      return { visionModel: null, textModel: null };
    }
    const json = await res.json();
    const models: string[] = (json?.data ?? [])
      .map((m: any) => String(m?.id ?? ''))
      .filter((id: string) => id.length > 0);

    const configured = (Deno.env.get('GROQ_MODEL') || '').trim();
    const visionModel =
      (configured && models.includes(configured) && looksLikeVisionModel(configured) ? configured : null)
      ?? models.find((id) => id === 'meta-llama/llama-4-scout-17b-16e-instruct')
      ?? models.filter(looksLikeVisionModel)[0]
      ?? null;

    const preferredTextModels = [
      'llama-3.3-70b-versatile',
      'llama-3.1-70b-versatile',
      'llama-3.1-8b-instant',
      'meta-llama/llama-4-maverick-17b-128e-instruct',
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
    ];
    const configuredText = (Deno.env.get('GROQ_TEXT_MODEL') || '').trim();
    const configuredAsText = configured && models.includes(configured) && looksLikeTextModel(configured) ? configured : null;
    const textModel =
      (configuredText && models.includes(configuredText) ? configuredText : null)
      ?? configuredAsText
      ?? preferredTextModels.find((id) => models.includes(id))
      ?? models.filter(looksLikeTextModel)[0]
      ?? null;

    console.log(`[groq] modelos_disponibles=${models.length} vision=${visionModel ?? 'ninguno'} texto=${textModel ?? 'ninguno'}`);
    return { visionModel, textModel };
  } catch (e) {
    console.warn('[groq] Error listando modelos:', e);
    return { visionModel: null, textModel: null };
  }
}

async function callGemini(prompt: Prompt, files: AIFile[] = []) {
  const apiKey = getGeminiApiKey();
  const model = (Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash').trim();
  if (!apiKey) throw new Error('Falta GEMINI_API_KEY en los secretos de las Edge Functions');

  const kind = geminiKeyKind(apiKey);
  if (kind === 'desconocido') {
    console.warn('[gemini] GEMINI_API_KEY no empieza con AIza ni AQ.; se intentará igual con el formato oficial.');
  }

  const url = `${GEMINI_ENDPOINT}/models/${model}:generateContent`;
  console.log(`[gemini] modelo=${model} key_prefix=${kind} adjuntos=${files.length}`);

  const parts: Record<string, unknown>[] = [{ text: prompt.user }];
  for (const file of files) {
    parts.push({ inlineData: { mimeType: file.mimeType, data: file.base64 } });
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey.trim(),
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: 'user', parts }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 8192, responseMimeType: 'application/json' },
    }),
  });
  if (!res.ok) throw new Error(`Gemini error ${res.status}: ${await res.text()}`);
  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') || '';
  return { text, model };
}

async function callGroq(prompt: Prompt, files: AIFile[] = []) {
  const apiKey = getGroqApiKey();
  if (!apiKey) throw new Error('Falta GROQ_API_KEY en los secretos de las Edge Functions');

  const images = files.filter((file) => file.mimeType.startsWith('image/')).slice(0, 5);
  const hasNonImage = files.some((file) => !file.mimeType.startsWith('image/'));
  if (hasNonImage && images.length === 0) {
    throw new Error('Groq no acepta PDF directamente: envia paginas como imagen o texto extraido (texto_pdf/ocr).');
  }

  if (groqVisionModelCache === undefined || groqTextModelCache === null) {
    const resolved = await resolveGroqModels(apiKey);
    groqVisionModelCache = resolved.visionModel ?? null;
    groqTextModelCache = resolved.textModel ?? 'llama-3.1-8b-instant';
  }

  const canUseVision = images.length > 0 && !!groqVisionModelCache;
  const primaryModel = canUseVision
    ? (groqVisionModelCache as string)
    : (Deno.env.get('GROQ_TEXT_MODEL') || groqTextModelCache || 'llama-3.1-8b-instant').trim();

  if (images.length > 0 && !canUseVision) {
    throw new Error('Groq no tiene un modelo de vision disponible (modelos listados). Usa AI_PROVIDER=google o envia el texto extraido del documento.');
  }

  const content: Record<string, unknown>[] = [{ type: 'text', text: prompt.user }];
  if (canUseVision) {
    for (const image of images) {
      content.push({ type: 'image_url', image_url: { url: dataUrl(image) } });
    }
  }

  const fallbackModel = 'llama-3.1-8b-instant';
  const modelsToTry = (!canUseVision && primaryModel !== fallbackModel)
    ? [primaryModel, fallbackModel]
    : [primaryModel];

  let lastError = '';
  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    console.log(`[groq] modelo=${model} vision=${canUseVision} imagenes=${canUseVision ? images.length : 0} intento=${i + 1}`);

    const res = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 4096,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content },
        ],
      }),
    });

    if (res.ok) {
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content || '';
      return { text, model };
    }

    const errText = await res.text();
    lastError = `Groq error ${res.status}: ${errText}`;
    const retryable = res.status === 429 || /rate[_ ]?limit|tokens per minute|tpm|too many requests/i.test(errText);
    if (retryable && i < modelsToTry.length - 1) {
      console.warn(`[groq] ${model} alcanzo limite (${res.status}); reintentando con ${modelsToTry[i + 1]}...`);
      continue;
    }
    throw new Error(lastError);
  }

  throw new Error(lastError || 'Groq no devolvio respuesta');
}

async function callOpenAI(prompt: Prompt, files: AIFile[] = []) {
  const apiKey = getOpenAiApiKey();
  const model = (Deno.env.get('AI_MODEL') || 'gpt-4o-mini').trim();
  if (!apiKey) throw new Error('Falta OPENAI_API_KEY en los secretos de las Edge Functions');
  if (files.some((file) => !file.mimeType.startsWith('image/'))) {
    throw new Error('La extracción OCR de PDF con OpenAI no está soportada por este despliegue. Configura AI_PROVIDER=google o envía el PDF como imágenes.');
  }

  const content: Record<string, unknown>[] = [{ type: 'text', text: prompt.user }];
  for (const file of files) {
    content.push({ type: 'image_url', image_url: { url: dataUrl(file) } });
  }

  const res = await fetch(OPENAI_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey.trim()}` },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 4096,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI error ${res.status}: ${await res.text()}`);
  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content || '';
  return { text, model };
}

export async function callAIWithFiles(prompt: Prompt, files: AIFile[] = []) {
  const provider = getAIProvider();
  const started = Date.now();
  const out = provider === 'groq'
    ? await callGroq(prompt, files)
    : provider === 'openai'
      ? await callOpenAI(prompt, files)
      : await callGemini(prompt, files);
  return { ...out, provider, latencia_ms: Date.now() - started };
}

export async function callAI(prompt: Prompt) {
  return callAIWithFiles(prompt, []);
}

export async function callAIWithFile(prompt: Prompt, file: AIFile) {
  return callAIWithFiles(prompt, [file]);
}
