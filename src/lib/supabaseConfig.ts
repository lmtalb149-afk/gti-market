export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

function cleanEnvValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\r\n\t]+/g, '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

function normalizeSupabaseUrl(raw: unknown): string {
  let cleaned = cleanEnvValue(raw).replace(/\/+$/, '');
  if (!cleaned) return '';
  if (!/^https?:\/\//i.test(cleaned) && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Safely reads Vite/Vercel public Supabase environment variables with
 * sanitization and non-crashing fallbacks so missing or malformed env vars
 * never cause a white screen.
 */
export function getSupabasePublicConfig(): SupabasePublicConfig {
  try {
    const env =
      typeof import.meta !== 'undefined' && import.meta.env
        ? (import.meta.env as Record<string, unknown>)
        : {};
    const url = normalizeSupabaseUrl(
      env.VITE_SUPABASE_URL || env.VITE_SUPABASE_PUBLISHABLE_URL
    );
    const anonKey = cleanEnvValue(
      env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY
    );

    return {
      url,
      anonKey,
      isConfigured: Boolean(url && anonKey),
    };
  } catch {
    return {
      url: '',
      anonKey: '',
      isConfigured: false,
    };
  }
}

export const supabasePublicConfig = getSupabasePublicConfig();
