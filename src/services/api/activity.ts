import { apiDownload, apiRequest } from './client';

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

/** Presets resolved by the API in the organization's timezone. */
export type ActivityRangeKey = 'today' | '24h' | '7d' | '30d';

export interface ActivityLogRow {
  id: string;
  organizationId: string;
  websiteId: string | null;
  incidentId: string | null;
  /** When ShieldX linked the row to an incident; null for older rows. */
  incidentLinkedAt: string | null;
  /** Canonical event id reported by the source, when available. */
  eventId: string | null;
  requestId: string;
  method: string;
  path: string;
  /** Request time; derived from response time and duration when both exist. */
  requestAt: string;
  /** Source-reported event time (gateway clock). */
  occurredAt: string | null;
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
  /** ShieldX ingestion time. */
  createdAt: string;
  website?: { id: string; name: string; domain: string } | null;
  incident?: {
    id: string;
    incidentNumber: string;
    title: string;
    status: string;
  } | null;
}

/** The stored security event written from the same canonical event. */
export interface ActivitySecurityEvent {
  id: string;
  eventId: string;
  occurredAt: string;
  receivedAt: string;
  gatewayId: string;
  requestId: string;
  sourceIp: string;
  method: string;
  path: string;
  statusCode: number;
  ruleId: string;
  category: string;
  severity: ActivitySeverity;
  action: 'ALLOW' | 'BLOCK' | 'CHALLENGE' | 'LOG';
  metadata: Record<string, unknown>;
}

export interface ActivityLogDetail extends ActivityLogRow {
  securityEvent: ActivitySecurityEvent | null;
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
  /** HTTP methods with at least one stored record. */
  methods: string[];
  /** Responding services with at least one stored record. */
  respondingServices: string[];
}

export interface ActivityLogFilters {
  websiteId?: string;
  status?: number;
  action?: ActivityAction;
  severity?: ActivitySeverity;
  method?: string;
  respondingService?: string;
  dataSource?: string;
  search?: string;
  range?: ActivityRangeKey;
  from?: Date;
  to?: Date;
  limit?: number;
  offset?: number;
}

export interface ActivityActionCounts {
  ALLOWED: number;
  BLOCKED: number;
  REPORTED: number;
  CHALLENGED: number;
  LOGGED: number;
  UNKNOWN: number;
}

export interface ActivityWebsiteSummary {
  websiteId: string | null;
  name: string | null;
  domain: string | null;
  total: number;
  allowed: number;
  blocked: number;
  challenged: number;
  logged: number;
  reported: number;
  unknown: number;
  highSeverity: number;
}

export type GatewayHealthStatus = 'HEALTHY' | 'DELAYED' | 'OFFLINE' | 'UNKNOWN';

export interface ActivityGatewayTelemetryItem {
  gatewayId: string;
  status: GatewayHealthStatus;
  statusReason: string;
  lastSignalAt: string | null;
  lastEventAt: string | null;
  totalEventsReceived: number;
  websites: Array<{ id: string; name: string; domain: string; lastEventAt: string | null }>;
  freshness: {
    lastEventAt: string | null;
    secondsSinceLastEvent: number | null;
    lastSuccessfulBatchAt: string | null;
    lastBatchId: string | null;
    lastBatchAccepted: number;
    telemetryAvailable: boolean;
    delayed: boolean;
    warning: string | null;
  };
}

export interface ActivitySummary {
  timezone: string;
  range: { from: string | null; to: string | null };
  total: number;
  actions: ActivityActionCounts;
  highSeverity: number;
  criticalSeverity: number;
  websiteActivity: ActivityWebsiteSummary[];
  freshness: {
    oldestRequestAt: string | null;
    latestRequestAt: string | null;
    latestIngestedAt: string | null;
    secondsSinceLatestRequest: number | null;
  };
  gatewayTelemetry: {
    summary: Record<GatewayHealthStatus, number>;
    thresholds: Record<string, number>;
    generatedAt: string;
    items: ActivityGatewayTelemetryItem[];
  };
  generatedAt: string;
}

export interface ActivityRetention {
  retentionDays: number;
  minDays: number;
  maxDays: number;
  cutoff: string;
  totalRecords: number;
  eligibleForPurge: number;
  preservedIncidentLinked: number;
  oldestRecordAt: string | null;
  newestRecordAt: string | null;
  lastPurgeAt: string | null;
  lastPurgeDeleted: number | null;
  sweepEnabled: boolean;
  sweepIntervalSeconds: number;
  sweepMinimumDays: number;
}

/** Builds the shared filter query string so list, summary and export agree. */
function filterParams(filters: ActivityLogFilters, paging: boolean): URLSearchParams {
  const params = new URLSearchParams();
  if (paging) {
    params.set('limit', String(filters.limit ?? 25));
    params.set('offset', String(filters.offset ?? 0));
  }
  if (filters.websiteId) params.set('websiteId', filters.websiteId);
  if (filters.status !== undefined) params.set('status', String(filters.status));
  if (filters.action) params.set('action', filters.action);
  if (filters.severity) params.set('severity', filters.severity);
  if (filters.method) params.set('method', filters.method);
  if (filters.respondingService) params.set('respondingService', filters.respondingService);
  if (filters.dataSource) params.set('dataSource', filters.dataSource);
  if (filters.search) params.set('search', filters.search);
  if (filters.range) params.set('range', filters.range);
  if (filters.from) params.set('from', filters.from.toISOString());
  if (filters.to) params.set('to', filters.to.toISOString());
  return params;
}

export function fetchActivityLogs(
  organizationId: string,
  filters: ActivityLogFilters = {},
  signal?: AbortSignal,
): Promise<ActivityLogPage> {
  return apiRequest<ActivityLogPage>(
    `/organizations/${organizationId}/activity-logs?${filterParams(filters, true).toString()}`,
    { signal },
  );
}

export function fetchActivityLog(
  organizationId: string,
  activityLogId: string,
  signal?: AbortSignal,
): Promise<ActivityLogDetail> {
  return apiRequest<ActivityLogDetail>(
    `/organizations/${organizationId}/activity-logs/${activityLogId}`,
    { signal },
  );
}

export function fetchActivitySummary(
  organizationId: string,
  filters: ActivityLogFilters = {},
  signal?: AbortSignal,
): Promise<ActivitySummary> {
  return apiRequest<ActivitySummary>(
    `/organizations/${organizationId}/activity-logs/summary?${filterParams(filters, false).toString()}`,
    { signal },
  );
}

export function fetchActivityRetention(
  organizationId: string,
  signal?: AbortSignal,
): Promise<ActivityRetention> {
  return apiRequest<ActivityRetention>(
    `/organizations/${organizationId}/activity-logs/retention`,
    { signal },
  );
}

export function updateActivityRetention(
  organizationId: string,
  retentionDays: number,
): Promise<ActivityRetention> {
  return apiRequest<ActivityRetention>(
    `/organizations/${organizationId}/activity-logs/retention`,
    { method: 'PATCH', body: { retentionDays } },
  );
}

export function downloadActivityCsv(
  organizationId: string,
  filters: ActivityLogFilters = {},
  signal?: AbortSignal,
): Promise<{ blob: Blob; filename: string | null; headers: Record<string, string> }> {
  return apiDownload(
    `/organizations/${organizationId}/activity-logs/export?${filterParams(filters, false).toString()}`,
    { signal },
  );
}
