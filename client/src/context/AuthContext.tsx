import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '../types/index.js';
import { apiService } from '../services/api.js';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string, initialPocketMoney?: number) => Promise<void>;
  googleLogin: () => Promise<void>;
  logout: () => void;
  demoLogin: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('smartspend_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('smartspend_token');
  });
  const [loading, setLoading] = useState<boolean>(true);

  const refreshMe = async () => {
    if (!localStorage.getItem('smartspend_token')) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiService.getMe();
      if (res.data?.success && res.data?.user) {
        setUser(res.data.user);
        localStorage.setItem('smartspend_user', JSON.stringify(res.data.user));
      }
    } catch (e) {
      console.warn('Session refresh failed:', e);
      logout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshMe();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiService.login({ email, password });
    if (res.data?.success) {
      const { token: newToken, user: newUser } = res.data;
      setToken(newToken);
      setUser(newUser);
      localStorage.setItem('smartspend_token', newToken);
      localStorage.setItem('smartspend_user', JSON.stringify(newUser));
    }
  };

  const signup = async (name: string, email: string, password: string, initialPocketMoney?: number) => {
    const res = await apiService.signup({ name, email, password, initialPocketMoney });
    if (res.data?.success) {
      const { token: newToken, user: newUser } = res.data;
      setToken(newToken);
      setUser(newUser);
      localStorage.setItem('smartspend_token', newToken);
      localStorage.setItem('smartspend_user', JSON.stringify(newUser));
    }
  };

  const googleLogin = async () => {
    const res = await apiService.googleLogin();
    if (res.data?.success) {
      const { token: newToken, user: newUser } = res.data;
      setToken(newToken);
      setUser(newUser);
      localStorage.setItem('smartspend_token', newToken);
      localStorage.setItem('smartspend_user', JSON.stringify(newUser));
    }
  };

  const demoLogin = async () => {
    await login('demo@smartspend.io', 'Password123!');
  };

  const logout = () => {
    apiService.logoutFirebase();
    setUser(null);
    setToken(null);
    localStorage.removeItem('smartspend_token');
    localStorage.removeItem('smartspend_user');
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, signup, googleLogin, logout, demoLogin, refreshMe }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
