import { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  auth,
  db,
  signInWithGoogle,
  logOutUser,
  authFetch,
  testFirestoreConnection,
} from '../lib/firebase.ts';
import type { AdminRole } from '../shared/types.ts';
import { recordAuditLog } from '../lib/dataService.ts';

export type AuthDenialReason =
  | 'unauthorized'
  | 'unverified'
  | 'session_expired'
  | 'network_error'
  | null;

interface VerifyResponse {
  verified?: boolean;
  uid?: string;
  email?: string;
  displayName?: string;
  isPrimaryOwner?: boolean;
  role?: AdminRole | null;
  isAuthorized?: boolean;
  error?: string;
  code?: string;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  verifying: boolean;
  signingIn: boolean;
  isAuthorizedAdmin: boolean;
  adminRole: AdminRole | null;
  canWrite: boolean;
  isSuperAdmin: boolean;
  denialReason: AuthDenialReason;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  retryVerification: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function friendlyAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in was cancelled before finishing. Please try again.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network error while connecting to Google. Check your connection and try again.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many sign-in attempts. Please wait a moment before trying again.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return 'This domain is not authorized for Google Sign-In.';
  }
  return 'Could not complete sign-in. Please try again.';
}

async function ensureSuperAdminRecord(firebaseUser: User, email: string, displayName: string): Promise<void> {
  try {
    const adminRef = doc(db, 'admins', firebaseUser.uid);
    const snap = await getDoc(adminRef);
    if (!snap.exists()) {
      // Strictly allowed by Firestore rules only when request.auth.token.email is the verified owner email
      await setDoc(adminRef, {
        uid: firebaseUser.uid,
        email,
        displayName: displayName.slice(0, 120),
        role: 'super_admin',
        active: true,
        addedBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Super Admin Firestore sync warning:', err);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [denialReason, setDenialReason] = useState<AuthDenialReason>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const explicitSignInRef = useRef(false);

  const resolveAuthorization = useCallback(async (firebaseUser: User | null) => {
    setUser(firebaseUser);
    setAuthError(null);
    setDenialReason(null);

    if (!firebaseUser) {
      setAdminRole(null);
      setVerifying(false);
      setAuthReady(true);
      return;
    }

    if (!firebaseUser.emailVerified) {
      setAdminRole(null);
      setDenialReason('unverified');
      setAuthError('Please verify your Google email address before accessing the admin dashboard.');
      setVerifying(false);
      setAuthReady(true);
      return;
    }

    setVerifying(true);
    try {
      // Step 1: Verify ID token cryptographically on the backend and resolve primary Super Admin role
      const res = await authFetch('/api/auth/verify', { method: 'POST' }, firebaseUser);
      const data = (await res.json().catch(() => ({}))) as VerifyResponse;

      if (res.status === 401) {
        // Token expired or invalid even after refresh — sign out cleanly to prevent login loops
        setAdminRole(null);
        setDenialReason('session_expired');
        setAuthError(data.error || 'Your session has expired. Please sign in again.');
        await logOutUser().catch(() => {});
        return;
      }

      if (res.status === 403 && data.code === 'EMAIL_UNVERIFIED') {
        setAdminRole(null);
        setDenialReason('unverified');
        setAuthError(data.error || 'Email verification is required.');
        return;
      }

      if (res.ok && data.verified && data.isPrimaryOwner && data.role === 'super_admin') {
        setAdminRole('super_admin');
        setDenialReason(null);
        await ensureSuperAdminRecord(
          firebaseUser,
          data.email || (firebaseUser.email || '').trim().toLowerCase(),
          data.displayName || firebaseUser.displayName || 'Aryal Sahil',
        );
        if (explicitSignInRef.current) {
          explicitSignInRef.current = false;
          await recordAuditLog({
            actorUid: firebaseUser.uid,
            actorEmail: data.email || (firebaseUser.email || '').trim().toLowerCase(),
            action: 'SIGN_IN',
            module: 'auth',
            recordId: firebaseUser.uid,
            summary: 'Signed in as Super Admin via Google Authentication',
          });
        }
        return;
      }

      if (!res.ok) {
        // Backend verification unavailable (e.g., transient 5xx/429) — avoid falsely labeling the user unauthorized
        setAdminRole(null);
        setDenialReason('network_error');
        setAuthError(data.error || 'Could not verify your session right now. Please try again.');
        return;
      }

      // Step 2: Non-owner verified user — check rule-protected Firestore RBAC record (/admins/{uid})
      const snap = await getDoc(doc(db, 'admins', firebaseUser.uid));
      if (snap.exists() && snap.data()?.active === true) {
        const role = snap.data()?.role as AdminRole;
        if (role === 'super_admin' || role === 'editor' || role === 'viewer') {
          setAdminRole(role);
          setDenialReason(null);
          if (explicitSignInRef.current) {
            explicitSignInRef.current = false;
            await recordAuditLog({
              actorUid: firebaseUser.uid,
              actorEmail: data.email || (firebaseUser.email || '').trim().toLowerCase(),
              action: 'SIGN_IN',
              module: 'auth',
              recordId: firebaseUser.uid,
              summary: `Signed in as ${role} via Google Authentication`,
            });
          }
          return;
        }
      }

      // Genuinely unauthorized account
      explicitSignInRef.current = false;
      setAdminRole(null);
      setDenialReason('unauthorized');
    } catch {
      // Network/proxy failure: fall back strictly to Firestore security-rule-enforced RBAC document lookup
      try {
        const snap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        if (snap.exists() && snap.data()?.active === true) {
          const role = snap.data()?.role as AdminRole;
          if (role === 'super_admin' || role === 'editor' || role === 'viewer') {
            setAdminRole(role);
            setDenialReason(null);
            return;
          }
        }
        setAdminRole(null);
        setDenialReason('network_error');
        setAuthError('Unable to reach the verification service. Please check your connection and retry.');
      } catch {
        setAdminRole(null);
        setDenialReason('network_error');
        setAuthError('Unable to reach the verification service. Please check your connection and retry.');
      }
    } finally {
      setVerifying(false);
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    void testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      void resolveAuthorization(firebaseUser);
    });
    return () => unsubscribe();
  }, [resolveAuthorization]);

  const signIn = useCallback(async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    setDenialReason(null);
    explicitSignInRef.current = true;
    try {
      await signInWithGoogle();
    } catch (err) {
      explicitSignInRef.current = false;
      setAuthError(friendlyAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }, [signingIn]);

  const signOut = useCallback(async () => {
    explicitSignInRef.current = false;
    if (user && adminRole) {
      await recordAuditLog({
        actorUid: user.uid,
        actorEmail: user.email || '',
        action: 'SIGN_OUT',
        module: 'auth',
        recordId: user.uid,
        summary: 'Signed out of admin dashboard',
      }).catch(() => {});
    }
    await logOutUser();
    setAdminRole(null);
    setDenialReason(null);
    setAuthError(null);
  }, [user, adminRole]);

  const retryVerification = useCallback(async () => {
    await resolveAuthorization(auth.currentUser);
  }, [resolveAuthorization]);

  const isAuthorizedAdmin = Boolean(user && adminRole);
  const canWrite = adminRole === 'super_admin' || adminRole === 'editor';
  const isSuperAdmin = adminRole === 'super_admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        verifying,
        signingIn,
        isAuthorizedAdmin,
        adminRole,
        canWrite,
        isSuperAdmin,
        denialReason,
        authError,
        signIn,
        signOut,
        retryVerification,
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
