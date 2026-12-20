import { useState } from 'react';
import { useSite } from '../context/SiteContext.jsx';
import { useSeo } from '../lib/seo.js';
import { customOrderMessage, waLink } from '../lib/whatsapp.js';
import { Reveal } from '../components/Motion.jsx';
import { WhatsAppIcon } from '../components/Icons.jsx';

const EMBEDDED = (() => { try { return window.self !== window.top; } catch { return true; } })();

const BUDGETS = ['Under ₹1,000', '₹1,000 – ₹2,500', '₹2,500 – ₹5,000', '₹5,000 – ₹10,000', 'Above ₹10,000', 'Not sure yet'];

export default function CustomOrder() {
  const { settings, categories } = useSite();
  const [form, setForm] = useState({ type: '', requirements: '', budget: '', name: '', message: '' });
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState('');
  useSeo({ title: 'Custom Order', description: 'Request custom artwork or handmade jewelry from SASRART. Your request is sent on WhatsApp.', path: '/custom-order' });

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const types = [...categories.map((c) => c.name), 'Something else'];

  const submit = (e) => {
    e.preventDefault();
    const err = {};
    if (!form.type) err.type = 'Please choose what you would like made.';
    if (form.requirements.trim().length < 10) err.requirements = 'Please describe your idea in a few words (at least 10 characters).';
    if (form.requirements.length > 1000) err.requirements = 'Please keep this under 1000 characters.';
    if (form.message.length > 1000) err.message = 'Please keep this under 1000 characters.';
    setErrors(err);
    if (Object.keys(err).length) {
      document.getElementById(`co-${Object.keys(err)[0]}`)?.focus();
      return;
    }
    const text = customOrderMessage({
      type: form.type, requirements: form.requirements.trim(), budget: form.budget,
      name: form.name.trim(), message: form.message.trim(),
    });
    const url = waLink(settings.whatsapp_number, text);
    setSent(url);
    // Inside an embedded/sandboxed frame (e.g. a preview), a script-opened tab inherits the
    // sandbox and WhatsApp refuses to load in it, so there we only show the link to tap.
    if (!EMBEDDED) {
      try { window.open(url, '_blank', 'noopener'); } catch { /* blocked: the link below still works */ }
    }
  };

  return (
    <div className="page container">
      <div className="split">
        <header className="page-head split__head">
          <Reveal as="p" className="eyebrow">Custom orders</Reveal>
          <Reveal as="h1" className="page-title">Made <em>for you.</em></Reveal>
          <Reveal as="p" className="page-lede">Describe the artwork or jewelry you have in mind. When you send the form, WhatsApp opens with your request ready to send — we’ll reply there to discuss details.</Reveal>
        </header>
        <form className="form" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="co-type">Product or artwork type <span aria-hidden="true">*</span></label>
            <select id="co-type" value={form.type} onChange={set('type')} aria-invalid={!!errors.type} aria-describedby={errors.type ? 'co-type-err' : undefined} required>
              <option value="">Choose one…</option>
              {types.map((t) => <option key={t}>{t}</option>)}
            </select>
            {errors.type && <p id="co-type-err" className="field__error">{errors.type}</p>}
          </div>
          <div className="field">
            <label htmlFor="co-requirements">Your requirements <span aria-hidden="true">*</span></label>
            <textarea id="co-requirements" rows={5} value={form.requirements} onChange={set('requirements')} maxLength={1000}
              placeholder="Colours, size, style, occasion, reference ideas…" aria-invalid={!!errors.requirements} aria-describedby="co-req-hint" required />
            <p id="co-req-hint" className={errors.requirements ? 'field__error' : 'field__hint'}>{errors.requirements || `${form.requirements.length}/1000`}</p>
          </div>
          <div className="field">
            <label htmlFor="co-budget">Preferred budget</label>
            <select id="co-budget" value={form.budget} onChange={set('budget')}>
              <option value="">Choose a range (optional)</option>
              {BUDGETS.map((b) => <option key={b}>{b}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="co-name">Your name</label>
            <input id="co-name" value={form.name} onChange={set('name')} maxLength={80} autoComplete="name" placeholder="Optional" />
          </div>
          <div className="field">
            <label htmlFor="co-message">Additional message</label>
            <textarea id="co-message" rows={3} value={form.message} onChange={set('message')} maxLength={1000} placeholder="Anything else we should know? (optional)" aria-invalid={!!errors.message} />
            {errors.message && <p className="field__error">{errors.message}</p>}
          </div>
          <button type="submit" className="btn btn--wa btn--block"><WhatsAppIcon /> Send request on WhatsApp</button>
          {sent && (
            <div className="form-success" role="status">
              {EMBEDDED ? (
                <p>Your request is ready. Tap the button below to open it in WhatsApp, then press send.</p>
              ) : (
                <p>WhatsApp opened with your request — don’t forget to press send there. If it didn’t open, use the button below.</p>
              )}
              <a href={sent} target="_blank" rel="noopener noreferrer" className="btn btn--ghost btn--block form-success__btn">
                <WhatsAppIcon /> Open WhatsApp to send
              </a>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
