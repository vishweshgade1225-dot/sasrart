const env = import.meta.env;

export const SUPABASE_URL = env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY || '';
export const HAS_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// Demo mode: only when explicitly requested, or in local development without Supabase keys.
export const DEMO_MODE = env.VITE_DEMO_MODE === 'true' || (!HAS_SUPABASE && env.DEV);
export const MISCONFIGURED = !HAS_SUPABASE && !DEMO_MODE;

export const BASE = env.BASE_URL || '/';
export const USE_HASH_ROUTER = env.VITE_ROUTER === 'hash';
export const SITE_URL = (env.VITE_SITE_URL || '').replace(/\/$/, '');
export const MEDIA_BUCKET = 'media';

export function absoluteUrl(path = '/') {
  const origin = SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  const base = BASE.replace(/\/$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return USE_HASH_ROUTER ? `${origin}${base}/#${p}` : `${origin}${base}${p}`;
}
