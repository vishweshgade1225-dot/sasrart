# SASRART — Art & Handmade Jewelry

*Art to admire. Jewelry to treasure.*

**Website:** https://vishweshgade1225-dot.github.io/sasrart/ (shows the demo until Supabase is connected; see §4 and §8).

A storefront for **SASRART** by **Sahasra Upparapally**, with a private owner dashboard.
Visitors browse and save pieces and enquire on WhatsApp. There is no checkout, no payments and no customer accounts.
The owner manages products, photos, categories and website text at `/admin` without touching code.

| | |
|---|---|
| Frontend | React 18 + Vite 6, React Router 6, plain CSS |
| Design | Playfair Display + Satoshi, monochrome editorial layout, Lenis smooth scrolling, scroll reveals, light parallax |
| Database | Supabase PostgreSQL with Row Level Security |
| Auth | Supabase Auth (email + password, public sign-up disabled) |
| Images | Supabase Storage (`media` bucket); photos are resized and converted to WebP in the browser before upload |
| WhatsApp | +91 73862 32511 (`917386232511`), which the owner can change |
| Instagram | https://www.instagram.com/sasrarts/ |

---

## 1. What's included

**Public website** (no login needed)
- **Home page:** hero collage with the brand heading, Explore Collections and Custom Order buttons, a scrolling band of categories, an introduction, featured pieces (asymmetric grid), featured collections, latest creations, a custom-order band and an Instagram link.
- **Collections:** `/collections` and `/collections/:slug`, with search by name, category chips, price range, availability filter and sorting (newest, price low→high, price high→low). Filters are kept in the URL, so a filtered view can be shared.
- **Product page:** `/product/:slug`, with a multi-image gallery, a full-screen viewer (click to zoom, arrow keys, swipe), price with an optional discount, materials and dimensions, availability, a WhatsApp enquiry with the message filled in, favourites, sharing (native share sheet or copy link), related pieces, plus Product JSON-LD and Open Graph tags.
- **Favourites:** saved on the visitor's device (localStorage). No account needed.
- **About the Artist:** text, photo and process steps, all editable by the owner.
- **Custom order form:** type, requirements, budget, name and message, sent to WhatsApp.
- **Contact & FAQ:** WhatsApp and Instagram cards, optional email, location and hours, and FAQs (with FAQPage JSON-LD).
- **Navigation and footer:** a full-screen animated menu, a floating WhatsApp button and a footer with navigation, Instagram, WhatsApp and copyright.

**Owner dashboard** (`/admin`, only for the owner)
- Login, forgot password (reset by email), change password and logout.
- **Dashboard:** total, available, sold-out and hidden product counts, number of categories, and recently added products.
- **Products:** add, edit and delete (with confirmation). Each product can have up to 10 photos, which the owner can reorder by arrows or drag, and can preview before publishing. Prices are in ₹ with an optional discount. Status is set to Available, Sold out or Hidden directly from the list, and products can be marked Featured or Demo.
- **Categories:** create, rename, add an image, reorder, hide or show, and delete (only empty categories can be deleted).
- **Website content:** homepage heading, text and hero images, introduction, featured collections, About text, process and photo, WhatsApp number, Instagram link, email, location, hours, tagline and footer note.
- **FAQs:** add, edit, reorder, hide and delete.

**Demo content.** The database starts with the 8 requested categories and 16 demo products: 2 per category, all named “Demo …”, with no price (“Price on request”), a yellow **Demo** badge and grey images marked **PLACEHOLDER IMAGE**. The About text has a clearly marked placeholder where the owner adds her own story. No reviews, prices, achievements or shipping policies are invented.

---

## 2. Project structure

```
sasrart/
├── index.html                  # fonts, default meta tags
├── vite.config.js
├── .env.example                # copy to .env.local
├── vercel.json / public/_redirects   # SPA routing for Vercel / Netlify
├── public/placeholders/        # grey PLACEHOLDER images for demo content
├── src/
│   ├── App.jsx                 # routes (admin is a separate lazy-loaded bundle)
│   ├── lib/
│   │   ├── api.js              # single data entry point
│   │   ├── supabaseBackend.js  # all Supabase queries, auth and storage
│   │   ├── demoBackend.js      # in-browser stand-in used ONLY in demo mode
│   │   ├── whatsapp.js         # wa.me links and message templates
│   │   ├── image.js            # file validation + compression
│   │   ├── favorites.js        # visitor favourites (localStorage)
│   │   └── seo.js, format.js, hooks.js, config.js
│   ├── context/                # site settings, auth, toasts/confirm dialogs
│   ├── components/             # Layout (header, menu, footer), Product UI, Img, Motion (Lenis/reveal/parallax), Icons
│   ├── pages/                  # public pages
│   ├── admin/                  # owner dashboard
│   └── styles/                 # global.css (storefront), admin.css (dashboard)
├── supabase/
│   ├── migrations/20261220000000_sasrart_schema.sql   # tables, RLS, storage
│   ├── seed.sql                # categories, demo products, FAQs, starter text
│   ├── create-admin.sql        # make the owner an administrator
│   └── config.jsonc            # local Supabase config (sign-up disabled)
├── scripts/
│   ├── test-security.mjs       # 31 RLS / storage / auth checks
│   ├── test-e2e.mjs            # browser test of public + admin workflows
│   └── gen-placeholders.mjs
└── docs/OWNER_GUIDE.md         # simple guide for the owner
```

