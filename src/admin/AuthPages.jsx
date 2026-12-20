import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { api } from '../lib/api.js';
import { absoluteUrl, DEMO_MODE, MISCONFIGURED } from '../lib/config.js';
import { useSeo } from '../lib/seo.js';
import { AdminShell, Misconfigured } from './AdminLayout.jsx';

const emailOk = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim());

export function Login() {
  const { session, isAdmin, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useSeo({ title: 'Owner login', noindex: true });

  if (MISCONFIGURED) return <Misconfigured />;
  if (!loading && session && isAdmin) return <Navigate to={location.state?.from || '/admin'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!emailOk(email)) return setError('Please enter a valid email address.');
    if (password.length < (DEMO_MODE ? 1 : 8)) return setError('Please enter your password (at least 8 characters).');
    setBusy(true);
    try {
      const s = await api.signIn(email.trim(), password);
      const ok = await api.checkIsAdmin(s?.user?.id);
      if (!ok) {
        await api.signOut();
        setError('This account is not authorised to manage the store.');
      } else navigate(location.state?.from || '/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell>
      <h1 className="a-title">Owner login</h1>
      <p className="a-hint">This area is only for the SASRART owner.</p>
      <form className="a-form" onSubmit={submit} noValidate>
        <div className="a-field">
          <label htmlFor="login-email">Email</label>
          <input id="login-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="a-field">
          <label htmlFor="login-password">Password</label>
          <input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p className="a-error" role="alert">{error}</p>}
        <button type="submit" className="a-btn a-btn--block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      {DEMO_MODE && <p className="a-hint">Demo mode: enter any email and password to explore the dashboard.</p>}
      <p className="admin-auth__links"><Link to="/admin/forgot-password">Forgot password?</Link> · <Link to="/">Back to website</Link></p>
    </AdminShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ busy: false, sent: false, error: '' });
  useSeo({ title: 'Reset password', noindex: true });
  if (MISCONFIGURED) return <Misconfigured />;

  const submit = async (e) => {
    e.preventDefault();
    if (!emailOk(email)) return setState({ busy: false, sent: false, error: 'Please enter a valid email address.' });
    setState({ busy: true, sent: false, error: '' });
    try {
      await api.requestPasswordReset(email.trim(), absoluteUrl('/admin/reset-password'));
      setState({ busy: false, sent: true, error: '' });
    } catch (err) {
      setState({ busy: false, sent: false, error: err.message });
    }
  };

  return (
    <AdminShell>
      <h1 className="a-title">Forgot password</h1>
      {state.sent ? (
        <p className="a-success" role="status">If that email belongs to the owner account, a reset link is on its way. Check your inbox (and spam folder).</p>
      ) : (
        <form className="a-form" onSubmit={submit} noValidate>
          <p className="a-hint">Enter your email and we’ll send you a link to choose a new password.</p>
          <div className="a-field">
            <label htmlFor="fp-email">Email</label>
            <input id="fp-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {state.error && <p className="a-error" role="alert">{state.error}</p>}
          <button className="a-btn a-btn--block" disabled={state.busy}>{state.busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
      )}
      <p className="admin-auth__links"><Link to="/admin/login">Back to login</Link></p>
    </AdminShell>
  );
}

export function PasswordForm({ onDone, submitLabel = 'Save new password' }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (pw.length < 8) return setError('Use at least 8 characters.');
    if (pw !== pw2) return setError('The two passwords do not match.');
    setBusy(true);
    try { await api.updatePassword(pw); setPw(''); setPw2(''); onDone?.(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form className="a-form" onSubmit={submit} noValidate>
      <div className="a-field">
        <label htmlFor="np-1">New password</label>
        <input id="np-1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
      <div className="a-field">
        <label htmlFor="np-2">Repeat new password</label>
        <input id="np-2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      </div>
      {error && <p className="a-error" role="alert">{error}</p>}
      <button className="a-btn" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
    </form>
  );
}

export function ResetPassword() {
  const { session, loading } = useAuth();
  const { toast } = useUi();
  const navigate = useNavigate();
  useSeo({ title: 'Choose a new password', noindex: true });
  if (MISCONFIGURED) return <Misconfigured />;
  return (
    <AdminShell>
      <h1 className="a-title">Choose a new password</h1>
      {loading ? <p>Checking your reset link…</p> : session ? (
        <PasswordForm onDone={() => { toast('Password updated.'); navigate('/admin', { replace: true }); }} />
      ) : (
        <p className="a-error">This reset link is invalid or has expired. <Link to="/admin/forgot-password">Request a new one</Link>.</p>
      )}
    </AdminShell>
  );
}
