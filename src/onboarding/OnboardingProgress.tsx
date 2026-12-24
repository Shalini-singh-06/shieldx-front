import { Check, Circle, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ONBOARDING_STEP_LABELS } from './constants';

export type OnboardingUiStepKey =
  | 'account'
  | 'organization'
  | 'security'
  | 'profile'
  | 'team'
  | 'preferences'
  | 'complete';

export type OnboardingStepState = 'complete' | 'skipped' | 'current' | 'pending';

export const ONBOARDING_UI_STEPS: Array<{ key: OnboardingUiStepKey; label: string }> = [
  { key: 'account', label: ONBOARDING_STEP_LABELS.account },
  { key: 'organization', label: ONBOARDING_STEP_LABELS.organization },
  { key: 'security', label: 'Security' },
  { key: 'profile', label: ONBOARDING_STEP_LABELS.profile },
  { key: 'team', label: ONBOARDING_STEP_LABELS.team },
  { key: 'preferences', label: ONBOARDING_STEP_LABELS.preferences },
  { key: 'complete', label: ONBOARDING_STEP_LABELS.complete },
];

function StepIcon({ state }: { state: OnboardingStepState }) {
  if (state === 'complete') return <Check className="h-3 w-3" strokeWidth={3} />;
  if (state === 'skipped') return <Minus className="h-3 w-3" strokeWidth={3} />;
  if (state === 'current') return <span className="h-2 w-2 rounded-full bg-emerald-300" />;
  return <Circle className="h-2.5 w-2.5" />;
}

function markerClasses(state: OnboardingStepState): string {
  switch (state) {
    case 'complete':
      return 'border-emerald-400/40 bg-emerald-400/15 text-emerald-300';
    case 'skipped':
      return 'border-amber-400/35 bg-amber-400/10 text-amber-300';
    case 'current':
      return 'border-emerald-400/60 bg-emerald-400/10 text-emerald-300 shadow-[0_0_0_4px_hsl(160_84%_39%/0.08)]';
    default:
      return 'border-border/80 bg-background/40 text-muted-foreground/60';
  }
}

export function OnboardingProgress({
  currentStep,
  statuses,
  compact = false,
}: {
  currentStep: OnboardingUiStepKey;
  statuses: Record<OnboardingUiStepKey, OnboardingStepState>;
  compact?: boolean;
}) {
  if (compact) {
    const total = ONBOARDING_UI_STEPS.length;
    const done = ONBOARDING_UI_STEPS.filter(
      (step) => statuses[step.key] === 'complete' || statuses[step.key] === 'skipped',
    ).length;
    const currentIndex = Math.max(
      0,
      ONBOARDING_UI_STEPS.findIndex((step) => step.key === currentStep),
    );
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="font-medium text-slate-300">
            Step {currentIndex + 1} of {total}
          </span>
          <span>
            {done} of {total} done
          </span>
        </div>
        <div className="flex gap-1" aria-hidden="true">
          {ONBOARDING_UI_STEPS.map((step, index) => {
            const state = statuses[step.key];
            return (
              <span
                key={step.key}
                className={cn(
                  'h-1 flex-1 rounded-full',
                  state === 'complete'
                    ? 'bg-emerald-400'
                    : state === 'skipped'
                      ? 'bg-amber-400/70'
                      : state === 'current' || index < currentIndex
                        ? 'bg-emerald-400/50'
                        : 'bg-muted',
                )}
              />
            );
          })}
        </div>
        <p className="text-[11px] font-medium text-slate-200">
          {ONBOARDING_UI_STEPS.find((step) => step.key === currentStep)?.label ?? 'Onboarding'}
        </p>
      </div>
    );
  }

  return (
    <ol className="space-y-1">
      {ONBOARDING_UI_STEPS.map((step, index) => {
        const state = statuses[step.key];
        const isLast = index === ONBOARDING_UI_STEPS.length - 1;
        return (
          <li key={step.key} className="relative flex gap-3 pb-4 last:pb-0">
            {!isLast ? (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-[13px] top-7 h-[calc(100%-1.25rem)] w-px',
                  state === 'complete' || state === 'skipped' ? 'bg-emerald-400/25' : 'bg-border/70',
                )}
              />
            ) : null}
            <span
              className={cn(
                'relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold',
                markerClasses(state),
              )}
            >
              {state === 'pending' || state === 'current' ? index + 1 : <StepIcon state={state} />}
            </span>
            <div className="min-w-0 pt-0.5">
              <p
                className={cn(
                  'text-xs font-medium',
                  state === 'pending' ? 'text-muted-foreground/70' : 'text-slate-200',
                )}
              >
                {step.label}
              </p>
              <p className="text-[10px] capitalize text-muted-foreground/70">
                {state === 'current' ? 'In progress' : state}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
