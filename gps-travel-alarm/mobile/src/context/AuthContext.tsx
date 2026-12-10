import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import apiClient, { mobileTokenStorage } from '../api/client';
import type { UserProfile } from '../types/models';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (name: string, email: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = await mobileTokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const response = await apiClient.get('/users/me');
      setUser(response.data.data);
    } catch {
      await mobileTokenStorage.clear();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (email: string, password: string) => {
    const response = await apiClient.post('/auth/login', { email, password });
    const { accessToken, refreshToken, user: userData } = response.data.data;
    await mobileTokenStorage.setTokens(accessToken, refreshToken);
    setUser(userData);
    return userData;
  };

  const register = async (name: string, email: string, password: string) => {
    const response = await apiClient.post('/auth/register', { name, email, password });
    const { accessToken, refreshToken, user: userData } = response.data.data;
    await mobileTokenStorage.setTokens(accessToken, refreshToken);
    setUser(userData);
    return userData;
  };

  const logout = async () => {
    const refreshToken = await mobileTokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await apiClient.post('/auth/logout', { refreshToken });
      }
    } finally {
      await mobileTokenStorage.clear();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
