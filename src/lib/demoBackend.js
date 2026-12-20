// DEMO MODE ONLY — a self-contained stand-in for Supabase that keeps data in
// this browser (localStorage). It is used when the site runs without Supabase
// keys (local preview). Production always uses supabaseBackend.js.
import { BASE } from './config.js';
import { slugify, randomSuffix, uuid } from './format.js';

const KEY = 'sasrart:demo-db:v1';
const SESSION_KEY = 'sasrart:demo-session';
const delay = (v) => new Promise((r) => setTimeout(() => r(v), 60));
const clone = (v) => JSON.parse(JSON.stringify(v));

function seed() {
  const now = Date.now();
  const cats = [
    ['Earrings', 'earrings', 'Handmade earrings.'],
    ['Necklaces', 'necklaces', 'Handmade necklaces and pendants.'],
    ['Bracelets', 'bracelets', 'Handmade bracelets.'],
    ['Rings', 'rings', 'Handmade rings.'],
    ['Paintings', 'paintings', 'Original paintings.'],
    ['Artwork', 'artwork', 'Original artwork.'],
    ['Handmade Gifts', 'handmade-gifts', 'Handmade pieces for gifting.'],
    ['Custom Creations', 'custom-creations', 'Pieces made to order. Request yours on WhatsApp.'],
  ];
  const img = ['earrings', 'necklaces', 'bracelets', 'rings', 'paintings', 'artwork', 'gifts', 'custom'];
  const categories = cats.map(([name, slug, description], i) => ({
    id: uuid(), name, slug, description, image_path: `/placeholders/${img[i]}-1.svg`, sort_order: i + 1, is_visible: true,
    created_at: new Date(now).toISOString(),
  }));
  const names = [
    ['Demo Earrings 01', 0, true], ['Demo Earrings 02', 0, false], ['Demo Necklace 01', 1, true], ['Demo Necklace 02', 1, false],
    ['Demo Bracelet 01', 2, false], ['Demo Bracelet 02', 2, false], ['Demo Ring 01', 3, true], ['Demo Ring 02', 3, false],
    ['Demo Painting 01', 4, true], ['Demo Painting 02', 4, false], ['Demo Artwork 01', 5, false], ['Demo Artwork 02', 5, true],
    ['Demo Gift 01', 6, true], ['Demo Gift 02', 6, false], ['Demo Custom Piece 01', 7, false], ['Demo Custom Piece 02', 7, false],
  ];
  const products = [];
  const product_images = [];
  names.forEach(([name, ci, featured], i) => {
    const id = uuid();
    products.push({
      id, name, slug: slugify(name),
      description: 'Demo product shown with a placeholder image. Replace it with your own photos, description, price, materials and dimensions from the admin dashboard.',
      price: null, discount_price: null, materials: null, dimensions: null,
      category_id: categories[ci].id, status: name === 'Demo Bracelet 02' ? 'sold_out' : 'available',
      is_featured: featured, is_demo: true, created_at: new Date(now - (i + 1) * 3600e3).toISOString(),
    });
    [1, 2, 3].forEach((n) => product_images.push({ id: uuid(), product_id: id, path: `/placeholders/${img[ci]}-${n}.svg`, alt: `Placeholder image for ${name}`, sort_order: n - 1 }));
  });
  const faqs = [
    ['How do I buy a piece?', 'Tap “Enquire on WhatsApp” on any product. A message with the product name and price opens in WhatsApp, and we will reply with details.'],
    ['Can I pay online on the website?', 'No. There is no online checkout. Purchases and payments are arranged directly over WhatsApp.'],
    ['Do you make custom art or jewelry?', 'Yes. Use the Custom Order page to describe what you would like and your budget; it is sent to us on WhatsApp.'],
    ['Do I need an account?', 'No account is needed. You can save favourites on your device with the heart icon.'],
    ['How do I ask about delivery?', 'Send us a message on WhatsApp and we will share the details for your location.'],
  ].map(([question, answer], i) => ({ id: uuid(), question, answer, sort_order: i + 1, is_visible: true, created_at: new Date(now).toISOString() }));
  const site_settings = {
    id: 1, brand_name: 'SASRART', tagline: 'Art to admire. Jewelry to treasure.',
    hero_heading: 'Art to admire. Jewelry to treasure.',
    hero_subheading: 'Original art and handmade jewelry by Sahasra Upparapally.',
    hero_images: ['/placeholders/hero-1.svg', '/placeholders/hero-2.svg', '/placeholders/hero-3.svg'],
    intro_heading: 'Made by hand, one piece at a time.',
    intro_body: 'SASRART brings together original artwork and handmade jewelry. Browse the collections, save your favourites, and message us on WhatsApp to enquire or to request something made just for you.',
    about_heading: 'Sahasra Upparapally',
    about_body: 'Sahasra Upparapally is the artist behind SASRART, where she creates original art and handmade jewelry.\n\n[Placeholder: add your own story here from the admin dashboard → Website content → About the artist.]',
    about_process: 'Idea — A piece begins with an idea: a colour, a shape, or a request from you.\nMaking — Each piece is made by hand.\nFinishing — The finished piece is photographed and shared here and on Instagram.',
    about_image: '/placeholders/about.svg',
    featured_category_ids: [categories[0].id, categories[1].id, categories[4].id],
    instagram_url: 'https://www.instagram.com/sasrarts/', whatsapp_number: '917386232511',
    email: null, location: null, business_hours: null,
    footer_note: 'Every piece is handmade. Enquiries and orders are handled on WhatsApp.',
  };
  return { categories, products, product_images, faqs, site_settings };
}

