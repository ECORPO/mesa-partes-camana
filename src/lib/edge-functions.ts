import { supabase } from './supabase';
import { getErrorMessage } from './errors';

async function extractFunctionError(error: unknown) {
  let msg = getErrorMessage(error);
  try {
    const ctx = (error as any).context;
    if (ctx && typeof ctx.json === 'function') {
      const j = await ctx.json();
      if (j?.error) msg = j.error;
    } else if (ctx && typeof ctx.text === 'function') {
      const text = await ctx.text();
      if (text) msg = text;
    }
  } catch {
    /* ignore */
  }
  return msg;
}

export async function invokeFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) throw new Error(await extractFunctionError(error));
  return data as T;
}

export async function invokeFunctionText(name: string, body: Record<string, unknown>): Promise<string> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) throw new Error(await extractFunctionError(error));
  if (typeof data !== 'string') throw new Error('La función no devolvió una respuesta de texto válida.');
  return data;
}
