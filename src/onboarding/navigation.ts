import type { OnboardingSnapshot } from './OnboardingContext';
import type { OnboardingStepState, OnboardingUiStepKey } from './OnboardingProgress';

const STEP_KEYS: OnboardingUiStepKey[] = [
  'account',
  'organization',
  'security',
  'profile',
  'team',
  'preferences',
  'complete',
];

export function computeStatuses(snapshot: OnboardingSnapshot): Record<
  OnboardingUiStepKey,
  OnboardingStepState
> {
  const byId = new Map(
    (snapshot.state?.steps ?? []).map((step) => [step.id, step.status] as const),
  );
  const statuses = {
    account: 'complete',
    organization: byId.get('organization') ?? 'pending',
    security:
      snapshot.user.mfaEnabled && snapshot.activeOrganization !== null ? 'complete' : 'pending',
    profile: byId.get('profile') ?? 'pending',
    team: byId.get('team') ?? 'pending',
    preferences: byId.get('preferences') ?? 'pending',
    complete: snapshot.state?.completed ? 'complete' : 'pending',
  } as Record<OnboardingUiStepKey, OnboardingStepState>;
  return statuses;
}

/** Marks the step being viewed as current unless it is already finished. */
export function withCurrentStep(
  statuses: Record<OnboardingUiStepKey, OnboardingStepState>,
  currentStep: OnboardingUiStepKey,
): Record<OnboardingUiStepKey, OnboardingStepState> {
  if (statuses[currentStep] === 'pending') {
    return { ...statuses, [currentStep]: 'current' };
  }
  return statuses;
}

export function stepKeys(): OnboardingUiStepKey[] {
  return STEP_KEYS;
}

/**
 * The canonical resume destination. Security (MFA enrolment + organization
 * switch) is required before any tenant-scoped onboarding step is reachable.
 */
export function resolveNextPath(snapshot: OnboardingSnapshot): string {
  if (snapshot.organizations.length === 0) {
    return '/onboarding/organization';
  }
  if (!snapshot.activeOrganization) {
    return '/onboarding/security';
  }
  if (!snapshot.user.mfaEnabled) {
    return '/onboarding/security';
  }
  if (snapshot.state?.completed) {
    return '/overview';
  }
  switch (snapshot.state?.nextStep) {
    case 'organization':
      return '/onboarding/organization';
    case 'profile':
      return '/onboarding/profile';
    case 'team':
      return '/onboarding/team';
    case 'preferences':
      return '/onboarding/preferences';
    default:
      return '/onboarding/complete';
  }
}
