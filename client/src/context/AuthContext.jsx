import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken as persistToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setTokenState] = useState(() => getToken());
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  const clearSession = useCallback(() => {
    persistToken(null);
    setTokenState(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      return null;
    }
    try {
      const data = await api.get('/auth/me');
      setUser(data.user);
      return data.user;
    } catch (err) {
      if (err?.status === 401) clearSession();
      return null;
    }
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (getToken()) {
        await refreshUser();
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshUser]);

  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password });
    persistToken(data.token);
    setTokenState(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await api.post('/auth/register', payload);
    persistToken(data.token);
    setTokenState(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const toggleWishlist = useCallback(async (productId) => {
    const data = await api.post(`/auth/me/wishlist/${productId}`);
    setUser((prev) => (prev ? { ...prev, wishlist: data.wishlist || [] } : prev));
    return data;
  }, []);

  const wishlist = useMemo(() => (Array.isArray(user?.wishlist) ? user.wishlist : []), [user]);

  const wishlistIds = useMemo(
    () =>
      wishlist
        .map((item) => (typeof item === 'string' ? item : item?.id || item?._id))
        .filter(Boolean),
    [wishlist]
  );

  const isInWishlist = useCallback((productId) => wishlistIds.includes(String(productId)), [wishlistIds]);

  const addresses = useMemo(() => (Array.isArray(user?.addresses) ? user.addresses : []), [user]);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.role === 'admin',
      wishlist,
      wishlistIds,
      addresses,
      login,
      register,
      logout,
      refreshUser,
      toggleWishlist,
      isInWishlist,
    }),
    [user, token, loading, wishlist, wishlistIds, addresses, login, register, logout, refreshUser, toggleWishlist, isInWishlist]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside an AuthProvider');
  return ctx;
}

export default AuthContext;
