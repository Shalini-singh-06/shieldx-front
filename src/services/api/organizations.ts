import { apiRequest } from './client';
import type { ApiMembershipRole } from './members';

export interface ApiOrganization {
  id: string;
  slug: string;
  name: string;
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

export interface UpdateOrganizationInput {
  name?: string;
  slug?: string;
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
