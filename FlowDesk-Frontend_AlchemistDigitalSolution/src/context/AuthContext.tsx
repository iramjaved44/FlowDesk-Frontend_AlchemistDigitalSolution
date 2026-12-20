import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { RegisterPayload, User } from '../types';
import { api, AUTH_STORAGE_KEYS, UNAUTHORIZED_EVENT } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<void>;
  register: (payload: RegisterPayload, remember?: boolean) => Promise<void>;
  logout: () => void;
  updateUser: (u: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => api.getStoredUser());
  const [token, setToken] = useState<string | null>(() => api.getStoredToken());

  const logout = useCallback(() => {
    void api.logout(); // clears storage (and the HttpOnly cookie in cookie mode)
    api.clearAuth();
    setToken(null);
    setUser(null);
  }, []);

  // Keep several tabs in sync: sign out / sign in in one tab is reflected in the others
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key && !AUTH_STORAGE_KEYS.includes(e.key)) return;
      setToken(api.getStoredToken());
      setUser(api.getStoredUser());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // The API layer fires this when the backend answers 401 (expired / revoked token)
  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      token,
      isAuthenticated: !!token && !!user,
      isAdmin: user?.role === 'admin',
      login: async (email, password, remember = true) => {
        const res = await api.login(email, password, remember);
        setToken(res.token);
        setUser(res.user);
      },
      register: async (payload, remember = true) => {
        const res = await api.register(payload, remember);
        setToken(res.token);
        setUser(res.user);
      },
      logout,
      updateUser: (u: User) => setUser(u),
    }),
    [user, token, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
