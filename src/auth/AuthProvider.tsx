import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError } from '@/services/api/client';
import * as authApi from '@/services/api/auth';

export type SessionMode = 'live';

export interface Session {
  name: string;
  email: string;
  role: string;
  signedInAt: string;
  /** Sessions are always issued by the control API and scoped to a tenant. */
  mode: SessionMode;
  organizationId?: string;
  organizationSlug?: string;
  organizationName?: string;
  onboardingCompleted?: boolean;
  /** Platform-level role (e.g. SUPER_ADMIN) when the account has one. */
  platformRole?: string | null;
}

interface AuthContextValue {
  session: Session | null;
  isAuthenticated: boolean;
  isLive: boolean;
  signIn: (email: string, password?: string) => Promise<SignInResult>;
  verifyMfa: (code: string) => Promise<Session>;
  signOut: () => Promise<void>;
  /** Re-reads /auth/me so organization and onboarding state stay current. */
  refreshSession: () => Promise<Session | null>;
}

export type SignInResult =
  | { status: 'mfa_required'; challengeExpiresAt?: string }
  | { status: 'authenticated'; session: Session; mfaSetupRequired: boolean };

const STORAGE_KEY = 'shieldx.session';

const AuthContext = createContext<AuthContextValue | null>(null);

function readSession(): Session | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (!parsed.email || !parsed.name || parsed.mode !== 'live') return null;
    return {
      name: parsed.name,
      email: parsed.email,
      role: parsed.role ?? 'Member',
      signedInAt: parsed.signedInAt ?? new Date().toISOString(),
      mode: 'live',
      organizationId: parsed.organizationId,
      organizationSlug: parsed.organizationSlug,
      organizationName: parsed.organizationName,
      onboardingCompleted: parsed.onboardingCompleted,
      platformRole: parsed.platformRole ?? null,
    };
  } catch {
    return null;
  }
}

function writeSession(session: Session | null): void {
  try {
    if (session) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable in private browsing modes; the session
    // stays in memory for the current tab.
  }
}

function nameFromEmail(email: string): string {
  const handle = email.split('@')[0] ?? 'Analyst';
  return handle
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => readSession());

  // Any API call that comes back 401 means the cookie session no longer
  // resolves (expired, revoked from another device, or server restart). Drop the
  // cached identity so ProtectedRoute sends the user back to sign in.
  useEffect(() => {
    const handleUnauthorized = () => {
      setSession((current) => (current === null ? current : null));
      writeSession(null);
    };
    window.addEventListener('shieldx:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('shieldx:unauthorized', handleUnauthorized);
  }, []);

  // A live session lives in an httpOnly cookie. On reload, confirm it still
  // resolves before trusting the cached organization context.
  useEffect(() => {
    if (session?.mode !== 'live') {
      return;
    }
    let cancelled = false;
    authApi
      .me()
      .then((result) => {
        if (cancelled) return;
        const next: Session = {
          name: result.user.displayName || nameFromEmail(result.user.email),
          email: result.user.email,
          role: result.activeOrganization?.role ?? 'Member',
          signedInAt: session.signedInAt,
          mode: 'live',
          organizationId: result.activeOrganization?.id,
          organizationSlug: result.activeOrganization?.slug,
          organizationName: result.activeOrganization?.name,
          onboardingCompleted: result.activeOrganization?.onboardingCompleted,
          platformRole: result.user?.platformRole ?? null,
        };
        setSession(next);
        writeSession(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        // Only a definitive authentication failure clears the session; a
        // temporarily unreachable API keeps the cached session so the user can
        // retry once the control plane is back.
        if (error instanceof ApiError && error.status === 401) {
          setSession(null);
          writeSession(null);
        }
      });
    return () => {
      cancelled = true;
    };
    // Intentionally revalidate only when the session identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.email, session?.mode]);

  const buildSession = useCallback(
    (
      email: string,
      result: authApi.LoginResponse,
    ): Session => ({
      name: result.user?.displayName || nameFromEmail(result.user?.email ?? email),
      email: result.user?.email ?? email,
      role: result.activeOrganization?.role ?? 'Member',
      signedInAt: new Date().toISOString(),
      mode: 'live',
      organizationId: result.activeOrganization?.id,
      organizationSlug: result.activeOrganization?.slug,
      organizationName: result.activeOrganization?.name,
      onboardingCompleted: result.activeOrganization?.onboardingCompleted,
      platformRole: result.user?.platformRole ?? null,
    }),
    [],
  );

  const applySession = useCallback((next: Session) => {
    setSession(next);
    writeSession(next);
    return next;
  }, []);

  const signIn = useCallback(
    async (email: string, password?: string): Promise<SignInResult> => {
      if (!password) {
        throw new ApiError('Password is required.', 401, 'PASSWORD_REQUIRED');
      }

      const result = await authApi.login(email, password);

      if (result.mfaRequired) {
        return {
          status: 'mfa_required',
          challengeExpiresAt: result.challengeExpiresAt,
        };
      }

      const next = applySession(buildSession(email, result));
      return {
        status: 'authenticated',
        session: next,
        mfaSetupRequired: result.mfaSetupRequired ?? false,
      };
    },
    [applySession, buildSession],
  );

  const verifyMfa = useCallback(
    async (code: string): Promise<Session> => {
      const result = await authApi.mfaVerify(code);
      if (result.mfaRequired) {
        throw new ApiError(
          'The MFA challenge expired. Sign in again to get a new one.',
          401,
          'MFA_CHALLENGE_EXPIRED',
        );
      }
      const next = applySession(buildSession(result.user?.email ?? '', result));
      return next;
    },
    [applySession, buildSession],
  );

  const refreshSession = useCallback(async (): Promise<Session | null> => {
    const result = await authApi.me();
    const current = readSession();
    if (!current) return null;
    const next: Session = {
      name: result.user.displayName || nameFromEmail(result.user.email),
      email: result.user.email,
      role: result.activeOrganization?.role ?? 'Member',
      signedInAt: current.signedInAt,
      mode: 'live',
      organizationId: result.activeOrganization?.id,
      organizationSlug: result.activeOrganization?.slug,
      organizationName: result.activeOrganization?.name,
      onboardingCompleted: result.activeOrganization?.onboardingCompleted,
      platformRole: result.user.platformRole ?? null,
    };
    return applySession(next);
  }, [applySession]);

  const signOut = useCallback(async () => {
    const wasLive = session?.mode === 'live';
    setSession(null);
    writeSession(null);
    if (wasLive) {
      await authApi.logout().catch(() => undefined);
    }
  }, [session?.mode]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: session !== null,
      isLive: session?.mode === 'live',
      signIn,
      verifyMfa,
      signOut,
      refreshSession,
    }),
    [session, signIn, verifyMfa, signOut, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
