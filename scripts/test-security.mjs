// Security / RLS test against a LOCAL Supabase stack (npx supabase start).
// Usage: SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/test-security.mjs
// The service-role key is used ONLY here, to create test users. Never put it in the frontend.
import { createClient } from '@supabase/supabase-js';
import { execSync } from 'node:child_process';

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const dbUrl = process.env.DB_URL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
if (!url || !anonKey || !serviceKey) throw new Error('Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY');
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error('Refusing to run against a non-local project');

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, serviceKey, opts);
let failures = 0;
const check = (label, ok, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? '  — ' + extra : ''}`);
  if (!ok) failures++;
};

async function ensureUser(email, password) {
  const { data: list } = await service.auth.admin.listUsers();
  let user = list.users.find((u) => u.email === email);
  if (!user) {
    const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    user = data.user;
  }
  return user;
}

const adminEmail = 'owner.test@sasrart.local';
const userEmail = 'visitor.test@sasrart.local';
const password = 'Test-password-123';
const admin = await ensureUser(adminEmail, password);
await ensureUser(userEmail, password);
execSync(`psql "${dbUrl}" -qc "insert into public.admin_profiles (id, email) values ('${admin.id}', '${adminEmail}') on conflict do nothing"`);

const anon = createClient(url, anonKey, opts);
const visitor = createClient(url, anonKey, opts);
const owner = createClient(url, anonKey, opts);
await visitor.auth.signInWithPassword({ email: userEmail, password });
await owner.auth.signInWithPassword({ email: adminEmail, password });

// Public sign-up must be disabled
{
  const c = createClient(url, anonKey, opts);
  const { error } = await c.auth.signUp({ email: `new${Date.now()}@sasrart.local`, password });
  check('public sign-up is disabled', !!error, error?.message);
}

// Owner creates a hidden (draft) product
const slug = `rls-test-${Date.now()}`;
const { data: draft, error: insErr } = await owner.from('products')
  .insert({ name: 'RLS test draft', slug, status: 'hidden', price: 1500 }).select().single();
check('admin can insert product', !insErr, insErr?.message);
await owner.from('product_images').insert({ product_id: draft.id, path: 'products/x/test.webp', sort_order: 0 });

for (const [who, client] of [['anon', anon], ['signed-in non-admin', visitor]]) {
  const { data: rows } = await client.from('products').select('id').eq('id', draft.id);
  check(`${who} cannot read hidden product`, rows?.length === 0);
  const { data: imgs } = await client.from('product_images').select('id').eq('product_id', draft.id);
  check(`${who} cannot read hidden product images`, imgs?.length === 0);
  const { error: e1 } = await client.from('products').insert({ name: 'hack', slug: `hack-${Date.now()}`, status: 'available' });
  check(`${who} cannot insert product`, !!e1, e1?.message);
  const { data: upd } = await client.from('products').update({ name: 'hacked' }).eq('slug', 'demo-ring-01').select();
  check(`${who} cannot update product`, !upd || upd.length === 0);
  const { data: del } = await client.from('products').delete().eq('slug', 'demo-ring-01').select();
  check(`${who} cannot delete product`, !del || del.length === 0);
  const { data: s } = await client.from('site_settings').update({ brand_name: 'hacked' }).eq('id', 1).select();
  check(`${who} cannot change site settings`, !s || s.length === 0);
  const { error: e2 } = await client.from('categories').insert({ name: 'x', slug: `x-${Date.now()}` });
  check(`${who} cannot create category`, !!e2);
  const { data: ap } = await client.from('admin_profiles').select('*');
  check(`${who} cannot list admin profiles`, !ap || ap.length === 0);
  const { error: e3 } = await client.storage.from('media').upload(`products/hack-${Date.now()}.png`, new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }));
  check(`${who} cannot upload images`, !!e3, e3?.message);
}

// Visitor (non-admin) cannot make themselves an admin
{
  const { data: { user } } = await visitor.auth.getUser();
  const { error } = await visitor.from('admin_profiles').insert({ id: user.id, email: userEmail });
  check('non-admin cannot insert admin profile', !!error, error?.message);
}

// Public can read published content
{
  const { data } = await anon.from('products').select('id, status').neq('status', 'hidden');
  check('anon reads published products', data?.length > 0, `${data?.length} rows`);
  const { data: hiddenAny } = await anon.from('products').select('id').eq('status', 'hidden');
  check('anon sees zero hidden products', hiddenAny?.length === 0);
  const { data: s } = await anon.from('site_settings').select('brand_name').single();
  check('anon reads site settings', s?.brand_name === 'SASRART');
}

// Hiding a category hides its products from the public
{
  const { data: cat } = await owner.from('categories').select('id').eq('slug', 'rings').single();
  await owner.from('categories').update({ is_visible: false }).eq('id', cat.id);
  const { data } = await anon.from('products').select('id').eq('category_id', cat.id);
  check('products in hidden category are not public', data?.length === 0);
  await owner.from('categories').update({ is_visible: true }).eq('id', cat.id);
}

// Validation constraints
{
  const { error: e1 } = await owner.from('products').insert({ name: 'bad', slug: `bad-${Date.now()}`, price: 100, discount_price: 200 });
  check('discount must be lower than price', !!e1, e1?.message);
  const { error: e2 } = await owner.from('site_settings').update({ whatsapp_number: '+91 abc' }).eq('id', 1);
  check('WhatsApp number format validated', !!e2, e2?.message);
  const { error: e3 } = await owner.from('categories').delete().eq('slug', 'earrings');
  check('category with products cannot be deleted', !!e3, e3?.message);
}

// Admin storage upload + public URL
{
  const path = `tests/${Date.now()}.png`;
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
  const { error } = await owner.storage.from('media').upload(path, new Blob([png], { type: 'image/png' }));
  check('admin can upload image', !error, error?.message);
  const { error: badType } = await owner.storage.from('media').upload(`tests/${Date.now()}.txt`, new Blob(['hi'], { type: 'text/plain' }));
  check('non-image upload rejected', !!badType, badType?.message);
  const pub = owner.storage.from('media').getPublicUrl(path).data.publicUrl;
  const res = await fetch(pub);
  check('uploaded image is publicly viewable', res.ok);
  await owner.storage.from('media').remove([path]);
}

// Clean up
await owner.from('products').delete().eq('id', draft.id);
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll security checks passed');
process.exit(failures ? 1 : 0);
