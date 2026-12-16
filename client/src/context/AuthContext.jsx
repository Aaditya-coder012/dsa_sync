import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import * as authService from '../services/authService.js';

export const AuthContext = createContext(null);

// Global state is intentionally limited to authentication.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | authenticated | anonymous

  const refresh = useCallback(async () => {
    try {
      const u = await authService.getCurrentUser();
      setUser(u);
      setStatus('authenticated');
      return u;
    } catch {
      setUser(null);
      setStatus('anonymous');
      return null;
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const login = useCallback((returnTo) => window.location.assign(authService.googleLoginUrl(returnTo)), []);
  const logout = useCallback(async () => {
    try { await authService.logout(); } finally { setUser(null); setStatus('anonymous'); }
  }, []);

  const value = useMemo(() => ({ user, status, setUser, refresh, login, logout }), [user, status, refresh, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
