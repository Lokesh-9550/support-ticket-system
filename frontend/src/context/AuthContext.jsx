import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import api, { setTokens, clearTokens, getAccessToken } from '../api/client';

/**
 * Authentication state for the whole app.
 *
 * Tokens live in localStorage (keys "access"/"refresh", managed by the axios
 * client). The provider mirrors the current user object and exposes login,
 * register, logout, and loadMe. On mount it bootstraps the session by loading
 * /auth/me/ when a token is present.
 */

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // initial session bootstrap

  const loadMe = useCallback(async () => {
    const res = await api.get('/auth/me/');
    setUser(res.data);
    return res.data;
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (!getAccessToken()) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await api.get('/auth/me/');
        if (active) setUser(res.data);
      } catch {
        // Token invalid/expired beyond refresh — start clean.
        clearTokens();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (email, password) => {
      const res = await api.post('/auth/login/', { email, password });
      const { access, refresh, user: nextUser } = res.data;
      setTokens({ access, refresh });
      if (nextUser) {
        setUser(nextUser);
        return nextUser;
      }
      return loadMe();
    },
    [loadMe],
  );

  const register = useCallback(
    async (payload) => {
      const res = await api.post('/auth/register/', payload);
      const { access, refresh, user: nextUser } = res.data;
      setTokens({ access, refresh });
      if (nextUser) {
        setUser(nextUser);
        return nextUser;
      }
      return loadMe();
    },
    [loadMe],
  );

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
  }, []);

  const role = user ? user.role : null;

  const value = {
    user,
    loading,
    role,
    isAuthenticated: !!user,
    isStaff: role === 'ADMIN' || role === 'AGENT',
    isAdmin: role === 'ADMIN',
    isCustomer: role === 'CUSTOMER',
    login,
    register,
    logout,
    loadMe,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
