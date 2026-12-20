const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });

export function formatINR(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return inr.format(n);
}

export function effectivePrice(p) {
  if (!p) return null;
  if (p.discount_price !== null && p.discount_price !== undefined && p.discount_price !== '') return Number(p.discount_price);
  if (p.price !== null && p.price !== undefined && p.price !== '') return Number(p.price);
  return null;
}

export function priceLabel(p) {
  return formatINR(effectivePrice(p)) || 'Price on request';
}

export const STATUS_LABELS = { available: 'Available', sold_out: 'Sold out', hidden: 'Hidden' };

export function slugify(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';
}

export function randomSuffix() {
  return Math.random().toString(36).slice(2, 6);
}

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (crypto.getRandomValues(new Uint8Array(1))[0] & 15);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
}

export function paragraphs(text) {
  return String(text || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
}

export function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
