import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  auth,
  db,
  PRIMARY_ADMIN_EMAIL,
  signInWithGoogle,
  logOutUser,
  authFetch,
  testFirestoreConnection,
} from '../lib/firebase.ts';
import type { AdminRole } from '../shared/types.ts';
import { recordAuditLog } from '../lib/dataService.ts';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAuthorizedAdmin: boolean;
  adminRole: AdminRole | null;
  canWrite: boolean;
  isSuperAdmin: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    void testFirestoreConnection();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError(null);

      if (!firebaseUser) {
        setAdminRole(null);
        setAuthReady(true);
        return;
      }

      if (!firebaseUser.emailVerified) {
        setAdminRole(null);
        setAuthError('Please verify your email address before accessing the admin dashboard.');
        setAuthReady(true);
        return;
      }

      // Server-side cryptographic verification of ID token
      try {
        const res = await authFetch('/api/auth/verify', { method: 'POST' });
        if (!res.ok) {
          setAdminRole(null);
          setAuthReady(true);
          return;
        }
      } catch {
        // Proceed to Firestore RBAC lookup even if proxy check transiently fails
      }

      if (firebaseUser.email === PRIMARY_ADMIN_EMAIL) {
        setAdminRole('super_admin');
        setAuthReady(true);
        return;
      }

      try {
        const snap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        if (snap.exists() && snap.data()?.active === true) {
          const role = snap.data()?.role as AdminRole;
          setAdminRole(role === 'super_admin' || role === 'editor' || role === 'viewer' ? role : null);
        } else {
          setAdminRole(null);
        }
      } catch {
        setAdminRole(null);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const signIn = useCallback(async () => {
    setAuthError(null);
    try {
      const result = await signInWithGoogle();
      if (result.user.email === PRIMARY_ADMIN_EMAIL && result.user.emailVerified) {
        await recordAuditLog({
          actorUid: result.user.uid,
          actorEmail: result.user.email || '',
          action: 'SIGN_IN',
          module: 'auth',
          recordId: result.user.uid,
          summary: 'Signed in via Google Authentication',
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-in was cancelled or failed.';
      setAuthError(message.includes('popup-closed') ? 'Sign-in window closed before completing.' : message);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (user && adminRole) {
      await recordAuditLog({
        actorUid: user.uid,
        actorEmail: user.email || '',
        action: 'SIGN_OUT',
        module: 'auth',
        recordId: user.uid,
        summary: 'Signed out of admin dashboard',
      });
    }
    await logOutUser();
    setAdminRole(null);
  }, [user, adminRole]);

  const isAuthorizedAdmin = Boolean(user && adminRole);
  const canWrite = adminRole === 'super_admin' || adminRole === 'editor';
  const isSuperAdmin = adminRole === 'super_admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAuthorizedAdmin,
        adminRole,
        canWrite,
        isSuperAdmin,
        authError,
        signIn,
        signOut,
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
