import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { api } from '../lib/api.js';
import { DEMO_MODE, MISCONFIGURED } from '../lib/config.js';
import { useSeo } from '../lib/seo.js';
import { Logo } from '../components/Layout.jsx';
import { MenuIcon, CloseIcon } from '../components/Icons.jsx';

const LINKS = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/content', label: 'Website content' },
  { to: '/admin/faqs', label: 'FAQs' },
  { to: '/admin/account', label: 'Account' },
];

export function AdminShell({ children }) {
  return (
    <div className="admin-auth">
      <div className="admin-auth__card">
        <Link to="/" className="admin-auth__logo" aria-label="SASRART home"><Logo /></Link>
        {DEMO_MODE && <p className="a-demo">Demo mode — not connected to Supabase. Changes are saved only in this browser.</p>}
        {children}
      </div>
    </div>
  );
}

export function Misconfigured() {
  return (
    <AdminShell>
      <h1 className="a-title">Setup needed</h1>
      <p>This website is not connected to its database yet. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to the hosting environment and redeploy. See README.md.</p>
    </AdminShell>
  );
}

/** Guards every /admin page: must be signed in AND listed in admin_profiles. */
export default function AdminLayout() {
  const { session, isAdmin, loading } = useAuth();
  const { toast } = useUi();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  useSeo({ title: 'Dashboard', noindex: true });
  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!loading && session && !isAdmin) {
      api.signOut();
      toast('This account is not authorised to manage the store.', 'error');
    }
  }, [loading, session, isAdmin, toast]);

  if (MISCONFIGURED) return <Misconfigured />;
  if (loading) return <div className="admin-loading" role="status">Checking your sign-in…</div>;
  if (!session || !isAdmin) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;

  const logout = async () => {
    await api.signOut();
    toast('You have been signed out.');
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="admin">
      <a href="#admin-main" className="skip-link">Skip to content</a>
      <header className="admin-top">
        <button type="button" className="admin-top__menu" aria-expanded={open} aria-controls="admin-nav" onClick={() => setOpen((v) => !v)}>
          {open ? <CloseIcon /> : <MenuIcon />}<span className="sr-only">Menu</span>
        </button>
        <Link to="/admin" className="admin-top__logo"><Logo /> <span>Studio</span></Link>
        <a href={`${import.meta.env.BASE_URL}${import.meta.env.VITE_ROUTER === 'hash' ? '#/' : ''}`} target="_blank" rel="noopener noreferrer" className="admin-top__view">View website ↗</a>
      </header>
      <nav id="admin-nav" className={`admin-nav ${open ? 'is-open' : ''}`} aria-label="Dashboard">
        <ul>
          {LINKS.map((l) => <li key={l.to}><NavLink to={l.to} end={l.end}>{l.label}</NavLink></li>)}
        </ul>
        <div className="admin-nav__foot">
          <p className="a-hint">Signed in as<br /><strong>{session.user.email}</strong></p>
          <button type="button" className="a-btn a-btn--ghost a-btn--block" onClick={logout}>Log out</button>
        </div>
      </nav>
      <main id="admin-main" className="admin-main" tabIndex={-1}>
        {DEMO_MODE && <p className="a-demo">Demo mode — not connected to Supabase. Changes are saved only in this browser.</p>}
        <Outlet />
      </main>
    </div>
  );
}
