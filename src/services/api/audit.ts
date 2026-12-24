import { apiRequest } from './client';

export interface ApiAuditLog {
  id: string;
  organizationId: string;
  actorId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  actor?: { id: string; email: string; displayName: string } | null;
}

export interface AuditLogQuery {
  action?: string;
  resourceType?: string;
  resourceId?: string;
  actorId?: string;
  search?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export interface AuditLogPage {
  logs: ApiAuditLog[];
  total: number;
  limit: number;
  offset: number;
}

function queryString(params: AuditLogQuery): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const rendered = search.toString();
  return rendered ? `?${rendered}` : '';
}

export function fetchAuditLogs(
  organizationId: string,
  params: AuditLogQuery = {},
  signal?: AbortSignal,
): Promise<AuditLogPage> {
  return apiRequest<AuditLogPage>(
    `/organizations/${organizationId}/audit-logs${queryString(params)}`,
    { signal },
  );
}