let db = load();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  const s = seed();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
  return s;
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch (e) {
    if (!/quota/i.test(e?.name || '')) return; // storage unavailable: keep changes in memory only
    throw new Error('Demo storage is full. In demo mode images are kept in this browser; remove some images or reset the demo.');
  }
}
export function resetDemo() {
  db = seed(); save();
}

export function friendlyError(e) { return e?.message || String(e); }

export function imageUrl(path) {
  if (!path) return '';
  if (/^(https?:|blob:|data:)/.test(path)) return path;
  return BASE.replace(/\/$/, '') + (path.startsWith('/') ? path : `/${path}`);
}

const effective = (p) => (p.discount_price ?? p.price ?? null);
function hydrate(p) {
  const category = db.categories.find((c) => c.id === p.category_id) || null;
  const images = db.product_images.filter((i) => i.product_id === p.id).sort((a, b) => a.sort_order - b.sort_order);
  return clone({ ...p, effective_price: effective(p), category: category && { id: category.id, name: category.name, slug: category.slug, is_visible: category.is_visible }, images });
}
const isPublic = (p) => p.status !== 'hidden' && (!p.category_id || db.categories.find((c) => c.id === p.category_id)?.is_visible);
const mem = {};
const sess = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return mem[k] ?? null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { mem[k] = v; } },
  del: (k) => { try { sessionStorage.removeItem(k); } catch { delete mem[k]; } },
};
const isAdmin = () => Boolean(sess.get(SESSION_KEY));

export async function getSettings() { return delay(clone(db.site_settings)); }

export async function listCategories({ includeHidden = false } = {}) {
  const rows = db.categories
    .filter((c) => includeHidden || c.is_visible)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((c) => ({ ...c, product_count: db.products.filter((p) => p.category_id === c.id && (includeHidden || isPublic(p))).length }));
  return delay(clone(rows));
}

export async function listProducts({ search, categoryId, minPrice, maxPrice, availability, sort = 'newest', featured, limit, ids, includeHidden = false, status } = {}) {
  let rows = db.products.filter((p) => (includeHidden && isAdmin() ? true : isPublic(p)));
  if (status) rows = rows.filter((p) => p.status === status);
  if (search?.trim()) rows = rows.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()));
  if (categoryId) rows = rows.filter((p) => p.category_id === categoryId);
  if (availability === 'available' || availability === 'sold_out') rows = rows.filter((p) => p.status === availability);
  if (minPrice !== undefined && minPrice !== '' && minPrice !== null) rows = rows.filter((p) => effective(p) !== null && effective(p) >= Number(minPrice));
  if (maxPrice !== undefined && maxPrice !== '' && maxPrice !== null) rows = rows.filter((p) => effective(p) !== null && effective(p) <= Number(maxPrice));
  if (featured) rows = rows.filter((p) => p.is_featured);
  if (ids) rows = rows.filter((p) => ids.includes(p.id));
  const byDate = (a, b) => b.created_at.localeCompare(a.created_at);
  const nullLast = (a, b, dir) => {
    const x = effective(a), y = effective(b);
    if (x === null && y === null) return byDate(a, b);
    if (x === null) return 1;
    if (y === null) return -1;
    return dir * (x - y) || byDate(a, b);
  };
  if (sort === 'price_asc') rows.sort((a, b) => nullLast(a, b, 1));
  else if (sort === 'price_desc') rows.sort((a, b) => nullLast(a, b, -1));
  else if (sort === 'name') rows.sort((a, b) => a.name.localeCompare(b.name));
  else rows.sort(byDate);
  if (limit) rows = rows.slice(0, limit);
  return delay(rows.map(hydrate));
}

export async function getProduct({ slug, id }) {
  const p = db.products.find((x) => (id ? x.id === id : x.slug === slug));
  if (!p || (!isPublic(p) && !isAdmin())) return delay(null);
  return delay(hydrate(p));
}

export async function listFaqs({ includeHidden = false } = {}) {
  return delay(clone(db.faqs.filter((f) => includeHidden || f.is_visible).sort((a, b) => a.sort_order - b.sort_order)));
}

// ------------------------------------------------------------ auth (demo)
const authListeners = new Set();
function demoSession() {
  const email = sess.get(SESSION_KEY);
  return email ? { user: { id: 'demo-owner', email } } : null;
}
export async function getSession() { return demoSession(); }
export function onAuthChange(cb) { authListeners.add(cb); return () => authListeners.delete(cb); }
export async function checkIsAdmin(userId) { return userId === 'demo-owner'; }
export async function signIn(email) {
  sess.set(SESSION_KEY, email || 'demo@owner');
  const s = demoSession();
  authListeners.forEach((l) => l('SIGNED_IN', s));
  return s;
}
export async function signOut() {
  sess.del(SESSION_KEY);
  authListeners.forEach((l) => l('SIGNED_OUT', null));
}
export async function requestPasswordReset() { return delay(); }
export async function updatePassword() { return delay(); }

