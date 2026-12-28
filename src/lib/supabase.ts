import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ProofAttachment } from '../types';

export interface SupabaseConfig {
  url: string;
  key: string;
  source: 'env' | 'local';
}

const RUNTIME_KEY = 'the-living-planner-supabase-config-v1';
export const PROOF_BUCKET = 'proof-files';

function validUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export function readRuntimeConfig(): SupabaseConfig | null {
  try {
    const raw = localStorage.getItem(RUNTIME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { url?: string; key?: string };
    if (parsed.url && parsed.key && validUrl(parsed.url)) {
      return { url: parsed.url.replace(/\/$/, ''), key: parsed.key, source: 'local' };
    }
  } catch {
    // ignore malformed local config
  }
  return null;
}

export function writeRuntimeConfig(url: string, key: string): SupabaseConfig {
  const cleanUrl = url.trim().replace(/\/$/, '');
  const cleanKey = key.trim();
  if (!validUrl(cleanUrl)) throw new Error('Enter a valid Supabase project URL (https://…).');
  if (cleanKey.length < 20) throw new Error('Enter the project’s anon/public key.');
  if (cleanKey.startsWith('sb_secret') || cleanKey.includes('service_role')) {
    throw new Error('Never use a secret or service-role key in the browser. Use the anon/public key instead.');
  }
  localStorage.setItem(RUNTIME_KEY, JSON.stringify({ url: cleanUrl, key: cleanKey }));
  return { url: cleanUrl, key: cleanKey, source: 'local' };
}

export function clearRuntimeConfig(): void {
  localStorage.removeItem(RUNTIME_KEY);
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (envUrl && envKey && validUrl(envUrl)) {
    return { url: envUrl.replace(/\/$/, ''), key: envKey, source: 'env' };
  }
  return readRuntimeConfig();
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config) return null;
  const signature = `${config.url}|${config.key}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(config.url, config.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    cachedSignature = signature;
  }
  return cachedClient;
}

export function resetSupabaseClientCache(): void {
  cachedClient = null;
  cachedSignature = '';
}

export function friendlySupabaseError(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown cloud error';
  const lower = message.toLowerCase();
  if (lower.includes('relation') && lower.includes('does not exist')) {
    return 'The planner tables are missing. Run supabase/schema.sql in your Supabase SQL editor first.';
  }
  if (lower.includes('row-level security') || lower.includes('policy')) {
    return 'Supabase blocked the request with Row Level Security. Check that supabase/schema.sql was applied.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Could not reach Supabase. You appear to be offline — changes remain safe on this device.';
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Supabase rate limit reached. Please wait a moment and try again.';
  }
  return message;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
}

/** Uploads a proof attachment to Supabase Storage when configured and signed in. Returns its storage path. */
export async function uploadProofAttachment(attachment: ProofAttachment): Promise<string | undefined> {
  if (!attachment.dataUrl) return undefined;
  const client = getSupabaseClient();
  if (!client) return undefined;
  const { data } = await client.auth.getUser();
  const user = data.user;
  if (!user) return undefined;
  try {
    const blob = await (await fetch(attachment.dataUrl)).blob();
    const path = `${user.id}/${attachment.id}-${sanitizeFileName(attachment.name)}`;
    const { error } = await client.storage.from(PROOF_BUCKET).upload(path, blob, {
      upsert: true,
      contentType: attachment.type || 'application/octet-stream',
    });
    if (error) return undefined;
    return path;
  } catch {
    return undefined;
  }
}
