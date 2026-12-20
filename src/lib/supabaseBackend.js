import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, MEDIA_BUCKET, BASE } from './config.js';
import { slugify, randomSuffix, uuid } from './format.js';
import { extensionFor } from './image.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'sasrart-admin-auth' },
});

const PRODUCT_SELECT = '*, category:categories(id, name, slug, is_visible), images:product_images(id, path, alt, sort_order)';

function fail(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return;
  const msg = friendlyError(error) || fallback;
  const e = new Error(msg);
  e.cause = error;
  throw e;
}

export function friendlyError(error) {
  const m = error?.message || String(error || '');
  if (/discount_below_price/.test(m)) return 'The discount price must be lower than the regular price.';
  if (/whatsapp_number/.test(m)) return 'The WhatsApp number must contain 10–15 digits, including the country code (e.g. 917386232511).';
  if (/instagram_url/.test(m)) return 'Please enter a full Instagram link, like https://www.instagram.com/sasrarts/';
  if (/products_category_id_fkey/.test(m)) return 'This category still has products. Move or delete them first.';
  if (/duplicate key|23505/.test(m)) return 'An item with this name already exists.';
  if (/row-level security|permission denied/.test(m)) return 'You do not have permission to do this. Please sign in again.';
  if (/Invalid login credentials/.test(m)) return 'Incorrect email or password.';
  if (/Failed to fetch|NetworkError/.test(m)) return 'Could not reach the server. Check your internet connection.';
  if (/check constraint/.test(m)) return 'Some of the information is not valid. Please check the form.';
  return m;
}

function normalizeProduct(p) {
  if (!p) return p;
  return { ...p, images: [...(p.images || [])].sort((a, b) => a.sort_order - b.sort_order) };
}

export function imageUrl(path) {
  if (!path) return '';
  if (/^(https?:|blob:|data:)/.test(path)) return path;
  if (path.startsWith('/')) return BASE.replace(/\/$/, '') + path;
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

// ---------------------------------------------------------------- public reads

export async function getSettings() {
  const { data, error } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle();
  fail(error);
  return data;
}

export async function listCategories({ includeHidden = false } = {}) {
  let q = supabase.from('categories').select('*, products(count)').order('sort_order').order('name');
  if (!includeHidden) q = q.eq('is_visible', true);
  const { data, error } = await q;
  fail(error);
  return (data || []).map((c) => ({ ...c, product_count: c.products?.[0]?.count ?? 0, products: undefined }));
}

function escapeLike(s) {
  return s.replace(/[\\%_]/g, (m) => '\\' + m);
}

export async function listProducts({
  search, categoryId, minPrice, maxPrice, availability, sort = 'newest',
  featured, limit, ids, includeHidden = false, status,
} = {}) {
  let q = supabase.from('products').select(PRODUCT_SELECT);
  if (!includeHidden) q = q.neq('status', 'hidden');
  if (status) q = q.eq('status', status);
  if (search?.trim()) q = q.ilike('name', `%${escapeLike(search.trim())}%`);
  if (categoryId) q = q.eq('category_id', categoryId);
  if (availability === 'available' || availability === 'sold_out') q = q.eq('status', availability);
  if (minPrice !== undefined && minPrice !== '' && minPrice !== null) q = q.gte('effective_price', Number(minPrice));
  if (maxPrice !== undefined && maxPrice !== '' && maxPrice !== null) q = q.lte('effective_price', Number(maxPrice));
  if (featured) q = q.eq('is_featured', true);
  if (ids) q = q.in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']);
  if (sort === 'price_asc') q = q.order('effective_price', { ascending: true, nullsFirst: false });
  else if (sort === 'price_desc') q = q.order('effective_price', { ascending: false, nullsFirst: false });
  else if (sort === 'name') q = q.order('name');
  q = q.order('created_at', { ascending: false });
  if (limit) q = q.limit(limit);
  const { data, error } = await q;
  fail(error);
  let rows = (data || []).map(normalizeProduct);
  if (!includeHidden) rows = rows.filter((p) => !p.category || p.category.is_visible);
  return rows;
}

export async function getProduct({ slug, id }) {
  let q = supabase.from('products').select(PRODUCT_SELECT);
  q = id ? q.eq('id', id) : q.eq('slug', slug);
  const { data, error } = await q.maybeSingle();
  fail(error);
  return normalizeProduct(data);
}

export async function listFaqs({ includeHidden = false } = {}) {
  let q = supabase.from('faqs').select('*').order('sort_order').order('created_at');
  if (!includeHidden) q = q.eq('is_visible', true);
  const { data, error } = await q;
  fail(error);
  return data || [];
}

// ---------------------------------------------------------------- auth

export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export function onAuthChange(cb) {
  const { data } = supabase.auth.onAuthStateChange((event, session) => cb(event, session));
  return () => data.subscription.unsubscribe();
}

export async function checkIsAdmin(userId) {
  if (!userId) return false;
  const { data, error } = await supabase.from('admin_profiles').select('id').eq('id', userId).maybeSingle();
  if (error) return false;
  return Boolean(data);
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  fail(error);
  return data.session;
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function requestPasswordReset(email, redirectTo) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  fail(error);
}

export async function updatePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  fail(error);
}

// ---------------------------------------------------------------- storage

