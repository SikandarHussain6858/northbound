import { useState, useEffect } from 'react';
import { AdminUser, AuthSession } from '../types/auth';
import { api, AUTH_EXPIRED_EVENT, SESSION_STORAGE_KEY } from './api';

const AUTH_EVENT = 'northbound-auth-changed';

export const authService = {
  async login(email: string, pass: string): Promise<{ success: boolean; error?: string }> {
    try {
      const session = await api.adminLogin(email, pass);
      try {
        sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } catch (err) {
        console.error('Failed to save session:', err);
      }
      window.dispatchEvent(new Event(AUTH_EVENT));
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Invalid administrator email or password.'
      };
    }
  },

  clearSession(): void {
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch (err) {
      console.error('Failed to remove session:', err);
    }
    window.dispatchEvent(new Event(AUTH_EVENT));
  },

  async logout(): Promise<void> {
    try {
      await api.adminLogout();
    } catch {
      // Ignore network errors during logout; always clear local session
    }
    this.clearSession();
  },

  getSession(): AuthSession | null {
    try {
      const raw =
        sessionStorage.getItem(SESSION_STORAGE_KEY) ||
        localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const session: AuthSession = JSON.parse(raw);
      if (session.expiresAt && session.expiresAt < Date.now()) {
        this.clearSession();
        return null;
      }
      return session;
    } catch {
      return null;
    }
  },

  isAuthenticated(): boolean {
    return this.getSession() !== null;
  },

  getAdminUser(): AdminUser | null {
    const session = this.getSession();
    return session ? session.user : null;
  }
};

export function useAuth() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    authService.isAuthenticated()
  );
  const [user, setUser] = useState<AdminUser | null>(() => authService.getAdminUser());

  useEffect(() => {
    const update = () => {
      setIsAuthenticated(authService.isAuthenticated());
      setUser(authService.getAdminUser());
    };

    const handleExpired = () => {
      authService.clearSession();
    };

    window.addEventListener(AUTH_EVENT, update);
    window.addEventListener('storage', update);
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => {
      window.removeEventListener(AUTH_EVENT, update);
      window.removeEventListener('storage', update);
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    };
  }, []);

  return {
    isAuthenticated,
    user,
    login: authService.login.bind(authService),
    logout: authService.logout.bind(authService)
  };
}
