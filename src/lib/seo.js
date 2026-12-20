import { useEffect } from 'react';
import { absoluteUrl } from './config.js';

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!content) { el?.remove(); return; }
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

/** Sets the page title, description, Open Graph tags, canonical link and optional JSON-LD. */
export function useSeo({ title, description, image, path, type = 'website', jsonLd, noindex } = {}) {
  useEffect(() => {
    const full = title ? `${title} · SASRART` : 'SASRART — Art and Handmade Jewelry by Sahasra Upparapally';
    document.title = full;
    const desc = description || 'Original art and handmade jewelry by Sahasra Upparapally. Browse collections and enquire on WhatsApp.';
    setMeta('name', 'description', desc);
    setMeta('property', 'og:title', full);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:url', path ? absoluteUrl(path) : window.location.href);
    setMeta('property', 'og:image', image ? new URL(image, window.location.href).href : '');
    setMeta('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : '');
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
    link.href = path ? absoluteUrl(path) : window.location.href;
    let script = document.getElementById('jsonld');
    if (jsonLd) {
      if (!script) { script = document.createElement('script'); script.type = 'application/ld+json'; script.id = 'jsonld'; document.head.appendChild(script); }
      script.textContent = JSON.stringify(jsonLd);
    } else script?.remove();
  }, [title, description, image, path, type, noindex, jsonLd && JSON.stringify(jsonLd)]);
}
