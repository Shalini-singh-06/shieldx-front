import { apiRequest } from './client';

export type ApiMembershipRole =
  | 'OWNER'
  | 'ADMIN'
  | 'SECURITY_MANAGER'
  | 'SECURITY_ANALYST'
  | 'SECURITY_OPERATOR'
  | 'EXECUTIVE'
  | 'READ_ONLY_VIEWER'
  | 'BILLING_MANAGER';

export type ApiMembershipStatus = 'ACTIVE' | 'SUSPENDED';

export interface ApiMember {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  role: ApiMembershipRole;
  status: ApiMembershipStatus;
  mfaEnabled: boolean;
  emailVerified: boolean;
  lastLoginAt: string | null;
  joinedAt: string;
}

export interface MemberPage {
  members: ApiMember[];
  total: number;
  limit: number;
  offset: number;
}

export interface ApiInvitation {
  id: string;
  email: string;
  role: ApiMembershipRole;
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
  invitedBy: { id: string; email: string; displayName: string } | null;
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const rendered = search.toString();
  return rendered ? `?${rendered}` : '';
}

export function fetchMembers(
  organizationId: string,
  params: { limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<MemberPage> {
  return apiRequest<MemberPage>(
    `/organizations/${organizationId}/members${queryString(params)}`,
    { signal },
  );
}

export function updateMemberRole(
  organizationId: string,
  membershipId: string,
  role: ApiMembershipRole,
): Promise<ApiMember> {
  return apiRequest<ApiMember>(
    `/organizations/${organizationId}/members/${membershipId}`,
    { method: 'PATCH', body: { role } },
  );
}

export function removeMember(
  organizationId: string,
  membershipId: string,
): Promise<{ removed: true }> {
  return apiRequest<{ removed: true }>(
    `/organizations/${organizationId}/members/${membershipId}`,
    { method: 'DELETE' },
  );
}

export function fetchInvitations(
  organizationId: string,
  signal?: AbortSignal,
): Promise<{ invitations: ApiInvitation[] }> {
  return apiRequest<{ invitations: ApiInvitation[] }>(
    `/organizations/${organizationId}/invitations`,
    { signal },
  );
}

export function inviteMember(
  organizationId: string,
  input: { email: string; role: ApiMembershipRole },
): Promise<{ invitation: ApiInvitation; invitationToken?: string }> {
  return apiRequest<{ invitation: ApiInvitation; invitationToken?: string }>(
    `/organizations/${organizationId}/invitations`,
    { method: 'POST', body: input },
  );
}

export function revokeInvitation(
  organizationId: string,
  invitationId: string,
): Promise<{ revoked: true }> {
  return apiRequest<{ revoked: true }>(
    `/organizations/${organizationId}/invitations/${invitationId}`,
    { method: 'DELETE' },
  );
}
