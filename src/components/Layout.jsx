import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useSite } from '../context/SiteContext.jsx';
import { useFavorites } from '../lib/favorites.js';
import { waLink } from '../lib/whatsapp.js';
import { DEMO_MODE } from '../lib/config.js';
import { SmoothScroll, useLenis } from './Motion.jsx';
import { HeartIcon, WhatsAppIcon, ArrowIcon } from './Icons.jsx';

export const NAV = [
  { to: '/', label: 'Home' },
  { to: '/collections', label: 'Collections' },
  { to: '/custom-order', label: 'Custom Order' },
  { to: '/about', label: 'About the Artist' },
  { to: '/contact', label: 'Contact & FAQ' },
  { to: '/favorites', label: 'Favourites' },
];

export function Logo({ className = '' }) {
  return (
    <span className={`logo ${className}`} aria-label="SASRART">
      <span aria-hidden="true">SASR</span><em aria-hidden="true">A</em><span aria-hidden="true">RT</span>
    </span>
  );
}

function Header({ onMenu, menuOpen }) {
  const favs = useFavorites();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''} ${menuOpen ? 'is-menu' : ''}`}>
      <Link to="/" className="site-header__logo" aria-label="SASRART home"><Logo /></Link>
      <nav className="site-header__quick" aria-label="Quick links">
        <NavLink to="/collections">Collections</NavLink>
        <NavLink to="/custom-order">Custom</NavLink>
        <NavLink to="/about">About</NavLink>
      </nav>
      <div className="site-header__actions">
        <Link to="/favorites" className="icon-btn" aria-label={`Favourites (${favs.length})`}>
          <HeartIcon />
          {favs.length > 0 && <span className="badge-count">{favs.length}</span>}
        </Link>
        <button type="button" className="menu-btn" aria-expanded={menuOpen} aria-controls="site-menu" onClick={onMenu}>
          <span className="menu-btn__label">{menuOpen ? 'Close' : 'Menu'}</span>
          <span className="menu-btn__lines" aria-hidden="true"><i /><i /></span>
        </button>
      </div>
    </header>
  );
}

function MenuOverlay({ open, onClose }) {
  const { categories, settings } = useSite();
  const ref = useRef(null);
  const lenis = useLenis();

  useEffect(() => {
    if (!open) return undefined;
    lenis?.stop();
    document.body.style.overflow = 'hidden';
    const prev = document.activeElement;
    const first = ref.current?.querySelector('a');
    setTimeout(() => first?.focus(), 50);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const items = [...ref.current.querySelectorAll('a, button')];
        const i = items.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      lenis?.start();
      prev?.focus?.();
    };
  }, [open, onClose, lenis]);

  return (
    <div id="site-menu" ref={ref} className={`menu ${open ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-label="Site menu" aria-hidden={!open} inert={open ? undefined : ''}>
      <div className="menu__inner">
        <nav className="menu__nav" aria-label="Main">
          <ol>
            {NAV.map((n, i) => (
              <li key={n.to} style={{ '--i': i }}>
                <NavLink to={n.to} end={n.to === '/'} onClick={onClose}>
                  <span className="menu__num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="menu__text">{n.label}</span>
                </NavLink>
              </li>
            ))}
          </ol>
        </nav>
        <aside className="menu__aside">
          <div>
            <p className="eyebrow">Collections</p>
            <ul className="menu__cats">
              {categories.map((c) => (
                <li key={c.id}><Link to={`/collections/${c.slug}`} onClick={onClose}>{c.name}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="eyebrow">Get in touch</p>
            <ul className="menu__cats">
              <li><a href={waLink(settings.whatsapp_number)} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
              <li><a href={settings.instagram_url} target="_blank" rel="noopener noreferrer">Instagram</a></li>
            </ul>
          </div>
          <p className="menu__tagline">{settings.tagline}</p>
        </aside>
      </div>
    </div>
  );
}

function Footer() {
  const { settings, categories } = useSite();
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="site-footer__cta">
        <p className="eyebrow">Have something in mind?</p>
        <Link to="/custom-order" className="site-footer__big">
          Let’s create it <em>together</em> <ArrowIcon width={40} height={40} />
        </Link>
      </div>
      <div className="site-footer__grid">
        <div>
          <Logo className="logo--footer" />
          <p className="site-footer__note">{settings.footer_note || settings.tagline}</p>
        </div>
        <nav aria-label="Footer">
          <p className="eyebrow">Explore</p>
          <ul>{NAV.map((n) => <li key={n.to}><Link to={n.to}>{n.label}</Link></li>)}</ul>
        </nav>
        <nav aria-label="Collections">
          <p className="eyebrow">Collections</p>
          <ul>{categories.slice(0, 8).map((c) => <li key={c.id}><Link to={`/collections/${c.slug}`}>{c.name}</Link></li>)}</ul>
        </nav>
        <div>
          <p className="eyebrow">Contact</p>
          <ul>
            <li><a href={waLink(settings.whatsapp_number)} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
            <li><a href={settings.instagram_url} target="_blank" rel="noopener noreferrer">Instagram @{instaHandle(settings.instagram_url)}</a></li>
            {settings.email && <li><a href={`mailto:${settings.email}`}>{settings.email}</a></li>}
            {settings.location && <li>{settings.location}</li>}
          </ul>
        </div>
      </div>
      <div className="site-footer__bottom">
        <p>© {year} {settings.brand_name || 'SASRART'} · Art & handmade jewelry by Sahasra Upparapally. All rights reserved.</p>
        <p>Enquiries on WhatsApp · No online payments</p>
      </div>
    </footer>
  );
}

export function instaHandle(url) {
  const m = String(url || '').match(/instagram\.com\/([^/?#]+)/);
  return m ? m[1] : 'sasrarts';
}

function FloatingWhatsApp() {
  const { settings } = useSite();
  return (
    <a className="wa-float" href={waLink(settings.whatsapp_number, 'Hi SASRART! I have a question.')} target="_blank" rel="noopener noreferrer" aria-label="Chat with SASRART on WhatsApp">
      <WhatsAppIcon width={26} height={26} />
      <span className="wa-float__label">Chat with us</span>
    </a>
  );
}

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setMenuOpen(false), [pathname]);
  return (
    <SmoothScroll>
      <a href="#main" className="skip-link">Skip to content</a>
      {DEMO_MODE && (
        <div className="demo-ribbon" role="note">Demo preview — sample products and placeholder images, not connected to the live database.</div>
      )}
      <Header menuOpen={menuOpen} onMenu={() => setMenuOpen((v) => !v)} />
      <MenuOverlay open={menuOpen} onClose={() => setMenuOpen(false)} />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <FloatingWhatsApp />
    </SmoothScroll>
  );
}
