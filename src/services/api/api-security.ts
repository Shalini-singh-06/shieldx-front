import { apiRequest } from './client';

export type ApiPolicyMode = 'MONITOR' | 'ENFORCE';
export type ApiAction = 'LOG' | 'CHALLENGE' | 'BLOCK';
export type ApiFindingType =
  | 'SCHEMA_VIOLATION'
  | 'AUTH_ANOMALY'
  | 'EXCESSIVE_REQUESTS'
  | 'API_KEY_ABUSE'
  | 'SENSITIVE_ENDPOINT'
  | 'VERSION_DRIFT'
  | 'UNUSUAL_RESPONSE';
export type ApiFindingStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'FALSE_POSITIVE';
export type ApiSchemaStatus = 'UNKNOWN' | 'VALID' | 'INVALID';
export type ApiSeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface LiveApiPolicy {
  id: string | null;
  organizationId: string;
  enabled: boolean;
  mode: ApiPolicyMode;
  schemaValidation: boolean;
  schemaAction: ApiAction;
  authAnomaly: boolean;
  authThreshold: number;
  authWindowSeconds: number;
  authAction: ApiAction;
  excessiveRequests: boolean;
  excessiveThreshold: number;
  excessiveWindowSeconds: number;
  excessiveAction: ApiAction;
  apiKeyAbuse: boolean;
  apiKeyThreshold: number;
  apiKeyWindowSeconds: number;
  apiKeyMaxRoutes: number;
  apiKeyAction: ApiAction;
  sensitiveMonitoring: boolean;
  sensitiveAction: ApiAction;
  versionMonitoring: boolean;
  versionAction: ApiAction;
  responsePatterns: boolean;
  responseErrorRate: number;
  responseMinRequests: number;
  responseWindowSeconds: number;
  bodyInspectionEnabled: boolean;
  maxBodyBytes: number;
  persisted: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface LiveApiEndpoint {
  id: string;
  websiteId: string | null;
  method: string;
  path: string;
  name: string;
  description: string;
  version: string;
  authRequired: boolean;
  sensitive: boolean;
  enabled: boolean;
  schemaStatus: ApiSchemaStatus;
  requestCount: number;
  errorCount: number;
  lastStatus: number | null;
  lastSeenAt: string | null;
  firstSeenAt: string | null;
  tags: string[];
  openFindings?: number;
}

export interface LiveApiFinding {
  id: string;
  websiteId: string | null;
  endpointId: string | null;
  type: ApiFindingType;
  severity: ApiSeverity;
  status: ApiFindingStatus;
  title: string;
  description: string;
  occurrenceCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  endpoint?: { id: string; method: string; path: string; version: string } | null;
}

export interface LiveApiRouteLimit {
  id: string;
  websiteId: string | null;
  method: string;
  pathPattern: string;
  threshold: number;
  windowSeconds: number;
  action: ApiAction;
  keySource: 'IP' | 'API_KEY' | 'ROUTE';
  priority: number;
  enabled: boolean;
}

export interface LiveApiIncident {
  id: string;
  source: 'finding' | 'event';
  type: ApiFindingType | null;
  severity: ApiSeverity;
  status: ApiFindingStatus | 'OBSERVED';
  title: string;
  description: string;
  websiteId: string | null;
  endpointId: string | null;
  occurrenceCount: number;
  timestamp: string;
  firstSeenAt: string;
}

export interface LiveApiReport {
  id: string;
  name: string;
  format: 'PDF' | 'CSV' | 'JSON';
  status: 'READY' | 'GENERATING' | 'SCHEDULED';
  rangeStart: string;
  rangeEnd: string;
  createdAt: string;
}

export interface ApiSecurityOverview {
  policy: LiveApiPolicy;
  endpoints: { total: number; sensitive: number; schemaIssues: number };
  specifications: { total: number };
  routeLimits: { total: number };
  findings: {
    open: number;
    acknowledged: number;
    resolved: number;
    critical: number;
    recent: LiveApiFinding[];
  };
  recentEvents: Array<{
    id: string;
    occurredAt: string;
    method: string;
    path: string;
    statusCode: number;
    ruleId: string;
    category: string;
    action: string;
    severity: ApiSeverity;
    sourceIp: string;
    websiteId: string | null;
    type: ApiFindingType | null;
  }>;
  window: { hours: number };
  simulated: boolean;
  dataFidelity: string;
  notice: string;
}

export interface ApiReportSummary {
  rangeStart: string;
  rangeEnd: string;
  endpoints: number;
  findings: {
    total: number;
    open: number;
    bySeverity: Record<string, number>;
    byType: Record<string, number>;
  };
  events: { total: number; blocked: number };
  simulated: boolean;
  notice: string;
}

export interface LiveApiSpecification {
  id: string;
  name: string;
  version: string;
  format: string;
  endpointCount: number;
  contentHash: string;
  simulated: boolean;
  websiteId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Page<T> {
  total: number;
  limit: number;
  offset: number;
  items: T[];
}

function base(organizationId: string): string {
  return `/organizations/${organizationId}/api-security`;
}

export function fetchApiOverview(organizationId: string, signal?: AbortSignal) {
  return apiRequest<ApiSecurityOverview>(`${base(organizationId)}/overview`, { signal });
}

export function fetchApiEndpoints(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<LiveApiEndpoint>>(`${base(organizationId)}/endpoints?limit=200`, {
    signal,
  });
}

export function fetchApiEndpoint(organizationId: string, endpointId: string, signal?: AbortSignal) {
  return apiRequest<{
    endpoint: LiveApiEndpoint;
    findings: LiveApiFinding[];
    recentEvents: ApiSecurityOverview['recentEvents'];
  }>(`${base(organizationId)}/endpoints/${endpointId}`, { signal });
}

export function fetchApiSpecifications(organizationId: string, signal?: AbortSignal) {
  return apiRequest<{ total: number; items: LiveApiSpecification[] }>(
    `${base(organizationId)}/specifications`,
    { signal },
  );
}

export function importApiSpecification(
  organizationId: string,
  input: { name: string; version: string; websiteId?: string | null; document: string },
) {
  return apiRequest<{ specification: LiveApiSpecification; endpointCount: number }>(
    `${base(organizationId)}/specifications`,
    { method: 'POST', body: { ...input, simulated: true } },
  );
}

export function fetchApiFindings(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<LiveApiFinding>>(`${base(organizationId)}/findings?limit=200`, {
    signal,
  });
}

export function updateApiFinding(
  organizationId: string,
  findingId: string,
  input: { status: ApiFindingStatus; note?: string },
) {
  return apiRequest<LiveApiFinding>(`${base(organizationId)}/findings/${findingId}`, {
    method: 'PATCH',
    body: input,
  });
}

export function fetchApiPolicy(organizationId: string, signal?: AbortSignal) {
  return apiRequest<LiveApiPolicy>(`${base(organizationId)}/policy`, { signal });
}

export function updateApiPolicy(
  organizationId: string,
  input: Partial<LiveApiPolicy>,
): Promise<LiveApiPolicy> {
  return apiRequest<LiveApiPolicy>(`${base(organizationId)}/policy`, {
    method: 'PATCH',
    body: input,
  });
}

export function fetchApiRouteLimits(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<LiveApiRouteLimit>>(`${base(organizationId)}/route-limits?limit=200`, {
    signal,
  });
}

export function createApiRouteLimit(
  organizationId: string,
  input: {
    websiteId?: string | null;
    method: string;
    pathPattern: string;
    threshold: number;
    windowSeconds: number;
    action: ApiAction;
    keySource: 'IP' | 'API_KEY' | 'ROUTE';
    priority: number;
  },
) {
  return apiRequest<LiveApiRouteLimit>(`${base(organizationId)}/route-limits`, {
    method: 'POST',
    body: input,
  });
}

export function deleteApiRouteLimit(organizationId: string, limitId: string) {
  return apiRequest<{ deleted: boolean; id: string }>(
    `${base(organizationId)}/route-limits/${limitId}`,
    { method: 'DELETE' },
  );
}

export function fetchApiIncidents(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<LiveApiIncident>>(`${base(organizationId)}/incidents?limit=200`, {
    signal,
  });
}

export function fetchApiReports(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<LiveApiReport>>(`${base(organizationId)}/reports?limit=100`, { signal });
}

export function createApiReport(
  organizationId: string,
  input: { name: string; format: 'PDF' | 'CSV' | 'JSON'; rangeStart: string; rangeEnd: string },
) {
  return apiRequest<{ report: LiveApiReport; summary: ApiReportSummary }>(
    `${base(organizationId)}/reports`,
    { method: 'POST', body: input },
  );
}
