import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/endpoints.js';
import { setUnauthorizedHandler, tokenStore } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Cât timp verificăm tokenul salvat, rutele protejate așteaptă în loc să redirecționeze.
  const [checking, setChecking] = useState(() => Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    authApi
      .me()
      .then(setUser)
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [logout]);

  const value = useMemo(() => {
    const enter = ({ token, user: account }) => {
      tokenStore.set(token);
      setUser(account);
      return account;
    };
    return {
      user,
      checking,
      logout,
      login: async (data) => enter(await authApi.login(data)),
      register: async (data) => enter(await authApi.register(data)),
    };
  }, [user, checking, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react/only-export-components
export const useAuth = () => useContext(AuthContext);