export async function uploadImage(blob, folder) {
  const path = `${folder}/${uuid()}.${extensionFor(blob.type)}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, {
    contentType: blob.type, cacheControl: '31536000', upsert: false,
  });
  fail(error, 'Image upload failed.');
  return path;
}

export async function removeImages(paths) {
  const keys = (paths || []).filter((p) => p && !/^(https?:|\/|blob:|data:)/.test(p));
  if (!keys.length) return;
  await supabase.storage.from(MEDIA_BUCKET).remove(keys);
}

// ---------------------------------------------------------------- admin writes

async function insertWithUniqueSlug(table, row) {
  const base = slugify(row.name);
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${randomSuffix()}`;
    const { data, error } = await supabase.from(table).insert({ ...row, slug }).select().single();
    if (!error) return data;
    if (!/duplicate key/.test(error.message) || !/slug/.test(error.message)) fail(error);
  }
  throw new Error('Could not create a unique web address for this item.');
}

/** images: ordered array of { path, alt } (already uploaded) */
export async function saveProduct(fields, images) {
  const row = {
    name: fields.name.trim(),
    description: fields.description?.trim() || null,
    price: fields.price === '' || fields.price === null ? null : Number(fields.price),
    discount_price: fields.discount_price === '' || fields.discount_price === null ? null : Number(fields.discount_price),
    materials: fields.materials?.trim() || null,
    dimensions: fields.dimensions?.trim() || null,
    category_id: fields.category_id || null,
    status: fields.status,
    is_featured: Boolean(fields.is_featured),
    is_demo: Boolean(fields.is_demo),
  };
  let product;
  let removedPaths = [];
  if (fields.id && fields.exists) {
    const { data: old } = await supabase.from('product_images').select('path').eq('product_id', fields.id);
    const { data, error } = await supabase.from('products').update(row).eq('id', fields.id).select().single();
    fail(error);
    product = data;
    const keep = new Set(images.map((i) => i.path));
    removedPaths = (old || []).map((o) => o.path).filter((p) => !keep.has(p));
  } else {
    product = await insertWithUniqueSlug('products', { ...row, id: fields.id || uuid() });
  }
  const { error: delErr } = await supabase.from('product_images').delete().eq('product_id', product.id);
  fail(delErr);
  if (images.length) {
    const { error: imgErr } = await supabase.from('product_images').insert(
      images.map((img, i) => ({ product_id: product.id, path: img.path, alt: img.alt || product.name, sort_order: i })),
    );
    fail(imgErr);
  }
  await removeImages(removedPaths);
  return getProduct({ id: product.id });
}

export async function updateProductFields(id, patch) {
  const { error } = await supabase.from('products').update(patch).eq('id', id);
  fail(error);
}

export async function deleteProduct(id) {
  const { data: imgs } = await supabase.from('product_images').select('path').eq('product_id', id);
  const { error } = await supabase.from('products').delete().eq('id', id);
  fail(error);
  await removeImages((imgs || []).map((i) => i.path));
}

export async function saveCategory(fields) {
  const row = {
    name: fields.name.trim(),
    description: fields.description?.trim() || null,
    image_path: fields.image_path || null,
    is_visible: fields.is_visible !== false,
  };
  if (fields.id) {
    const { data, error } = await supabase.from('categories').update(row).eq('id', fields.id).select().single();
    fail(error);
    return data;
  }
  const { data: last } = await supabase.from('categories').select('sort_order').order('sort_order', { ascending: false }).limit(1);
  return insertWithUniqueSlug('categories', { ...row, sort_order: (last?.[0]?.sort_order ?? 0) + 1 });
}

export async function deleteCategory(id) {
  const { data: cat } = await supabase.from('categories').select('image_path').eq('id', id).maybeSingle();
  const { error } = await supabase.from('categories').delete().eq('id', id);
  fail(error);
  if (cat?.image_path) await removeImages([cat.image_path]);
}

export async function reorder(table, ids) {
  const results = await Promise.all(ids.map((id, i) => supabase.from(table).update({ sort_order: i + 1 }).eq('id', id)));
  fail(results.find((r) => r.error)?.error);
}

export async function saveSettings(patch) {
  const { data, error } = await supabase.from('site_settings').update(patch).eq('id', 1).select().single();
  fail(error);
  return data;
}

export async function saveFaq(fields) {
  const row = { question: fields.question.trim(), answer: fields.answer.trim(), is_visible: fields.is_visible !== false };
  if (fields.id) {
    const { error } = await supabase.from('faqs').update(row).eq('id', fields.id);
    fail(error);
    return;
  }
  const { data: last } = await supabase.from('faqs').select('sort_order').order('sort_order', { ascending: false }).limit(1);
  const { error } = await supabase.from('faqs').insert({ ...row, sort_order: (last?.[0]?.sort_order ?? 0) + 1 });
  fail(error);
}

export async function deleteFaq(id) {
  const { error } = await supabase.from('faqs').delete().eq('id', id);
  fail(error);
}

export async function getStats() {
  const count = (q) => q.then(({ count: c, error }) => { fail(error); return c || 0; });
  const head = { count: 'exact', head: true };
  const [total, available, soldOut, hidden, categories, recent] = await Promise.all([
    count(supabase.from('products').select('id', head)),
    count(supabase.from('products').select('id', head).eq('status', 'available')),
    count(supabase.from('products').select('id', head).eq('status', 'sold_out')),
    count(supabase.from('products').select('id', head).eq('status', 'hidden')),
    count(supabase.from('categories').select('id', head)),
    listProducts({ includeHidden: true, limit: 6 }),
  ]);
  return { total, available, soldOut, hidden, categories, recent };
}
