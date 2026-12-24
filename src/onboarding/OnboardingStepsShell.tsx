import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OnboardingProvider, useOnboarding } from './OnboardingContext';

function StepGuard() {
  const { loading, error, user, activeOrganization, organizations, refresh } = useOnboarding();
  const location = useLocation();
  const step = location.pathname.split('/')[2] ?? 'organization';

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your workspace…
        </div>
      </div>
    );
  }

  if (error && !user.email) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-xl border border-border/80 bg-card/80 p-6 text-center">
          <ShieldAlert className="mx-auto h-6 w-6 text-rose-300" />
          <h1 className="mt-3 text-base font-semibold text-white">Workspace setup unavailable</h1>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">{error}</p>
          <Button className="mt-4" onClick={() => void refresh()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (organizations.length === 0 && step !== 'organization') {
    return <Navigate to="/onboarding/organization" replace />;
  }

  // MFA enrolment and the organization switch must happen before any
  // tenant-scoped step can load.
  if (!activeOrganization && step !== 'organization' && step !== 'security') {
    return <Navigate to="/onboarding/security" replace />;
  }
  if (activeOrganization && !user.mfaEnabled && step !== 'organization' && step !== 'security') {
    return <Navigate to="/onboarding/security" replace />;
  }

  return <Outlet />;
}

export function OnboardingStepsShell() {
  return (
    <OnboardingProvider>
      <StepGuard />
    </OnboardingProvider>
  );
}
