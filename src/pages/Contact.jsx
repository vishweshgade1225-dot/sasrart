import { useSite } from '../context/SiteContext.jsx';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useSeo } from '../lib/seo.js';
import { waLink } from '../lib/whatsapp.js';
import { Reveal } from '../components/Motion.jsx';
import { InstagramIcon, WhatsAppIcon } from '../components/Icons.jsx';
import { instaHandle } from '../components/Layout.jsx';

export default function Contact() {
  const { settings } = useSite();
  const { data: faqs, loading } = useAsync(() => api.listFaqs(), []);
  useSeo({
    title: 'Contact & FAQ', description: 'Contact SASRART on WhatsApp or Instagram, and read answers to common questions.', path: '/contact',
    jsonLd: faqs?.length ? {
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
    } : undefined,
  });
  const digits = settings.whatsapp_number || '';
  const pretty = digits.startsWith('91') && digits.length === 12 ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : `+${digits}`;
  return (
    <div className="page container">
      <header className="page-head">
        <Reveal as="p" className="eyebrow">Contact</Reveal>
        <Reveal as="h1" className="page-title">Say <em>hello.</em></Reveal>
        <Reveal as="p" className="page-lede">The quickest way to reach us is WhatsApp — for questions, enquiries and custom orders.</Reveal>
      </header>
      <div className="contact-cards">
        <Reveal as="a" className="contact-card" href={waLink(settings.whatsapp_number, 'Hi SASRART! I have a question.')} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon width={32} height={32} />
          <span className="contact-card__label">WhatsApp</span>
          <span className="contact-card__value">{pretty}</span>
        </Reveal>
        <Reveal as="a" className="contact-card" href={settings.instagram_url} target="_blank" rel="noopener noreferrer" delay={80}>
          <InstagramIcon width={32} height={32} />
          <span className="contact-card__label">Instagram</span>
          <span className="contact-card__value">@{instaHandle(settings.instagram_url)}</span>
        </Reveal>
      </div>
      {(settings.email || settings.location || settings.business_hours) && (
        <dl className="biz-info">
          {settings.email && <div><dt>Email</dt><dd><a href={`mailto:${settings.email}`}>{settings.email}</a></dd></div>}
          {settings.location && <div><dt>Location</dt><dd>{settings.location}</dd></div>}
          {settings.business_hours && <div><dt>Hours</dt><dd>{settings.business_hours}</dd></div>}
        </dl>
      )}
      <section className="section" aria-labelledby="faq-title">
        <div className="section-head">
          <p className="section-head__label"><span>(?)</span> FAQ</p>
          <h2 className="section-head__title" id="faq-title">Frequently asked <em>questions</em></h2>
        </div>
        {loading ? <p className="hint">Loading…</p> : (
          <div className="faq">
            {(faqs || []).map((f) => (
              <details key={f.id} className="faq__item">
                <summary><span>{f.question}</span><i aria-hidden="true" /></summary>
                <p>{f.answer}</p>
              </details>
            ))}
            {!faqs?.length && <p className="hint">No questions yet — message us on WhatsApp.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
