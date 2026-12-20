import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ session: null, isAdmin: false, loading: true, recovery: false });

  useEffect(() => {
    let active = true;
    async function apply(session, extra = {}) {
      const isAdmin = session ? await api.checkIsAdmin(session.user.id) : false;
      if (active) setState((s) => ({ ...s, session, isAdmin, loading: false, ...extra }));
    }
    api.getSession().then((s) => apply(s));
    const unsub = api.onAuthChange((event, session) => {
      // Defer to avoid calling Supabase inside its own auth callback.
      setTimeout(() => apply(session, event === 'PASSWORD_RECOVERY' ? { recovery: true } : {}), 0);
    });
    return () => { active = false; unsub(); };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
