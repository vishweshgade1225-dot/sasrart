// Visitor favourites are stored on the visitor's own device only (localStorage).
import { useSyncExternalStore } from 'react';

const KEY = 'sasrart:favorites';
const listeners = new Set();

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 200) : [];
  } catch {
    return [];
  }
}

let cache = typeof window !== 'undefined' ? read() : [];

function write(list) {
  cache = list;
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { cache = read(); listeners.forEach((l) => l()); }
  });
}

export function toggleFavorite(id) {
  write(cache.includes(id) ? cache.filter((x) => x !== id) : [id, ...cache]);
}

export function useFavorites() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => cache,
    () => [],
  );
}
