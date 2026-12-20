// End-to-end browser test of the public site and the owner dashboard.
// Requires: local Supabase (npx supabase start), the site running (npm run build && npm run preview),
// and an admin user (scripts/test-security.mjs creates owner.test@sasrart.local).
// Usage: BASE_URL=http://127.0.0.1:4173 node scripts/test-e2e.mjs
import { createRequire } from 'node:module';
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173';
const MAILPIT = process.env.MAILPIT_URL || 'http://127.0.0.1:54324';
const ADMIN = { email: 'owner.test@sasrart.local', password: process.env.ADMIN_PASSWORD || 'Test-password-123' };
const VISITOR = { email: 'visitor.test@sasrart.local', password: 'Test-password-123' };
const SHOTS = process.env.SHOTS_DIR || join(tmpdir(), 'sasrart-shots');
mkdirSync(SHOTS, { recursive: true });

let failures = 0;
const results = [];
function check(label, ok, extra = '') {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? '  — ' + extra : ''}`);
  console.log(results.at(-1));
  if (!ok) failures++;
}
async function step(label, fn) {
  try { await fn(); } catch (e) { check(label, false, e.message.split('\n')[0]); }
}

// --- make a colourful test PNG (verifies colours survive upload/compression)
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function png(w, h, rgb) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const i = y * (w * 3 + 1) + 1 + x * 3;
      const band = x < w / 2;
      raw[i] = band ? rgb[0] : 240; raw[i + 1] = band ? rgb[1] : 200 - (y % 50); raw[i + 2] = band ? rgb[2] : 60;
    }
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const imgDir = join(tmpdir(), 'sasrart-test-images');
mkdirSync(imgDir, { recursive: true });
const IMG_A = join(imgDir, 'teal.png'); writeFileSync(IMG_A, png(1600, 2000, [20, 140, 150]));
const IMG_B = join(imgDir, 'crimson.png'); writeFileSync(IMG_B, png(900, 1100, [180, 30, 60]));
const BAD = join(imgDir, 'notes.txt'); writeFileSync(BAD, 'not an image');

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
await ctx.addInitScript(() => {
  window.__opened = [];
  window.open = (url) => { window.__opened.push(String(url)); return null; };
});
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
const go = async (path) => { await page.goto(BASE + path, { waitUntil: 'networkidle' }); };
const stamp = Date.now().toString(36);
const productName = `Test Teal Earrings ${stamp}`;

// =================================================================== PUBLIC
await step('home', async () => {
  await go('/');
  check('home: hero heading shown', await page.locator('h1.hero__title').isVisible());
  check('home: Explore Collections button', (await page.getByRole('link', { name: /Explore Collections/ }).getAttribute('href')) === '/collections');
  check('home: Custom Order button', (await page.getByRole('link', { name: 'Custom Order', exact: true }).first().getAttribute('href')) === '/custom-order');
  await page.waitForSelector('.grid-editorial .card');
  check('home: featured products listed', (await page.locator('.grid-editorial .card').count()) >= 1);
  check('home: latest creations listed', (await page.locator('.rail .card').count()) >= 1);
  check('home: page title', (await page.title()).includes('SASRART'));
  const ig = await page.locator('a[href*="instagram.com/sasrarts"]').count();
  check('home: Instagram links present', ig >= 2, `${ig} links`);
  const wa = await page.locator('a.wa-float').getAttribute('href');
  check('floating WhatsApp button uses +91 7386232511', wa.startsWith('https://wa.me/917386232511'));
});

await step('menu', async () => {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.waitForTimeout(900);
  check('menu: full-screen menu opens', await page.locator('#site-menu.is-open').isVisible());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);
  check('menu: Escape closes menu', !(await page.locator('#site-menu.is-open').count()));
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.waitForTimeout(700);
  await page.locator('#site-menu').getByRole('link', { name: /About the Artist/ }).click();
  await page.waitForURL('**/about');
  check('menu: navigates to About', await page.getByRole('heading', { level: 1 }).isVisible());
  check('about: artist name shown', (await page.locator('h1').textContent()).includes('Sahasra'));
  check('about: creative process steps', (await page.locator('.process li').count()) >= 1);
});

await step('search + filters', async () => {
  await go('/collections');
  await page.waitForSelector('.grid-products .card');
  const all = await page.locator('.grid-products .card').count();
  await page.getByPlaceholder('Search by name…').fill('demo ring');
  await page.waitForURL(/q=demo/);
  await page.waitForFunction(() => /^2 pieces/.test(document.querySelector('.results-count')?.textContent || ''), null, { timeout: 8000 });
  const names = await page.locator('.card__title').allTextContents();
  check('search: "demo ring" finds only rings', names.length === 2 && names.every((n) => /^Demo Ring/.test(n)), names.join(', '));
  check('search: query saved in URL', page.url().includes('q=demo+ring'));
  await page.getByPlaceholder('Search by name…').fill('');
  await page.waitForTimeout(600);
  await page.locator('.chips').getByRole('link', { name: 'Necklaces' }).click();
  await page.waitForURL('**/collections/necklaces');
  await page.waitForSelector('.grid-products .card');
  const metas = await page.locator('.card__meta').allTextContents();
  check('category filter: only Necklaces', metas.length > 0 && metas.every((m) => m === 'Necklaces'), metas.join(','));
  await go('/collections?availability=sold_out');
  await page.waitForSelector('.grid-products .card, .empty-state');
  const tags = await page.locator('.grid-products .card').count();
  const sold = await page.locator('.grid-products .tag--sold_out').count();
  check('availability filter: sold out only', tags > 0 && tags === sold, `${tags} cards`);
  check('all products listed on /collections', all >= 10, `${all}`);
});

await step('product detail', async () => {
  await go('/product/demo-ring-01');
  check('product: title', (await page.locator('h1.product__title').textContent()) === 'Demo Ring 01');
  check('product: demo badge', (await page.locator('.product__tags').textContent()).includes('Demo product'));
  const href = await page.getByRole('link', { name: /Enquire on WhatsApp/ }).getAttribute('href');
  const msg = decodeURIComponent(href.split('text=')[1]);
  check('product: WhatsApp prefilled message', href.startsWith('https://wa.me/917386232511?text=')
    && msg === "Hi SASRART! I'm interested in Demo Ring 01.\nProduct Price: Price on request.\nCould you please share more details?", JSON.stringify(msg));
  check('product: meta description set', (await page.locator('meta[name="description"]').getAttribute('content')).includes('Demo Ring 01'));
  check('product: JSON-LD present', (await page.locator('#jsonld').textContent()).includes('"@type":"Product"'));
  await page.locator('.gallery__thumbs button').nth(1).click();
  check('gallery: thumbnail switches image', (await page.locator('.gallery__thumbs button').nth(1).getAttribute('aria-current')) === 'true');
  await page.locator('.gallery__main').click();
  await page.waitForSelector('.lightbox');
  await page.locator('.lightbox__stage').click();
  check('zoom: image zooms', await page.locator('.lightbox__stage.is-zoomed').count() === 1);
  await page.locator('.lightbox__stage').click();
  await page.keyboard.press('ArrowRight');
  check('lightbox: keyboard next image', (await page.locator('.lightbox__hint').textContent()).includes('3 / 3'));
  await page.keyboard.press('Escape');
  check('lightbox: closes with Escape', !(await page.locator('.lightbox').count()));
  await page.screenshot({ path: join(SHOTS, 'product.png') });
});

await step('favorites', async () => {
  await page.getByRole('button', { name: /Save Demo Ring 01 to favourites/ }).first().click();
  check('favorites: header count updates', (await page.locator('.badge-count').textContent()) === '1');
  await go('/favorites');
  await page.waitForSelector('.grid-products .card');
  check('favorites: saved product listed', (await page.locator('.card__title').allTextContents()).includes('Demo Ring 01'));
  await page.reload({ waitUntil: 'networkidle' });
  check('favorites: persist after reload', (await page.locator('.card__title').count()) === 1);
  await page.getByRole('button', { name: /Remove Demo Ring 01 from favourites/ }).click();
  await page.waitForTimeout(400);
  check('favorites: removing works', (await page.getByText('You haven’t saved anything yet.').count()) === 1);
});

await step('custom order', async () => {
  await go('/custom-order');
  await page.getByRole('button', { name: /Send request on WhatsApp/ }).click();
  check('custom order: validation errors shown', (await page.locator('.field__error').count()) >= 2);
  await page.getByLabel(/Product or artwork type/).selectOption('Paintings');
  await page.getByLabel(/Your requirements/).fill('A small abstract painting in blue tones for my study.');
  await page.getByLabel('Preferred budget').selectOption({ index: 2 });
  await page.getByLabel('Your name').fill('Test Visitor');
  await page.getByRole('button', { name: /Send request on WhatsApp/ }).click();
  const opened = await page.evaluate(() => window.__opened);
  const msg = opened[0] ? decodeURIComponent(opened[0].split('text=')[1]) : '';
  check('custom order: opens WhatsApp with details', opened[0]?.startsWith('https://wa.me/917386232511') && msg.includes('Type: Paintings') && msg.includes('Preferred budget: ₹1,000 – ₹2,500') && msg.includes('blue tones'), msg.replace(/\n/g, ' | '));
});

await step('contact', async () => {
  await go('/contact');
  await page.locator('.faq__item summary').first().click();
  check('contact: FAQ expands', await page.locator('.faq__item[open] p').isVisible());
  check('contact: WhatsApp number shown', await page.getByText('+91 73862 32511').isVisible());
  await go('/product/does-not-exist');
  check('404: unknown product shows not-found', await page.getByText(/isn’t here/).isVisible());
});

await step('admin protection', async () => {
  await go('/admin/products');
  await page.waitForURL('**/admin/login');
  check('admin: anonymous visitor redirected to login', page.url().endsWith('/admin/login'));
  await page.getByLabel('Email').fill(VISITOR.email);
  await page.getByLabel('Password').fill(VISITOR.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForSelector('.a-error');
  check('admin: non-admin account refused', (await page.locator('.a-error').textContent()).includes('not authorised'));
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForFunction(() => /Incorrect/.test(document.querySelector('.a-error')?.textContent || ''));
  check('admin: wrong password refused', true);
  check('admin: no public sign-up link', (await page.getByText(/sign up|register/i).count()) === 0);
});

await step('admin login + dashboard', async () => {
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/admin/products');
  check('admin: owner can log in (returns to requested page)', true);
  await go('/admin');
  await page.waitForSelector('.a-stat__n');
  const stats = await page.locator('.a-stat').allTextContents();
  check('dashboard: shows stats', stats.length === 5 && /Total products/.test(stats[0]), stats.join(' | '));
  check('dashboard: recently added', (await page.locator('.a-list li').count()) > 0);
  await page.screenshot({ path: join(SHOTS, 'admin-dashboard.png') });
});

let productUrl = '';
await step('admin add product', async () => {
  await go('/admin/products/new');
  await page.getByRole('button', { name: 'Save' }).first().click();
  check('add product: requires a name', await page.getByText('Please enter a product name.').isVisible());
  await page.getByLabel('Product name *').fill(productName);
  await page.getByLabel('Description').fill('Hand-painted test earrings.\n\nSecond paragraph.');
  await page.getByLabel('Materials').fill('Clay, brass hooks');
  await page.getByLabel('Dimensions').fill('5 cm drop');
  await page.getByLabel('Price (₹)', { exact: true }).fill('1800');
  await page.getByLabel(/Discount price/).fill('2000');
  await page.getByLabel('Category').selectOption({ label: 'Earrings' });
  await page.locator('label.a-radio', { hasText: 'Available' }).click();
  await page.locator('#product-images').setInputFiles(BAD);
  check('upload: rejects non-image files', await page.getByText(/not a supported image/).first().isVisible());
  await page.getByRole('button', { name: 'Save' }).first().click();
  check('add product: discount must be below price', await page.getByText('The discount price must be lower than the regular price.').first().isVisible());
  check('add product: needs a photo to publish', await page.getByText(/Add at least one photo/).isVisible());
  await page.getByLabel(/Discount price/).fill('1500');
  await page.locator('#product-images').setInputFiles([IMG_B, IMG_A]);
  await page.waitForSelector('.imgmgr__item >> nth=1');
  check('upload: previews before upload', (await page.locator('.imgmgr__new').count()) === 2);
  await page.getByRole('button', { name: 'Move image 2 earlier' }).click();
  check('upload: images can be reordered', (await page.locator('.imgmgr__item img').first().getAttribute('alt')) === 'Image 1');
  await page.getByRole('button', { name: 'Preview' }).click();
  await page.waitForSelector('.preview-modal');
  check('preview: shows product before publishing', (await page.locator('.preview-modal h1').textContent()) === productName);
  check('preview: shows discount price', (await page.locator('.preview-modal .price__now').textContent()).includes('1,500'));
  await page.screenshot({ path: join(SHOTS, 'admin-preview.png') });
  await page.getByRole('button', { name: /Close preview/ }).click();
  await page.getByRole('button', { name: 'Save' }).first().click();
  await page.waitForURL(/\/admin\/products\/[0-9a-f-]{36}$/, { timeout: 30000 });
  await page.waitForSelector('.toast >> text=published');
  check('add product: saved with success message', true);
  await page.waitForSelector('.imgmgr__item >> nth=1');
  const srcs = await page.locator('.imgmgr__item img').evaluateAll((els) => els.map((e) => e.src));
  check('upload: stored in Supabase Storage', srcs.length === 2 && srcs.every((s) => s.includes('/storage/v1/object/public/media/products/')), srcs[0]);
  check('upload: compressed to WebP', srcs.every((s) => s.endsWith('.webp')));
  productUrl = await page.getByRole('link', { name: /View on website/ }).getAttribute('href');
  await page.screenshot({ path: join(SHOTS, 'admin-editor.png'), fullPage: true });
});

await step('published product appears publicly', async () => {
  const pub = await browser.newContext();
  const p = await pub.newPage();
  await p.goto(BASE + productUrl, { waitUntil: 'networkidle' });
  check('public: new product page visible', (await p.locator('h1.product__title').textContent()) === productName);
  check('public: discount + regular price', (await p.locator('.product__price').textContent()).replace(/\s/g, '').includes('₹1,500₹1,800'));
  const href = await p.getByRole('link', { name: /Enquire on WhatsApp/ }).getAttribute('href');
  check('public: WhatsApp message uses price', decodeURIComponent(href).includes(`Product Price: ₹1,500.`));
  check('public: materials & dimensions', (await p.locator('.product__details').textContent()).includes('Clay, brass hooks'));
  // colour preserved? sample the main image's pixel
  await p.waitForFunction(() => document.querySelector('.gallery__main img')?.complete);
  const rgb = await p.evaluate(async () => {
    const src = document.querySelector('.gallery__main img').src;
    const bmp = await createImageBitmap(await (await fetch(src)).blob());
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const x = c.getContext('2d'); x.drawImage(bmp, 0, 0);
    return [...x.getImageData(20, 20, 1, 1).data].slice(0, 3);
  });
  check('public: photo colours preserved after compression', Math.abs(rgb[0] - 20) < 12 && Math.abs(rgb[1] - 140) < 12 && Math.abs(rgb[2] - 150) < 12, rgb.join(','));
  await p.goto(BASE + '/collections?min=1000&max=2000', { waitUntil: 'networkidle' });
  await p.waitForSelector('.grid-products .card, .empty-state');
  check('price filter: finds priced product', (await p.locator('.card__title').allTextContents()).includes(productName));
  await p.goto(BASE + '/collections?min=1600', { waitUntil: 'networkidle' });
  await p.waitForSelector('.grid-products .card, .empty-state');
  check('price filter: uses discount price', !(await p.locator('.card__title').allTextContents()).includes(productName));
  await p.goto(BASE + '/collections?sort=price_desc', { waitUntil: 'networkidle' });
  await p.waitForSelector('.grid-products .card');
  check('sort: price high→low puts priced item first', (await p.locator('.card__title').first().textContent()) === productName);
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.waitForSelector('.rail .card');
  check('home: new product in Latest creations', (await p.locator('.rail .card__title').first().textContent()) === productName);
  await pub.close();
});

await step('edit product availability', async () => {
  await go('/admin/products');
  await page.getByPlaceholder('Search products…').fill(stamp);
  const row = page.locator('.a-product', { hasText: productName });
  await row.locator('select').selectOption('sold_out');
  await page.waitForSelector('.toast >> text=sold out');
  const pub = await browser.newContext();
  const p = await pub.newPage();
  await p.goto(BASE + productUrl, { waitUntil: 'networkidle' });
  check('availability: sold out shows publicly', (await p.locator('.product__tags').textContent()).includes('Sold out'));
  await row.locator('select').selectOption('hidden');
  await page.waitForSelector('.toast >> text=hidden');
  await p.goto(BASE + productUrl, { waitUntil: 'networkidle' });
  check('availability: hidden product not public', await p.getByText(/isn’t here/).isVisible());
  await row.locator('select').selectOption('available');
  await page.waitForTimeout(800);
  // edit name via editor
  await row.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.waitForSelector('#p-name');
  await page.getByLabel('Product name *').fill(productName + ' Edited');
  await page.getByRole('button', { name: 'Remove image 2' }).click();
  await page.getByRole('button', { name: 'Save' }).first().click();
  await page.waitForSelector('.toast >> text=Saved');
  await p.goto(BASE + productUrl, { waitUntil: 'networkidle' });
  check('edit product: changes appear publicly', (await p.locator('h1.product__title').textContent()) === productName + ' Edited');
  check('edit product: removed photo gone', (await p.locator('.gallery__thumbs').count()) === 0);
  await pub.close();
});

await step('categories', async () => {
  await go('/admin/categories');
  await page.getByRole('button', { name: '+ New category' }).click();
  const catName = `Keychains ${stamp}`;
  await page.getByLabel('Name *').fill(catName);
  await page.locator('#cat-image').setInputFiles(IMG_A);
  await page.getByRole('button', { name: 'Save category' }).click();
  await page.waitForSelector(`.a-cat >> text=${catName}`);
  check('categories: create with image', (await page.locator('.a-cat', { hasText: catName }).locator('img').count()) === 1);
  const before = await page.locator('.a-cat__main strong').allTextContents();
  await page.getByRole('button', { name: `Move ${catName} up` }).click();
  await page.waitForTimeout(800);
  const after = await page.locator('.a-cat__main strong').allTextContents();
  check('categories: reorder', after.indexOf(catName) === before.indexOf(catName) - 1);
  await page.locator('.a-cat', { hasText: catName }).getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Name *').fill(catName + ' Renamed');
  await page.getByRole('button', { name: 'Save category' }).click();
  await page.waitForSelector(`.a-cat >> text=${catName} Renamed`);
  check('categories: rename', true);
  const pub = await browser.newContext();
  const p = await pub.newPage();
  await p.goto(BASE + '/collections', { waitUntil: 'networkidle' });
  check('categories: new category on public site', await p.locator('.chips').getByText(catName + ' Renamed').isVisible());
  await page.locator('.a-cat', { hasText: catName }).getByRole('button', { name: 'Hide' }).click();
  await page.waitForSelector('.toast >> text=now hidden');
  await p.reload({ waitUntil: 'networkidle' });
  check('categories: hidden category not public', (await p.locator('.chips').getByText(catName).count()) === 0);
  await page.locator('.a-cat', { hasText: 'Earrings' }).first().getByRole('button', { name: 'Delete' }).click();
  check('categories: cannot delete category with products', await page.getByText(/still has/).first().isVisible());
  await page.locator('.a-cat', { hasText: catName }).getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete category' }).click();
  await page.waitForSelector('.toast >> text=Category deleted');
  check('categories: delete empty category (with confirmation)', (await page.locator('.a-cat', { hasText: catName }).count()) === 0);
  await pub.close();
});

await step('website content', async () => {
  await go('/admin/content');
  const heading = `Art to admire. Jewelry to treasure ${stamp}.`;
  await page.getByLabel('Main heading *').fill(heading);
  await page.getByLabel('WhatsApp number *').fill('12');
  await page.getByRole('button', { name: 'Save changes' }).first().click();
  check('content: validates WhatsApp number', await page.getByText(/WhatsApp number: enter 10–15 digits/).isVisible());
  await page.getByLabel('WhatsApp number *').fill('917386232511');
  await page.getByLabel('Location (optional)').fill('Test location');
  await page.getByLabel('Story').fill('Sahasra Upparapally is the artist behind SASRART.\n\nTest paragraph two.');
  await page.getByRole('button', { name: 'Save changes' }).first().click();
  await page.waitForSelector('.toast >> text=Website content saved');
  const pub = await browser.newContext();
  const p = await pub.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  check('content: homepage heading updated publicly', (await p.locator('h1.hero__title').textContent()).includes(stamp));
  await p.goto(BASE + '/about', { waitUntil: 'networkidle' });
  check('content: about text updated publicly', await p.getByText('Test paragraph two.').isVisible());
  await p.goto(BASE + '/contact', { waitUntil: 'networkidle' });
  check('content: business info updated publicly', await p.getByText('Test location').first().isVisible());
  await pub.close();
  // restore
  await page.getByLabel('Main heading *').fill('Art to admire. Jewelry to treasure.');
  await page.getByLabel('Location (optional)').fill('');
  await page.getByRole('button', { name: 'Save changes' }).first().click();
  await page.waitForSelector('.toast >> text=Website content saved');
});

await step('faqs', async () => {
  await go('/admin/faqs');
  await page.getByRole('button', { name: '+ Add question' }).click();
  await page.getByLabel('Question *').fill(`Test question ${stamp}?`);
  await page.getByLabel('Answer *').fill('Test answer.');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector(`text=Test question ${stamp}?`);
  const pub = await browser.newContext();
  const p = await pub.newPage();
  await p.goto(BASE + '/contact', { waitUntil: 'networkidle' });
  check('faqs: new FAQ appears publicly', await p.getByText(`Test question ${stamp}?`).isVisible());
  await pub.close();
  await page.locator('.a-cat', { hasText: `Test question ${stamp}?` }).getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await page.waitForSelector('.toast >> text=FAQ deleted');
  check('faqs: delete with confirmation', true);
});

await step('delete product', async () => {
  await go('/admin/products');
  await page.getByPlaceholder('Search products…').fill(stamp);
  await page.locator('.a-product', { hasText: productName }).getByRole('button', { name: 'Delete' }).click();
  check('delete: asks for confirmation', await page.getByRole('alertdialog').isVisible());
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete product' }).click();
  await page.waitForSelector('.toast >> text=Product deleted');
  check('delete: product removed', (await page.locator('.a-product', { hasText: productName }).count()) === 0);
});

await step('mobile', async () => {
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await m.newPage();
  for (const path of ['/', '/collections', '/product/demo-necklace-01', '/custom-order', '/contact', '/about']) {
    await p.goto(BASE + path, { waitUntil: 'networkidle' });
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`mobile: no horizontal scroll on ${path}`, overflow <= 1, `${overflow}px`);
  }
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.screenshot({ path: join(SHOTS, 'mobile-home.png') });
  await p.getByRole('button', { name: 'Menu' }).tap();
  await p.waitForTimeout(1000);
  await p.screenshot({ path: join(SHOTS, 'mobile-menu.png') });
  check('mobile: menu opens', await p.locator('#site-menu.is-open').isVisible());
  // admin on mobile
  await p.goto(BASE + '/admin/login', { waitUntil: 'networkidle' });
  await p.getByLabel('Email').fill(ADMIN.email);
  await p.getByLabel('Password').fill(ADMIN.password);
  await p.getByRole('button', { name: 'Sign in' }).tap();
  await p.waitForURL('**/admin');
  await p.waitForSelector('.a-stat__n');
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('mobile: dashboard fits screen', overflow <= 1, `${overflow}px`);
  await p.screenshot({ path: join(SHOTS, 'mobile-admin.png') });
  await p.goto(BASE + '/admin/products/new', { waitUntil: 'networkidle' });
  await p.screenshot({ path: join(SHOTS, 'mobile-admin-editor.png'), fullPage: true });
  await m.close();
});

await step('forgot password', async () => {
  await fetch(`${MAILPIT}/api/v1/messages`, { method: 'DELETE' }).catch(() => {});
  const c = await browser.newContext();
  const p = await c.newPage();
  await p.goto(BASE + '/admin/forgot-password', { waitUntil: 'networkidle' });
  await p.getByLabel('Email').fill(ADMIN.email);
  await p.getByRole('button', { name: 'Send reset link' }).click();
  await p.waitForSelector('.a-success');
  check('forgot password: confirmation shown', true);
  let link = '';
  for (let i = 0; i < 20 && !link; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const list = await (await fetch(`${MAILPIT}/api/v1/messages`)).json();
    const id = list.messages?.find((m) => m.To?.some((t) => t.Address === ADMIN.email))?.ID;
    if (id) {
      const msg = await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json();
      link = (msg.HTML || msg.Text).match(/href="([^"]+)"/)?.[1]?.replace(/&amp;/g, '&') || '';
    }
  }
  check('forgot password: reset email sent', !!link);
  await p.goto(link, { waitUntil: 'networkidle' });
  await p.waitForURL('**/admin/reset-password**');
  await p.waitForSelector('#np-1');
  const NEW_PW = ADMIN.password + '-new';
  await p.getByLabel('New password', { exact: true }).fill(NEW_PW);
  await p.getByLabel('Repeat new password').fill(NEW_PW);
  await p.getByRole('button', { name: 'Save new password' }).click();
  await p.waitForURL(/\/admin$/);
  check('reset password: new password saved, owner signed in', true);
  await p.getByRole('button', { name: 'Log out' }).click();
  await p.waitForURL('**/admin/login');
  await p.getByLabel('Email').fill(ADMIN.email);
  await p.getByLabel('Password').fill(NEW_PW);
  await p.getByRole('button', { name: 'Sign in' }).click();
  await p.waitForURL(/\/admin$/);
  check('reset password: can log in with the new password', true);
  await p.goto(BASE + '/admin/account', { waitUntil: 'networkidle' });
  await p.getByLabel('New password', { exact: true }).fill(ADMIN.password);
  await p.getByLabel('Repeat new password').fill(ADMIN.password);
  await p.getByRole('button', { name: 'Update password' }).click();
  await p.waitForSelector('.toast >> text=Password updated');
  check('account: change password', true);
  await c.close();
});

await step('logout', async () => {
  await go('/admin');
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.waitForURL('**/admin/login');
  await go('/admin/content');
  await page.waitForURL('**/admin/login');
  check('logout: admin pages locked again', page.url().endsWith('/admin/login'));
});

check('no uncaught JavaScript errors', pageErrors.length === 0, pageErrors.join(' | '));
await browser.close();
console.log(`\n${results.filter((r) => r.startsWith('PASS')).length} passed, ${failures} failed. Screenshots: ${SHOTS}`);
process.exit(failures ? 1 : 0);
