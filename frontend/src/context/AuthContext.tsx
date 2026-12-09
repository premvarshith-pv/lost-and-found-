import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getAuthToken, setAuthToken } from '../api/client';
import { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  aiMode: string;
  login: (email: string, password: string) => Promise<User>;
  loginWithGoogleCredential: (credential: string) => Promise<User>;
  register: (payload: { name: string; email: string; password: string; department: string }) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiMode, setAiMode] = useState('DEMO_DETERMINISTIC');

  const refreshUser = async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api.get<{ user: User }>('/auth/me');
      setUser(data.user);
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
    api
      .get<{ aiMode: string }>('/health')
      .then((res) => setAiMode(res.aiMode))
      .catch(() => {});
  }, []);

  const login = async (email: string, password: string) => {
    const data = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const loginWithGoogleCredential = async (credential: string) => {
    const data = await api.post<{ token: string; user: User }>('/auth/google', { credential });
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: { name: string; email: string; password: string; department: string }) => {
    const data = await api.post<{ token: string; user: User }>('/auth/register', payload);
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, aiMode, login, loginWithGoogleCredential, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
