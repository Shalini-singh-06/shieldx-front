import { apiRequest } from './client';
import type { ApiMembershipRole } from './members';

export type ApiOnboardingStepId =
  | 'account'
  | 'organization'
  | 'profile'
  | 'team'
  | 'preferences'
  | 'complete';

export type ApiOnboardingStepStatus = 'complete' | 'skipped' | 'pending';

export interface ApiOnboardingStep {
  id: Exclude<ApiOnboardingStepId, 'complete'>;
  status: ApiOnboardingStepStatus;
}

export interface ApiOnboardingState {
  organizationId: string;
  name: string;
  startedAt: string | null;
  completedAt: string | null;
  completed: boolean;
  completedSteps: string[];
  skippedSteps: string[];
  steps: ApiOnboardingStep[];
  nextStep: 'organization' | 'profile' | 'team' | 'preferences' | null;
}

export interface ApiOrganization {
  id: string;
  slug: string;
  name: string;
  organizationType: string;
  companySize: string;
  country: string;
  timezone: string;
  industry: string;
  website: string;
  supportEmail: string;
  description: string;
  logoDataUrl: string;
  securityAlerts: boolean;
  productUpdates: boolean;
  weeklyDigest: boolean;
  marketingOptIn: boolean;
  onboardingStartedAt: string | null;
  onboardingCompletedAt: string | null;
  onboardingCompletedSteps: string[];
  onboardingSkippedSteps: string[];
  onboarding: Omit<ApiOnboardingState, 'organizationId' | 'name'>;
  createdAt: string;
  updatedAt: string;
  role: ApiMembershipRole;
  permissions: string[];
  counts: {
    memberships: number;
    invitations: number;
    policies: number;
  };
}

export interface CreateOrganizationInput {
  name: string;
  slug?: string;
  organizationType?: string;
  companySize?: string;
  country?: string;
  timezone?: string;
  industry?: string;
  website?: string;
  supportEmail?: string;
  description?: string;
  logoDataUrl?: string;
}

export interface UpdateOrganizationInput {
  name?: string;
  slug?: string;
  organizationType?: string;
  companySize?: string;
  country?: string;
  timezone?: string;
  industry?: string;
  website?: string;
  supportEmail?: string;
  description?: string;
  logoDataUrl?: string;
  securityAlerts?: boolean;
  productUpdates?: boolean;
  weeklyDigest?: boolean;
  marketingOptIn?: boolean;
}

export interface CreatedOrganization {
  organization: ApiOrganization;
  role: ApiMembershipRole;
  permissions: string[];
}

export interface OrganizationPermissions {
  role: ApiMembershipRole;
  permissions: string[];
}

export function fetchOrganizationPermissions(
  organizationId: string,
  signal?: AbortSignal,
): Promise<OrganizationPermissions> {
  return apiRequest<OrganizationPermissions>(
    `/organizations/${organizationId}/permissions`,
    { signal },
  );
}

export interface ApiSession {
  id: string;
  user: { id: string; email: string; displayName: string };
  current: boolean;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
}

export function fetchOrganizationSessions(
  organizationId: string,
  signal?: AbortSignal,
): Promise<{ sessions: ApiSession[] }> {
  return apiRequest<{ sessions: ApiSession[] }>(
    `/organizations/${organizationId}/sessions`,
    { signal },
  );
}

export function revokeOrganizationSession(
  organizationId: string,
  sessionId: string,
): Promise<{ revoked: boolean }> {
  return apiRequest<{ revoked: boolean }>(
    `/organizations/${organizationId}/sessions/${sessionId}`,
    { method: 'DELETE' },
  );
}

export function fetchOrganization(
  organizationId: string,
  signal?: AbortSignal,
): Promise<ApiOrganization> {
  return apiRequest<ApiOrganization>(`/organizations/${organizationId}`, { signal });
}

export function updateOrganization(
  organizationId: string,
  input: UpdateOrganizationInput,
): Promise<ApiOrganization> {
  return apiRequest<ApiOrganization>(`/organizations/${organizationId}`, {
    method: 'PATCH',
    body: input,
  });
}

export function createOrganization(input: CreateOrganizationInput): Promise<CreatedOrganization> {
  return apiRequest<CreatedOrganization>('/organizations', {
    method: 'POST',
    body: input,
  });
}

export interface SwitchOrganizationResponse {
  organization: ApiOrganization;
  role: ApiMembershipRole;
  permissions: string[];
  csrfToken: string;
  expiresAt: string;
}

export function switchOrganization(organizationId: string): Promise<SwitchOrganizationResponse> {
  return apiRequest<SwitchOrganizationResponse>(`/organizations/${organizationId}/switch`, {
    method: 'POST',
  });
}

export function fetchOnboardingState(
  organizationId: string,
  signal?: AbortSignal,
): Promise<ApiOnboardingState> {
  return apiRequest<ApiOnboardingState>(`/organizations/${organizationId}/onboarding`, { signal });
}

export function completeOnboardingStep(
  organizationId: string,
  step: 'profile' | 'team' | 'preferences',
): Promise<ApiOnboardingState> {
  return apiRequest<ApiOnboardingState>(
    `/organizations/${organizationId}/onboarding/steps/${step}/complete`,
    { method: 'POST' },
  );
}

export function skipOnboardingStep(
  organizationId: string,
  step: 'profile' | 'team' | 'preferences',
): Promise<ApiOnboardingState> {
  return apiRequest<ApiOnboardingState>(
    `/organizations/${organizationId}/onboarding/steps/${step}/skip`,
    { method: 'POST' },
  );
}

export function finishOnboarding(organizationId: string): Promise<ApiOnboardingState> {
  return apiRequest<ApiOnboardingState>(`/organizations/${organizationId}/onboarding/complete`, {
    method: 'POST',
  });
}