---

## 3. Database

| Table | Purpose | Key rules |
|---|---|---|
| `categories` | Collections | unique slug; `is_visible`; `sort_order` |
| `products` | Pieces for sale | `status` ∈ available / sold_out / hidden; price ≥ 0 or empty; discount < price; `effective_price` generated column; FK to category (`on delete restrict`) |
| `product_images` | Ordered photos | FK to product (`on delete cascade`); `sort_order` |
| `site_settings` | One row (`id = 1`) of editable site content | WhatsApp number 10–15 digits; Instagram URL format; length limits |
| `faqs` | Questions & answers | `is_visible`; `sort_order` |
| `admin_profiles` | Which Auth users are admins | FK to `auth.users`; **no insert policy** |

**Row Level Security**
- Visitors (`anon`) and signed-in non-admins can **only read**: visible categories, products that are not hidden and whose category is visible, those products' images, visible FAQs and site settings.
- Only users listed in `admin_profiles` (checked by the `is_admin()` function) can insert, update or delete anything, or upload, replace or delete files in the `media` bucket.
- Hidden (draft) products and their images are invisible to the public, even through the API.
- The `media` bucket is public-read, so images load fast with no signed URLs, but uploads are limited to admins, images only (JPEG, PNG, WebP, AVIF), up to 5 MB each. File names are random UUIDs.

---

## 4. Supabase setup (hosted project)

1. **Create a project** at <https://supabase.com/dashboard> and choose a region close to India (e.g. Mumbai `ap-south-1`).
2. **Create the database and starter content.** Open **SQL Editor → New query**, paste all of `supabase/setup-all.sql` and run it. That one file is the schema, security rules and storage bucket (`migrations/…_sasrart_schema.sql`) followed by the starter content (`seed.sql`).
   *(If you use the Supabase CLI instead: `npx supabase link --project-ref <ref>`, then `npx supabase db push`, then run `seed.sql`.)*
3. *(Step 2 already added the categories, demo products, FAQs and homepage text.)*
4. **Turn off public sign-ups.** Go to **Authentication → Sign In / Providers**, turn **off** “Allow new users to sign up” and keep **Email** enabled.
5. **Set the URLs** used in password-reset emails. In **Authentication → URL Configuration**, set
   - **Site URL** to `https://your-domain.com`
   - **Redirect URLs** to `https://your-domain.com/admin/reset-password` (and `http://localhost:5173/admin/reset-password` for local testing).
6. **Create the owner's login.** In **Authentication → Users → Add user → Create new user**, enter the owner's email and a strong password and tick *Auto Confirm User*.
7. **Make that user an admin.** Edit the email in `supabase/create-admin.sql` and run it in SQL Editor.
8. **Copy the API keys.** Open **Project Settings → API** (or the **Connect** button) and copy the **Project URL** and the **anon / publishable** key.
   **Do not** copy the `service_role` / secret key anywhere in this project.
9. *(Recommended)* Set up **email** under **Authentication → Emails → SMTP Settings**. The built-in sender is limited to a few emails per hour, so add your own SMTP (e.g. Resend, Brevo or Gmail SMTP) so that password-reset emails arrive reliably.

---

## 5. Environment variables

