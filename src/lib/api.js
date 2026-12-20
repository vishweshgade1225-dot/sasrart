// Single entry point for all data access. Uses Supabase in production and the
// in-browser demo store only when DEMO_MODE is on (see config.js).
import { DEMO_MODE } from './config.js';

const backend = DEMO_MODE ? await import('./demoBackend.js') : await import('./supabaseBackend.js');

export const api = backend;
export const imageUrl = backend.imageUrl;
export const friendlyError = backend.friendlyError;
