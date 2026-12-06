import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api';
import { resetCartId, tokenStore } from '@/lib/storage';
import { useCart } from './CartContext';
import type { ProfileUpdate, User } from '@/types';

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: { firstName: string; lastName: string; email: string; password: string }) => Promise<User>;
  logout: () => void;
  updateProfile: (input: ProfileUpdate) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!tokenStore.get());
  const { refresh: refreshCart } = useCart();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!tokenStore.get()) return;
    authApi
      .me()
      .then(({ user: u }) => setUser(u))
      .catch(() => tokenStore.set(null))
      .finally(() => setReady(true));
  }, []);

  const onAuthenticated = useCallback(
    async (token: string, u: User) => {
      tokenStore.set(token);
      setUser(u);
      // The API merged the anonymous cart into the account cart: reload it.
      await refreshCart();
      return u;
    },
    [refreshCart]
  );

  const login = useCallback<AuthContextValue['login']>(
    async (email, password) => {
      const { token, user: u } = await authApi.login(email, password);
      return onAuthenticated(token, u);
    },
    [onAuthenticated]
  );

  const register = useCallback<AuthContextValue['register']>(
    async (input) => {
      const { token, user: u } = await authApi.register(input);
      return onAuthenticated(token, u);
    },
    [onAuthenticated]
  );

  const logout = useCallback(() => {
    tokenStore.set(null);
    setUser(null);
    resetCartId(); // never show the account's cart to the next visitor
    queryClient.removeQueries({ queryKey: ['orders'] });
    void refreshCart();
  }, [queryClient, refreshCart]);

  const updateProfile = useCallback<AuthContextValue['updateProfile']>(async (input) => {
    const { user: u } = await authApi.updateMe(input);
    setUser(u);
    return u;
  }, []);

  const value = useMemo(
    () => ({ user, ready, login, register, logout, updateProfile }),
    [user, ready, login, register, logout, updateProfile]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