Copy `.env.example` to `.env.local`:

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon or publishable key>
VITE_SITE_URL=https://your-domain.com      # optional: share links & SEO
```

- Only `VITE_*` variables reach the browser. The anon/publishable key is designed to be public, and RLS protects the data.
- **Never** put the service-role/secret key in a `VITE_` variable, in the code or in your host's frontend environment.
- `.env.local` is git-ignored.
- Without these variables, a production build shows a “Setup needed” message on `/admin` and does not fall back to demo data. Demo mode only runs when `VITE_DEMO_MODE=true`, or in `npm run dev` with no keys.

---

## 6. Local development

Requirements: Node 18+ (20+ recommended). For a fully local database you also need Docker.

```bash
npm install
```

**Option A: against your hosted Supabase project**

```bash
cp .env.example .env.local    # then fill in your URL and anon key
```

```bash
npm run dev                   # http://localhost:5173
```

**Option B: fully local Supabase (Docker)**

```bash
npx supabase start            # prints the local API URL and publishable key
```

```bash
npx supabase db reset         # applies the migration and seed.sql
```

Put the printed `API_URL` and `PUBLISHABLE_KEY` into `.env.local`, then run `npm run dev`.
Local emails (password resets) appear in Mailpit at http://127.0.0.1:54324.
To create a local admin, run `npm run test:security` (see below), which creates `owner.test@sasrart.local` with password `Test-password-123`. Use that for local testing only.

**Option C: demo mode (no database)**

```bash
npm run dev                   # with no .env.local
```

Data is kept in your browser, and any email/password opens the demo dashboard.

---

## 7. Testing

Both tests run against the **local** Supabase stack. The security test refuses to run against a remote project.

```bash
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY=<local publishable key> SUPABASE_SERVICE_ROLE_KEY=<local secret key> npm run test:security
```

```bash
npm run build && npm run preview     # in one terminal (http://127.0.0.1:4173)
```

```bash
BASE_URL=http://127.0.0.1:4173 npm run test:e2e   # in another (needs Playwright + Chromium)
```

- **test:security** runs 31 checks: public sign-up is disabled; anonymous visitors and non-admin users cannot read hidden products or images, cannot create, edit or delete products, categories or settings, cannot upload files and cannot make themselves admin; hidden categories hide their products; validation rules work (discount, WhatsApp format, deleting a category that has products); admins can upload; non-images are rejected.
- **test:e2e** runs 97 browser checks covering navigation and the menu, search, filters and sorting, product pages, the gallery and zoom, favourites, the WhatsApp messages, Instagram links, the custom order form, FAQs, 404 pages and mobile layouts (no sideways scrolling). On the admin side it covers login, logout and rejected logins, the dashboard, adding, editing and deleting a product, photo upload, reordering, compression and colour accuracy, preview, availability changes, categories, website content, FAQs, forgot and reset password, and changing the password. After each admin change it checks that the change appears on the public site.

---

## 8. Deployment

The site is a static single-page app, so any static host works. The steps for **Vercel** and **Netlify** are below; Cloudflare Pages is similar.

**Vercel**
1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository. Vercel detects Vite: the build command is `npm run build` and the output is `dist`.
3. Under **Settings → Environment Variables**, add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_SITE_URL`.
4. Deploy. `vercel.json` already rewrites all routes to `index.html` and adds security headers.

**Netlify**
- Set the build command to `npm run build` and the publish directory to `dist`, and add the same environment variables. `public/_redirects` handles routing.

**GitHub Pages (current hosting)**
- `.github/workflows/deploy.yml` rebuilds and publishes the site on every push to `main` (repository **Settings → Pages → Source: GitHub Actions**).
- If `.env.production` contains `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, it builds the **real site** at `https://<user>.github.io/<repo>/`, with a `404.html` copy so direct links like `/product/...` and `/admin` work. Otherwise it builds the **demo**.
- Committing the anon/publishable key in `.env.production` is safe, because it is public by design and Row Level Security protects the data. **Never** commit the service_role/secret key.
- Limitation: on GitHub Pages, direct visits to inner pages are served through `404.html`, so search engines index the homepage well but product pages less well. For the best SEO, later move to Vercel or Netlify with a custom domain (steps above).

**After deploying**
- Put the live domain into Supabase **Site URL** and **Redirect URLs** (step 4.5).
- Open `https://your-domain.com/admin`, log in, and replace the demo products with real ones.
- Optionally add your domain in Google Search Console. `robots.txt` keeps `/admin` out of search results.

---

## 9. Security notes

- No credentials are stored in the code. The owner's account is created in the Supabase dashboard, and only the SQL in `create-admin.sql` can grant admin rights.
- The dashboard checks both a valid session **and** a row in `admin_profiles`. Signed-in non-admins are signed out straight away. Even if someone changed the frontend, the database (RLS) still blocks every write.
- All forms are validated in the browser **and** by database constraints.
- Uploads are checked for type (JPG, PNG or WebP) and size (≤ 15 MB before compression, ≤ 5 MB stored), then resized to at most 2000 px and stored as WebP.
- Hidden products are excluded from the public API by RLS, not just hidden by the UI.

---

## 10. Notes

- **Fonts:** Playfair Display loads from Google Fonts and Satoshi from Fontshare (free licence). If Fontshare is ever unreachable, the site falls back to Helvetica/Arial.
- **Images:** the owner's photos keep their original colours. The site applies no filters, and compression keeps colours accurate (this is checked by the e2e test).
- **Page metadata:** the site is a single-page app, so it sets titles, descriptions, Open Graph tags and JSON-LD per page at runtime. Google renders JavaScript. Some chat apps' link previews only read the default tags in `index.html`.
- **Template:** the design follows the editorial direction requested (large serif headings, numbered sections, asymmetric galleries, full-screen menu). The original GetLayers template file was not available in this workspace, so the components were built from scratch in that style.
