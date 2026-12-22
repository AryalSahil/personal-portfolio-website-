import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import {
  adminFetch,
  setInMemoryCsrfToken,
  registerSessionExpiredHandler,
} from '../lib/adminSession.ts';
import { apiUrl } from '../lib/apiConfig.ts';

interface SessionResponse {
  authenticated?: boolean;
  setupRequired?: boolean;
  envConfigured?: boolean;
  envHashInvalid?: boolean;
  credentialSource?: 'env' | 'setup' | 'none';
  role?: 'super_admin';
  csrfToken?: string;
  expiresAt?: number;
  adminLabel?: string;
  error?: string;
  code?: string;
  retryAfterSeconds?: number;
  remainingAttempts?: number;
}

interface AuthContextValue {
  authReady: boolean;
  isAuthenticated: boolean;
  setupRequired: boolean;
  envConfigured: boolean;
  envHashInvalid: boolean;
  credentialSource: 'env' | 'setup' | 'none';
  expiresAt: number | null;
  adminLabel: string;
  submitting: boolean;
  authError: string | null;
  sessionExpiredNotice: boolean;
  login: (password: string) => Promise<boolean>;
  setupPassword: (password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<{ ok: boolean; message?: string; error?: string }>;
  refreshSession: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [envHashInvalid, setEnvHashInvalid] = useState(false);
  const [credentialSource, setCredentialSource] = useState<'env' | 'setup' | 'none'>('none');
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [adminLabel, setAdminLabel] = useState('Administrator');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);

  const applyUnauthenticated = useCallback((expired = false) => {
    setInMemoryCsrfToken('');
    setIsAuthenticated(false);
    setExpiresAt(null);
    if (expired) {
      setSessionExpiredNotice(true);
      setAuthError('Your session has expired. Please enter your password to sign in again.');
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/admin/auth/session'), {
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      const data = (await res.json().catch(() => ({}))) as SessionResponse;
      setSetupRequired(Boolean(data.setupRequired));
      setEnvConfigured(Boolean(data.envConfigured));
      setEnvHashInvalid(Boolean(data.envHashInvalid));
      setCredentialSource(data.credentialSource || 'none');

      if (res.ok && data.authenticated && data.csrfToken) {
        setInMemoryCsrfToken(data.csrfToken);
        setIsAuthenticated(true);
        setExpiresAt(typeof data.expiresAt === 'number' ? data.expiresAt : null);
        setAdminLabel(data.adminLabel || 'Administrator');
        setSessionExpiredNotice(false);
      } else {
        applyUnauthenticated(false);
      }
    } catch {
      applyUnauthenticated(false);
    } finally {
      setAuthReady(true);
    }
  }, [applyUnauthenticated]);

  useEffect(() => {
    registerSessionExpiredHandler(() => applyUnauthenticated(true));
    void refreshSession();
    return () => registerSessionExpiredHandler(null);
  }, [applyUnauthenticated, refreshSession]);

  // Proactively transition back to login when the session expires
  useEffect(() => {
    if (!isAuthenticated || !expiresAt) return;
    const msLeft = expiresAt - Date.now();
    if (msLeft <= 0) {
      applyUnauthenticated(true);
      return;
    }
    const timer = window.setTimeout(() => {
      applyUnauthenticated(true);
    }, Math.min(msLeft + 500, 2_147_000_000));
    return () => window.clearTimeout(timer);
  }, [isAuthenticated, expiresAt, applyUnauthenticated]);

  const login = useCallback(
    async (password: string): Promise<boolean> => {
      if (submitting) return false;
      setSubmitting(true);
      setAuthError(null);
      setSessionExpiredNotice(false);
      try {
        const res = await fetch(apiUrl('/api/admin/auth/login'), {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ password }),
        });
        const data = (await res.json().catch(() => ({}))) as SessionResponse;
        if (!res.ok || !data.authenticated || !data.csrfToken) {
          if (data.code === 'SETUP_REQUIRED') {
            setSetupRequired(true);
          }
          let message = data.error || 'Invalid password. Please try again.';
          if (
            data.code === 'INVALID_PASSWORD' &&
            typeof data.remainingAttempts === 'number' &&
            data.remainingAttempts > 0 &&
            data.remainingAttempts <= 2
          ) {
            message += ` (${data.remainingAttempts} attempt${data.remainingAttempts === 1 ? '' : 's'} left before temporary lockout.)`;
          }
          setAuthError(message);
          return false;
        }

        setInMemoryCsrfToken(data.csrfToken);
        setIsAuthenticated(true);
        setSetupRequired(false);
        setEnvConfigured(Boolean(data.envConfigured));
        setCredentialSource(data.credentialSource || 'env');
        setExpiresAt(typeof data.expiresAt === 'number' ? data.expiresAt : null);
        setAdminLabel(data.adminLabel || 'Administrator');
        setAuthError(null);
        return true;
      } catch {
        setAuthError('Unable to reach the server. Please check your connection and try again.');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [submitting],
  );

  const setupPassword = useCallback(
    async (password: string): Promise<boolean> => {
      if (submitting) return false;
      setSubmitting(true);
      setAuthError(null);
      try {
        const res = await fetch(apiUrl('/api/admin/auth/setup'), {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ password }),
        });
        const data = (await res.json().catch(() => ({}))) as SessionResponse;
        if (!res.ok || !data.authenticated || !data.csrfToken) {
          if (data.code === 'ALREADY_CONFIGURED') {
            setSetupRequired(false);
            await refreshSession();
          }
          setAuthError(data.error || 'Could not save the admin password.');
          return false;
        }

        setInMemoryCsrfToken(data.csrfToken);
        setIsAuthenticated(true);
        setSetupRequired(false);
        setEnvConfigured(false);
        setCredentialSource('setup');
        setExpiresAt(typeof data.expiresAt === 'number' ? data.expiresAt : null);
        setAdminLabel(data.adminLabel || 'Administrator');
        setAuthError(null);
        return true;
      } catch {
        setAuthError('Unable to reach the server. Please try again.');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [submitting, refreshSession],
  );

  const logout = useCallback(async () => {
    try {
      await adminFetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session state even if request fails
    }
    applyUnauthenticated(false);
    setAuthError(null);
    setSessionExpiredNotice(false);
  }, [applyUnauthenticated]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    try {
      const res = await adminFetch('/api/admin/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'Could not update password.' };
      }
      return { ok: true, message: data.message || 'Password updated successfully.' };
    } catch {
      return { ok: false, error: 'Network error while updating password.' };
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        isAuthenticated,
        setupRequired,
        envConfigured,
        envHashInvalid,
        credentialSource,
        expiresAt,
        adminLabel,
        submitting,
        authError,
        sessionExpiredNotice,
        login,
        setupPassword,
        logout,
        changePassword,
        refreshSession,
        clearError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
