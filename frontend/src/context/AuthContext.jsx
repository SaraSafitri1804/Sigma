import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { auth, getToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    auth.me().then(setUser).catch(() => auth.logout()).finally(() => setLoading(false));
  }, []);

  // Token kedaluwarsa / tidak valid -> keluar otomatis
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('sigma:unauthorized', onUnauthorized);
    return () => window.removeEventListener('sigma:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email, password) => {
    window.dispatchEvent(new Event('sigma:clear-toasts'));
    const u = await auth.login(email, password);
    setUser(u);
    return u;
  }, []);
  const register = useCallback(async (formData) => {
    window.dispatchEvent(new Event('sigma:clear-toasts'));
    const u = await auth.register(formData);
    setUser(u);
    return u;
  }, []);
  const logout = useCallback(() => {
    auth.logout();
    setUser(null);
    window.dispatchEvent(new Event('sigma:clear-toasts'));
  }, []);
  const refresh = useCallback(async () => {
    const u = await auth.me();
    setUser(u);
    return u;
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refresh }),
    [user, loading, login, register, logout, refresh]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
