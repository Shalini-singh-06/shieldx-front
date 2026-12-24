import { Link } from 'react-router-dom';
import { ArrowRight, CircleCheck, CircleDot, ListChecks, Settings, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import { fetchOrganization, type ApiOrganization } from '@/services/api/organizations';
import { ONBOARDING_STEP_LABELS } from '@/onboarding/constants';

function completedLabel(organization: ApiOrganization): string {
  const completed = organization.onboarding.completedSteps.filter((step) =>
    Object.prototype.hasOwnProperty.call(ONBOARDING_STEP_LABELS, step),
  );
  if (completed.length === 0) return 'No steps recorded';
  return completed.map((step) => ONBOARDING_STEP_LABELS[step] ?? step).join(' · ');
}

/**
 * Dashboard banner that keeps the organization onboarding state visible and
 * offers a route back into the organization settings / onboarding review.
 */
export function OnboardingStatusBanner() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const resource = useApiResource(
    organizationId ? `${organizationId}:onboarding-banner` : null,
    (signal) => fetchOrganization(organizationId as string, signal),
  );

  if (!organizationId || !resource.data) {
    return null;
  }

  const organization = resource.data;
  const completed = organization.onboarding.completed;
  const skipped = organization.onboarding.skippedSteps;
  const current = session?.organizationName ?? organization.name;

  return (
    <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] px-4 py-3.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
            {completed ? <CircleCheck className="h-4 w-4" /> : <CircleDot className="h-4 w-4" />}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-slate-100">
                {completed ? 'Onboarding complete' : 'Onboarding in progress'}
              </p>
              <Badge variant="muted" className="gap-1">
                <Sparkles className="h-3 w-3" />
                {current}
              </Badge>
              {skipped.length > 0 ? (
                <Badge variant="warning">{skipped.length} skipped</Badge>
              ) : null}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <ListChecks className="h-3 w-3" />
              {completed ? `Completed: ${completedLabel(organization)}` : 'Pick up where you left off.'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          {!completed ? (
            <Button asChild size="sm" variant="outline">
              <Link to="/onboarding">
                Resume setup
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link to="/onboarding/profile">
                Review profile
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
          <Button asChild size="sm" variant="ghost">
            <Link to="/settings/organization">
              <Settings className="h-3.5 w-3.5" />
              Organization settings
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
