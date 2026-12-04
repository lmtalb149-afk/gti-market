export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

/**
 * Safely reads Vite/Vercel public Supabase environment variables with
 * non-crashing fallbacks so missing env vars never cause a white screen.
 */
export function getSupabasePublicConfig(): SupabasePublicConfig {
  try {
    const env =
      typeof import.meta !== 'undefined' && import.meta.env
        ? (import.meta.env as Record<string, unknown>)
        : {};
    const url = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';
    const anonKey =
      typeof env.VITE_SUPABASE_ANON_KEY === 'string' ? env.VITE_SUPABASE_ANON_KEY.trim() : '';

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