function requireAdmin() {
  if (!isAdmin()) throw new Error('You do not have permission to do this. Please sign in again.');
}

// ------------------------------------------------------------ storage (demo: data URLs)
export async function uploadImage(blob) {
  requireAdmin();
  const dataUrl = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read image.'));
    r.readAsDataURL(blob);
  });
  return dataUrl;
}
export async function removeImages() { return delay(); }

// ------------------------------------------------------------ admin writes
function uniqueSlug(list, name, selfId) {
  const base = slugify(name);
  let s = base;
  while (list.some((x) => x.slug === s && x.id !== selfId)) s = `${base}-${randomSuffix()}`;
  return s;
}

export async function saveProduct(fields, images) {
  requireAdmin();
  const price = fields.price === '' || fields.price === null ? null : Number(fields.price);
  const discount = fields.discount_price === '' || fields.discount_price === null ? null : Number(fields.discount_price);
  if (discount !== null && (price === null || discount >= price)) throw new Error('The discount price must be lower than the regular price.');
  const row = {
    name: fields.name.trim(), description: fields.description?.trim() || null, price, discount_price: discount,
    materials: fields.materials?.trim() || null, dimensions: fields.dimensions?.trim() || null,
    category_id: fields.category_id || null, status: fields.status, is_featured: Boolean(fields.is_featured), is_demo: Boolean(fields.is_demo),
  };
  let id = fields.id;
  const existing = db.products.find((p) => p.id === id);
  if (existing) Object.assign(existing, row);
  else {
    id = id || uuid();
    db.products.push({ ...row, id, slug: uniqueSlug(db.products, row.name), created_at: new Date().toISOString() });
  }
  db.product_images = db.product_images.filter((i) => i.product_id !== id);
  images.forEach((img, i) => db.product_images.push({ id: uuid(), product_id: id, path: img.path, alt: img.alt || row.name, sort_order: i }));
  save();
  return getProduct({ id });
}

export async function updateProductFields(id, patch) {
  requireAdmin();
  Object.assign(db.products.find((p) => p.id === id), patch); save(); return delay();
}

export async function deleteProduct(id) {
  requireAdmin();
  db.products = db.products.filter((p) => p.id !== id);
  db.product_images = db.product_images.filter((i) => i.product_id !== id);
  save(); return delay();
}

export async function saveCategory(fields) {
  requireAdmin();
  const row = { name: fields.name.trim(), description: fields.description?.trim() || null, image_path: fields.image_path || null, is_visible: fields.is_visible !== false };
  if (fields.id) Object.assign(db.categories.find((c) => c.id === fields.id), row);
  else db.categories.push({ ...row, id: uuid(), slug: uniqueSlug(db.categories, row.name), sort_order: Math.max(0, ...db.categories.map((c) => c.sort_order)) + 1, created_at: new Date().toISOString() });
  save(); return delay();
}

export async function deleteCategory(id) {
  requireAdmin();
  if (db.products.some((p) => p.category_id === id)) throw new Error('This category still has products. Move or delete them first.');
  db.categories = db.categories.filter((c) => c.id !== id);
  db.site_settings.featured_category_ids = db.site_settings.featured_category_ids.filter((x) => x !== id);
  save(); return delay();
}

export async function reorder(table, ids) {
  requireAdmin();
  ids.forEach((id, i) => { const r = db[table].find((x) => x.id === id); if (r) r.sort_order = i + 1; });
  save(); return delay();
}

export async function saveSettings(patch) {
  requireAdmin();
  if (patch.whatsapp_number !== undefined && !/^[0-9]{10,15}$/.test(patch.whatsapp_number)) throw new Error('The WhatsApp number must contain 10–15 digits, including the country code (e.g. 917386232511).');
  Object.assign(db.site_settings, patch); save(); return delay(clone(db.site_settings));
}

export async function saveFaq(fields) {
  requireAdmin();
  const row = { question: fields.question.trim(), answer: fields.answer.trim(), is_visible: fields.is_visible !== false };
  if (fields.id) Object.assign(db.faqs.find((f) => f.id === fields.id), row);
  else db.faqs.push({ ...row, id: uuid(), sort_order: Math.max(0, ...db.faqs.map((f) => f.sort_order)) + 1, created_at: new Date().toISOString() });
  save(); return delay();
}

export async function deleteFaq(id) {
  requireAdmin();
  db.faqs = db.faqs.filter((f) => f.id !== id); save(); return delay();
}

export async function getStats() {
  requireAdmin();
  const p = db.products;
  return delay({
    total: p.length,
    available: p.filter((x) => x.status === 'available').length,
    soldOut: p.filter((x) => x.status === 'sold_out').length,
    hidden: p.filter((x) => x.status === 'hidden').length,
    categories: db.categories.length,
    recent: await listProducts({ includeHidden: true, limit: 6 }),
  });
}
