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
import { me, type LiveOrganization, type LiveUser } from '@/services/api/auth';
import {
  fetchOnboardingState,
  fetchOrganization,
  type ApiOnboardingState,
  type ApiOrganization,
} from '@/services/api/organizations';

export interface OnboardingSnapshot {
  user: LiveUser;
  activeOrganization: LiveOrganization | null;
  organizations: LiveOrganization[];
  /** The organization the journey is configuring (active, or the first owned). */
  targetOrganizationId: string | null;
  organization: ApiOrganization | null;
  state: ApiOnboardingState | null;
}

interface OnboardingContextValue extends OnboardingSnapshot {
  loading: boolean;
  error: string | null;
  refresh: () => Promise<OnboardingSnapshot | null>;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<OnboardingSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<OnboardingSnapshot | null> => {
    const meData = await me();
    const active = meData.activeOrganization;
    const targetId = active?.id ?? meData.organizations[0]?.id ?? null;

    let organization: ApiOrganization | null = null;
    let state: ApiOnboardingState | null = null;
    if (active) {
      const [organizationResult, stateResult] = await Promise.all([
        fetchOrganization(active.id),
        fetchOnboardingState(active.id),
      ]);
      organization = organizationResult;
      state = stateResult;
    }

    const next: OnboardingSnapshot = {
      user: meData.user,
      activeOrganization: active,
      organizations: meData.organizations,
      targetOrganizationId: targetId,
      organization,
      state,
    };
    setSnapshot(next);
    return next;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const next = await load();
      setError(null);
      return next;
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'The onboarding details could not be loaded. Try again.',
      );
      return null;
    }
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    load()
      .catch((failure: unknown) => {
        if (cancelled) return;
        setError(
          failure instanceof ApiError
            ? failure.message
            : 'The onboarding details could not be loaded. Try again.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const value = useMemo<OnboardingContextValue | null>(() => {
    if (!snapshot) return null;
    return {
      ...snapshot,
      loading,
      error,
      refresh: async () => {
        const next = await refresh();
        setLoading(false);
        return next;
      },
    };
  }, [snapshot, loading, error, refresh]);

  if (!value) {
    return (
      <OnboardingContext.Provider
        value={{
          user: {
            id: '',
            email: '',
            displayName: '',
            emailVerified: true,
            mfaEnabled: false,
            platformRole: null,
          },
          activeOrganization: null,
          organizations: [],
          targetOrganizationId: null,
          organization: null,
          state: null,
          loading,
          error,
          refresh,
        }}
      >
        {children}
      </OnboardingContext.Provider>
    );
  }

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingContextValue {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
}
