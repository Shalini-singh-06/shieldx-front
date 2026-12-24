import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, CircleAlert, Loader2, Minus, PartyPopper } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/auth/AuthProvider';
import { useOnboarding } from '@/onboarding/OnboardingContext';
import { OnboardingShell } from '@/onboarding/OnboardingShell';
import { useStepStatuses } from '@/onboarding/useStepStatuses';
import { ONBOARDING_STEP_LABELS } from '@/onboarding/constants';
import { messageFromError } from '@/hooks/useApiResource';
import { finishOnboarding, type ApiOnboardingStep } from '@/services/api/organizations';

function StepRow({ step }: { step: ApiOnboardingStep }) {
  const skipped = step.status === 'skipped';
  return (
    <li className="flex items-center justify-between gap-3 border-b border-border/50 py-2.5 last:border-0">
      <span className="flex items-center gap-2 text-xs text-slate-200">
        <span
          className={
            skipped
              ? 'flex h-5 w-5 items-center justify-center rounded-full border border-amber-400/35 bg-amber-400/10 text-amber-300'
              : 'flex h-5 w-5 items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-400/10 text-emerald-300'
          }
        >
          {skipped ? <Minus className="h-3 w-3" /> : <Check className="h-3 w-3" />}
        </span>
        {ONBOARDING_STEP_LABELS[step.id] ?? step.id}
      </span>
      <Badge variant={skipped ? 'warning' : 'default'}>
        {skipped ? 'Skipped' : 'Complete'}
      </Badge>
    </li>
  );
}

export function CompleteStepPage() {
  const navigate = useNavigate();
  const { organization, state, refresh } = useOnboarding();
  const { refreshSession } = useAuth();
  const statuses = useStepStatuses('complete');

  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(state?.completed ?? false);
  const started = useRef(false);

  const completedSteps = useMemo(
    () => (state?.steps ?? []).filter((step) => step.status === 'complete'),
    [state],
  );
  const skippedSteps = useMemo(
    () => (state?.steps ?? []).filter((step) => step.status === 'skipped'),
    [state],
  );

  useEffect(() => {
    if (!organization || started.current) return;
    if (state?.completed) {
      setReady(true);
      return;
    }
    started.current = true;
    setFinishing(true);
    finishOnboarding(organization.id)
      .then(async () => {
        const next = await refresh();
        await refreshSession().catch(() => null);
        setReady(true);
        if (next && !next.state?.completed) {
          setReady(true);
        }
      })
      .catch((failure: unknown) => {
        setError(messageFromError(failure));
      })
      .finally(() => setFinishing(false));
  }, [organization, state?.completed, refresh, refreshSession]);

  if (!organization) {
    return null;
  }

  return (
    <OnboardingShell
      currentStep="complete"
      statuses={statuses}
      title="You're all set"
      description="Your ShieldX workspace is configured and the dashboard is unlocked. You can change any of these details later from organization settings."
      wide
      footer={
        <>
          <p className="text-[11px] text-muted-foreground">
            Organization: <span className="text-slate-300">{organization.name}</span>
          </p>
          <Button
            onClick={() => navigate('/overview', { replace: true })}
            disabled={!ready || finishing}
          >
            {finishing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Finalizing…
              </>
            ) : (
              <>
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-5">
          <div className="flex items-center gap-4 rounded-xl border border-emerald-400/25 bg-emerald-400/[0.06] px-5 py-5">
            <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
              {error ? (
                <CircleAlert className="h-6 w-6 text-rose-300" />
              ) : finishing ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <PartyPopper className="h-6 w-6" />
              )}
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">{organization.name}</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {error
                  ? 'Onboarding could not be finalized.'
                  : finishing
                    ? 'Saving completion status…'
                    : ready
                      ? 'Onboarding complete'
                      : 'Preparing completion status…'}
              </p>
            </div>
            {ready && !error ? <Badge variant="default" className="ml-auto">Complete</Badge> : null}
          </div>

          {error ? (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-4 py-3">
              <p className="text-xs text-rose-200">{error}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setError(null);
                    started.current = false;
                    setFinishing(true);
                    finishOnboarding(organization.id)
                      .then(async () => {
                        await refresh();
                        await refreshSession().catch(() => null);
                        setReady(true);
                      })
                      .catch((failure: unknown) => setError(messageFromError(failure)))
                      .finally(() => setFinishing(false));
                  }}
                >
                  Try again
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate('/onboarding/profile', { replace: true })}
                >
                  Review profile
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-border/70 bg-background/40 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Completed steps
            </p>
            {completedSteps.length === 0 ? (
              <p className="mt-2 text-[11px] text-muted-foreground">Nothing completed yet.</p>
            ) : (
              <ul className="mt-1">
                {completedSteps.map((step) => (
                  <StepRow key={step.id} step={step} />
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-border/70 bg-background/40 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Skipped steps
            </p>
            {skippedSteps.length === 0 ? (
              <p className="mt-2 text-[11px] text-muted-foreground">No steps were skipped.</p>
            ) : (
              <ul className="mt-1">
                {skippedSteps.map((step) => (
                  <StepRow key={step.id} step={step} />
                ))}
              </ul>
            )}
            {skippedSteps.length > 0 ? (
              <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
                Skipped steps can be completed later from their workspace pages.
              </p>
            ) : null}
          </div>
        </aside>
      </div>
    </OnboardingShell>
  );
}
