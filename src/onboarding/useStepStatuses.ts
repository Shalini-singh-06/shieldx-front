import { useOnboarding } from './OnboardingContext';
import { computeStatuses, withCurrentStep } from './navigation';
import type { OnboardingStepState, OnboardingUiStepKey } from './OnboardingProgress';

/** Progress statuses with the step being viewed marked as current. */
export function useStepStatuses(
  currentStep: OnboardingUiStepKey,
): Record<OnboardingUiStepKey, OnboardingStepState> {
  const snapshot = useOnboarding();
  return withCurrentStep(computeStatuses(snapshot), currentStep);
}
