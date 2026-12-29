import { apiRequest } from './client';

/**
 * The action a connected activity source explicitly reported for a request.
 * `UNKNOWN` means no source reported an action — the UI must not infer
 * "blocked" from a status code. `REPORTED` is retained for rows written before
 * challenge and log outcomes were stored separately.
 */
export type ActivityAction =
  | 'ALLOWED'
  | 'BLOCKED'
  | 'REPORTED'
  | 'CHALLENGED'
  | 'LOGGED'
  | 'UNKNOWN';

export type ActivitySeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface ActivityLogRow {
  id: string;
  organizationId: string;
  websiteId: string | null;
  incidentId: string | null;
  requestId: string;
  method: string;
  path: string;
  requestAt: string;
  responseAt: string | null;
  durationMs: number | null;
  statusCode: number | null;
  /** Source address reported by the producer, as sent. */
  sourceIp: string | null;
  /** Severity the source assigned to the matched rule. */
  severity: ActivitySeverity | null;
  /** Rule that produced the decision, when the source reported one. */
  ruleId: string | null;
  action: ActivityAction;
  /**
   * Short explanation reported by the source for its action (for example the
   * matched WAF rule). Never contains bodies, cookies or credentials.
   */
  actionReason: string | null;
  respondingService: string | null;
  dataSource: string;
  metadata: Record<string, unknown>;
  website?: { id: string; name: string; domain: string } | null;
  incident?: {
    id: string;
    incidentNumber: string;
    title: string;
    status: string;
  } | null;
}

export interface ActivityLogPage {
  total: number;
  limit: number;
  offset: number;
  items: ActivityLogRow[];
  /** IANA timezone the organization configured for display. */
  timezone: string;
  /** Data sources with at least one stored record in this organization. */
  dataSources: string[];
}

export interface ActivityLogFilters {
  websiteId?: string;
  status?: number;
  action?: ActivityAction;
  severity?: ActivitySeverity;
  dataSource?: string;
  search?: string;
  from?: Date;
  to?: Date;
  limit?: number;
  offset?: number;
}

export function fetchActivityLogs(
  organizationId: string,
  filters: ActivityLogFilters = {},
  signal?: AbortSignal,
): Promise<ActivityLogPage> {
  const params = new URLSearchParams();
  params.set('limit', String(filters.limit ?? 25));
  params.set('offset', String(filters.offset ?? 0));
  if (filters.websiteId) params.set('websiteId', filters.websiteId);
  if (filters.status !== undefined) params.set('status', String(filters.status));
  if (filters.action) params.set('action', filters.action);
  if (filters.severity) params.set('severity', filters.severity);
  if (filters.dataSource) params.set('dataSource', filters.dataSource);
  if (filters.search) params.set('search', filters.search);
  if (filters.from) params.set('from', filters.from.toISOString());
  if (filters.to) params.set('to', filters.to.toISOString());
  return apiRequest<ActivityLogPage>(
    `/organizations/${organizationId}/activity-logs?${params.toString()}`,
    { signal },
  );
}

export function fetchActivityLog(
  organizationId: string,
  activityLogId: string,
  signal?: AbortSignal,
): Promise<ActivityLogRow> {
  return apiRequest<ActivityLogRow>(
    `/organizations/${organizationId}/activity-logs/${activityLogId}`,
    { signal },
  );
}
