import { apiRequest } from './client';
import type { Page } from './websites';

export interface ApiRole {
  id: string;
  organizationId: string | null;
  key: string;
  name: string;
  description: string;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
  memberCount?: number;
  permissions: string[];
  permissionDetails?: Array<{ id: string; key: string; description: string }>;
}

export interface CreateRoleInput {
  key: string;
  name: string;
  description?: string;
  permissions?: string[];
}

export type UpdateRoleInput = Partial<Omit<CreateRoleInput, 'key'>>;

export function fetchRoles(
  organizationId: string,
  params: { limit?: number; offset?: number; includeSystem?: boolean } = {},
  signal?: AbortSignal,
): Promise<Page<ApiRole>> {
  const search = new URLSearchParams();
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  if (params.offset !== undefined) search.set('offset', String(params.offset));
  if (params.includeSystem !== undefined) search.set('includeSystem', String(params.includeSystem));
  const rendered = search.toString();
  return apiRequest<Page<ApiRole>>(
    `/organizations/${organizationId}/roles${rendered ? `?${rendered}` : ''}`,
    { signal },
  );
}

export function createRole(organizationId: string, input: CreateRoleInput): Promise<ApiRole> {
  return apiRequest<ApiRole>(`/organizations/${organizationId}/roles`, {
    method: 'POST',
    body: input,
  });
}

export function updateRole(
  organizationId: string,
  roleId: string,
  input: UpdateRoleInput,
): Promise<ApiRole> {
  return apiRequest<ApiRole>(`/organizations/${organizationId}/roles/${roleId}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteRole(organizationId: string, roleId: string): Promise<{ deleted: true }> {
  return apiRequest<{ deleted: true }>(`/organizations/${organizationId}/roles/${roleId}`, {
    method: 'DELETE',
  });
}

export const roleDisplayNames: Record<string, string> = {
  OWNER: 'Owner',
  ADMIN: 'Administrator',
  SECURITY_ANALYST: 'Security analyst',
  SECURITY_OPERATOR: 'Security operator',
  READ_ONLY_VIEWER: 'Read-only viewer',
  BILLING_MANAGER: 'Billing manager',
};

export function humanizeRole(role: string): string {
  return roleDisplayNames[role] ?? role;
}
