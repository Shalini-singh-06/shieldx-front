import { Navigate } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OnboardingProvider, useOnboarding } from './OnboardingContext';
import { resolveNextPath } from './navigation';

function EntryRedirect() {
  const { loading, error, refresh } = useOnboarding();
  const { state, user, activeOrganization, organizations, targetOrganizationId } = useOnboarding();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Preparing your workspace…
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

  const target = resolveNextPath({
    state,
    user,
    activeOrganization,
    organizations,
    targetOrganizationId,
    organization: null,
  });
  return <Navigate to={target} replace />;
}

export function OnboardingEntry() {
  return (
    <OnboardingProvider>
      <EntryRedirect />
    </OnboardingProvider>
  );
}
