/**
 * AuthContext - who is logged in, shared with every component.
 * The JWT is kept in localStorage so a refresh keeps you logged in;
 * on load we call /auth/me to get fresh user data from the server
 * (the server is the source of truth for role and wallet balance).
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { TOKEN_KEY } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [providerProfile, setProviderProfile] = useState(null);
  const [loading, setLoading] = useState(Boolean(token)); // true while checking a saved token

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setProviderProfile(null);
  }, []);

  /** Reload the logged-in user (e.g. after payment to update wallet balance). */
  const refreshMe = useCallback(async () => {
    const { data } = await api.get('/auth/me');
    setUser(data.user);
    setProviderProfile(data.providerProfile);
    return data.user;
  }, []);

  // On first load (or token change) verify the token with the server
  useEffect(() => {
    if (!token) return setLoading(false);
    refreshMe()
      .catch(logout)
      .finally(() => setLoading(false));
  }, [token, refreshMe, logout]);

  // The Axios interceptor fires this event when the server answers 401
  useEffect(() => {
    window.addEventListener('sahulat:logout', logout);
    return () => window.removeEventListener('sahulat:logout', logout);
  }, [logout]);

  const saveSession = (data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const login = async (email, password) => saveSession((await api.post('/auth/login', { email, password })).data);
  const register = async (form) => saveSession((await api.post('/auth/register', form)).data);

  return (
    <AuthContext.Provider
      value={{ token, user, providerProfile, loading, login, register, logout, refreshMe, setProviderProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
