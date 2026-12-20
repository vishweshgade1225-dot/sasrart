import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useUi } from '../context/UiContext.jsx';
import { useSite } from '../context/SiteContext.jsx';
import ImageManager, { toItems, uploadPending } from './ImageManager.jsx';

const LIMITS = {
  hero_heading: 160, hero_subheading: 400, intro_heading: 160, intro_body: 1200, about_heading: 160,
  about_body: 5000, about_process: 5000, tagline: 160, footer_note: 400, location: 160, business_hours: 160,
};

function Field({ id, label, value, onChange, hint, textarea, rows = 3, max, ...rest }) {
  const Tag = textarea ? 'textarea' : 'input';
  return (
    <div className="a-field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} maxLength={max} rows={textarea ? rows : undefined} {...rest} />
      {(hint || max) && <p className="a-hint">{hint}{hint && max ? ' · ' : ''}{max ? `${(value || '').length}/${max}` : ''}</p>}
    </div>
  );
}

export default function Content() {
  const { toast } = useUi();
  const { refresh } = useSite();
  const settings = useAsync(() => api.getSettings(), []);
  const cats = useAsync(() => api.listCategories({ includeHidden: true }), []);
  const [f, setF] = useState(null);
  const [hero, setHero] = useState([]);
  const [about, setAbout] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!settings.data) return;
    setF({ ...settings.data });
    setHero(toItems(settings.data.hero_images));
    setAbout(toItems(settings.data.about_image ? [settings.data.about_image] : []));
  }, [settings.data]);

  if (settings.loading || !f) return <p className="a-hint">Loading…</p>;
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const wa = String(f.whatsapp_number || '').replace(/\D/g, '');
    if (!/^[0-9]{10,15}$/.test(wa)) return setError('WhatsApp number: enter 10–15 digits including the country code, e.g. 917386232511.');
    if (!/^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9_.]+\/?$/.test((f.instagram_url || '').trim())) return setError('Instagram link: use the full address, e.g. https://www.instagram.com/sasrarts/');
    if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return setError('Please enter a valid email address, or leave it empty.');
    if (!f.hero_heading?.trim()) return setError('Please enter a homepage heading.');
    for (const [k, max] of Object.entries(LIMITS)) if ((f[k] || '').length > max) return setError(`One of the fields is too long (max ${max} characters).`);
    try {
      setBusy('Saving…');
      const heroUp = await uploadPending(hero, 'site', setBusy);
      const [aboutUp] = await uploadPending(about, 'site', setBusy);
      const clean = (v) => (typeof v === 'string' ? v.trim() || null : v);
      const patch = {
        tagline: clean(f.tagline) || 'Art to admire. Jewelry to treasure.',
        hero_heading: clean(f.hero_heading), hero_subheading: clean(f.hero_subheading), hero_images: heroUp.map((h) => h.path),
        intro_heading: clean(f.intro_heading), intro_body: clean(f.intro_body),
        about_heading: clean(f.about_heading), about_body: clean(f.about_body), about_process: clean(f.about_process),
        about_image: aboutUp?.path || null,
        featured_category_ids: f.featured_category_ids || [],
        instagram_url: f.instagram_url.trim(), whatsapp_number: wa,
        email: clean(f.email), location: clean(f.location), business_hours: clean(f.business_hours), footer_note: clean(f.footer_note),
      };
      const old = [...(settings.data.hero_images || []), settings.data.about_image].filter(Boolean);
      const now = new Set([...patch.hero_images, patch.about_image]);
      await api.saveSettings(patch);
      await api.removeImages(old.filter((p) => !now.has(p)));
      toast('Website content saved. Changes are live on the website.');
      settings.reload();
      refresh();
    } catch (err) {
      setError(err.message);
      toast(err.message, 'error');
    } finally { setBusy(''); }
  };

  const featured = f.featured_category_ids || [];
  const toggleFeatured = (id) => set('featured_category_ids')(featured.includes(id) ? featured.filter((x) => x !== id) : [...featured, id].slice(0, 8));

  return (
    <form onSubmit={save} noValidate>
      <div className="a-pagehead">
        <div>
          <h1 className="a-title">Website content</h1>
          <p className="a-hint">Edit the text and images on your homepage, About page and contact details.</p>
        </div>
        <button className="a-btn" disabled={!!busy}>{busy || 'Save changes'}</button>
      </div>
      {error && <p className="a-error" role="alert">{error}</p>}

      <section className="a-card" id="homepage">
        <h2>Homepage</h2>
        <Field id="s-hero-heading" label="Main heading *" value={f.hero_heading} onChange={set('hero_heading')} max={160} hint="Tip: two short sentences look best, e.g. “Art to admire. Jewelry to treasure.”" />
        <Field id="s-hero-sub" label="Text under the heading" value={f.hero_subheading} onChange={set('hero_subheading')} max={400} textarea rows={2} />
        <ImageManager id="hero-images" items={hero} onChange={setHero} max={3} label="Hero images" help="Up to 3 images shown in the collage at the top of the homepage. Portrait photos work best." />
        <Field id="s-intro-heading" label="Introduction heading" value={f.intro_heading} onChange={set('intro_heading')} max={160} />
        <Field id="s-intro-body" label="Introduction text" value={f.intro_body} onChange={set('intro_body')} max={1200} textarea rows={4} />
      </section>

      <section className="a-card" id="featured">
        <h2>Featured collections</h2>
        <p className="a-hint">Choose the categories shown in the “Collections” section of the homepage (in this order). If none are chosen, the first four are shown.</p>
        <div className="a-chips">
          {(cats.data || []).map((c) => (
            <label key={c.id} className={`a-chip ${featured.includes(c.id) ? 'is-on' : ''}`}>
              <input type="checkbox" checked={featured.includes(c.id)} onChange={() => toggleFeatured(c.id)} />
              {featured.includes(c.id) && <b>{featured.indexOf(c.id) + 1}</b>}{c.name}
            </label>
          ))}
        </div>
      </section>

      <section className="a-card" id="about">
        <h2>About the artist</h2>
        <Field id="s-about-heading" label="Heading" value={f.about_heading} onChange={set('about_heading')} max={160} />
        <Field id="s-about-body" label="Story" value={f.about_body} onChange={set('about_body')} max={5000} textarea rows={8} hint="Leave an empty line between paragraphs" />
        <Field id="s-about-process" label="Creative process" value={f.about_process} onChange={set('about_process')} max={5000} textarea rows={5} hint="One step per line, written as “Step name — description”" />
        <ImageManager id="about-image" items={about} onChange={setAbout} max={1} label="Artist / studio photo" />
      </section>

      <section className="a-card" id="contact">
        <h2>Contact & business information</h2>
        <div className="a-row">
          <Field id="s-wa" label="WhatsApp number *" value={f.whatsapp_number} onChange={set('whatsapp_number')} inputMode="tel" hint="Digits only, with country code (91 for India)" />
          <Field id="s-ig" label="Instagram link *" value={f.instagram_url} onChange={set('instagram_url')} type="url" />
        </div>
        <div className="a-row">
          <Field id="s-email" label="Email (optional)" value={f.email} onChange={set('email')} type="email" />
          <Field id="s-location" label="Location (optional)" value={f.location} onChange={set('location')} max={160} />
        </div>
        <Field id="s-hours" label="Business hours (optional)" value={f.business_hours} onChange={set('business_hours')} max={160} />
        <Field id="s-tagline" label="Tagline" value={f.tagline} onChange={set('tagline')} max={160} />
        <Field id="s-footer" label="Footer note" value={f.footer_note} onChange={set('footer_note')} max={400} textarea rows={2} />
      </section>

      <div className="a-savebar">
        <span className="a-hint">Changes appear on the website as soon as you save.</span>
        <button className="a-btn" disabled={!!busy}>{busy || 'Save changes'}</button>
      </div>
    </form>
  );
}
