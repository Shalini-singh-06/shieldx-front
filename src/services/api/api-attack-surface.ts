import { apiRequest } from './client';

export type ApiDiscoverySource =
  | 'OPENAPI_IMPORT'
  | 'GATEWAY_TELEMETRY'
  | 'MANUAL_ENTRY'
  | 'APPLICATION_INVENTORY';

export type ApiEndpointStatus = 'ACTIVE' | 'INACTIVE' | 'DEPRECATED' | 'UNVERIFIED';

export type ApiChangeType =
  | 'ENDPOINT_ADDED'
  | 'ENDPOINT_REMOVED'
  | 'TRAFFIC_OBSERVED'
  | 'METHOD_CHANGED'
  | 'PARAMETER_ADDED'
  | 'PARAMETER_REMOVED'
  | 'REQUEST_SCHEMA_CHANGED'
  | 'RESPONSE_SCHEMA_CHANGED'
  | 'AUTH_CHANGED'
  | 'STATUS_CHANGED';

export type ApiChangeConfidence =
  | 'CONFIRMED_SCHEMA_CHANGE'
  | 'OBSERVED_TRAFFIC_CHANGE'
  | 'MISSING_TELEMETRY'
  | 'UNVERIFIED_REMOVAL'
  | 'MANUAL_OVERRIDE';

export type ApiSchemaStatus = 'UNKNOWN' | 'VALID' | 'INVALID';

export type ApiEvidenceState =
  | 'DOCUMENTED_AND_OBSERVED'
  | 'DOCUMENTED_ONLY'
  | 'OBSERVED_ONLY'
  | 'UNVERIFIED';

export interface ApiRiskIndicator {
  code: string;
  severity: 'info' | 'low' | 'medium';
  label: string;
  recommendation: string;
  evidence: string;
}

export interface ApiEndpointSourceView {
  source: ApiDiscoverySource;
  confidence: number;
  firstObservedAt: string;
  lastObservedAt: string | null;
  evidence: Record<string, unknown>;
}

export interface AttackSurfaceEndpoint {
  id: string;
  organizationId: string;
  websiteId: string | null;
  website: { id: string; name: string; domain: string } | null;
  method: string;
  path: string;
  version: string;
  name: string;
  description: string;
  operationId: string;
  authRequired: boolean;
  authScheme: string | null;
  deprecated: boolean;
  documented: boolean;
  observed: boolean;
  status: ApiEndpointStatus;
  confidence: number;
  discoverySource: ApiDiscoverySource;
  queryParameters: string[];
  pathParameters: string[];
  requestContentTypes: string[];
  responseContentTypes: string[];
  requestSchema: unknown;
  responseSchema: unknown;
  tags: string[];
  schemaStatus: ApiSchemaStatus;
  requestCount: number;
  sensitive: boolean;
  firstSeenAt: string | null;
  lastSeenAt: string | null;
  firstDiscoveredAt: string;
  lastChangedAt: string | null;
  sources: ApiEndpointSourceView[];
  riskIndicators: ApiRiskIndicator[];
  evidenceState: ApiEvidenceState;
}

export interface AttackSurfaceOverview {
  generatedAt: string;
  windowDays: number;
  endpoints: {
    total: number;
    uniquePaths: number;
    active: number;
    inactive: number;
    deprecated: number;
    unverified: number;
    newlyDiscovered: number;
    changed: number;
    documented: number;
    observed: number;
    missingTelemetry: number;
  };
  methods: Array<{ method: string; count: number }>;
  websites: Array<{
    websiteId: string | null;
    name: string;
    domain: string | null;
    count: number;
  }>;
  sources: Array<{ source: ApiDiscoverySource; count: number }>;
  changes: { total: number; lastDetectedAt: string | null };
  telemetry: {
    lastActivityAt: string | null;
    lastSecurityEventAt: string | null;
    lastTelemetryAt: string | null;
    available: boolean;
    note: string;
  };
  simulated: boolean;
  dataFidelity: string;
}

export interface AttackSurfaceEndpointPage {
  items: AttackSurfaceEndpoint[];
  total: number;
  limit: number;
  offset: number;
  riskDisclaimer: string;
  windowDays: number;
}

export interface ApiEndpointSnapshot {
  id: string;
  organizationId: string;
  endpointId: string | null;
  websiteId: string | null;
  specificationId: string | null;
  source: ApiDiscoverySource;
  method: string;
  path: string;
  version: string;
  definition: Record<string, unknown>;
  contentHash: string;
  capturedAt: string;
}

export interface ApiEndpointChange {
  id: string;
  organizationId: string;
  endpointId: string | null;
  websiteId: string | null;
  specificationId: string | null;
  changeType: ApiChangeType;
  confidence: ApiChangeConfidence;
  message: string;
  previous: Record<string, unknown>;
  current: Record<string, unknown>;
  detectedAt: string;
}

export interface AttackSurfaceEndpointDetail {
  endpoint: AttackSurfaceEndpoint;
  changes: ApiEndpointChange[];
  snapshots: ApiEndpointSnapshot[];
  riskDisclaimer: string;
  telemetry: {
    lastOrgTelemetryAt: string | null;
    lastObservedAt: string | null;
    sourceEvidence: Record<string, unknown>;
    hasTelemetrySource: boolean;
    fresh: boolean;
    note: string;
  };
}

export interface AttackSurfaceEndpointQuery {
  websiteId?: string;
  method?: string;
  version?: string;
  source?: ApiDiscoverySource;
  status?: ApiEndpointStatus;
  documented?: boolean;
  observed?: boolean;
  newlyDiscovered?: boolean;
  changed?: boolean;
  authRequired?: boolean;
  minConfidence?: number;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface CreateManualEndpointInput {
  websiteId?: string | null;
  method: string;
  path: string;
  version?: string;
  name?: string;
  description?: string;
  authRequired?: boolean;
  authScheme?: string | null;
  deprecated?: boolean;
  queryParameters?: string[];
  pathParameters?: string[];
  requestContentTypes?: string[];
  responseContentTypes?: string[];
}

export interface CreateManualEndpointResult {
  created: boolean;
  endpoint: AttackSurfaceEndpoint;
  message: string;
}

export interface UpdateAttackSurfaceEndpointInput {
  status?: ApiEndpointStatus;
  deprecated?: boolean;
}

export interface TelemetrySyncResult {
  windowDays: number;
  scannedRequests: number;
  distinctEndpoints: number;
  discovered: number;
  updated: number;
  telemetrySource: string;
  notice: string;
}

function base(organizationId: string): string {
  return `/organizations/${organizationId}/api-security/attack-surface`;
}

function toQueryString(query: AttackSurfaceEndpointQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

export function fetchAttackSurfaceOverview(organizationId: string, signal?: AbortSignal) {
  return apiRequest<AttackSurfaceOverview>(`${base(organizationId)}/overview`, { signal });
}

export function fetchAttackSurfaceEndpoints(
  organizationId: string,
  query: AttackSurfaceEndpointQuery,
  signal?: AbortSignal,
) {
  return apiRequest<AttackSurfaceEndpointPage>(
    `${base(organizationId)}/endpoints${toQueryString(query)}`,
    { signal },
  );
}

export function fetchAttackSurfaceEndpoint(
  organizationId: string,
  endpointId: string,
  signal?: AbortSignal,
) {
  return apiRequest<AttackSurfaceEndpointDetail>(
    `${base(organizationId)}/endpoints/${endpointId}`,
    { signal },
  );
}

export function createManualApiEndpoint(
  organizationId: string,
  input: CreateManualEndpointInput,
) {
  return apiRequest<CreateManualEndpointResult>(`${base(organizationId)}/endpoints`, {
    method: 'POST',
    body: input,
  });
}

export function updateAttackSurfaceEndpoint(
  organizationId: string,
  endpointId: string,
  input: UpdateAttackSurfaceEndpointInput,
) {
  return apiRequest<AttackSurfaceEndpoint>(`${base(organizationId)}/endpoints/${endpointId}`, {
    method: 'PATCH',
    body: input,
  });
}

export function syncAttackSurfaceTelemetry(
  organizationId: string,
  input: { websiteId?: string; days?: number },
) {
  return apiRequest<TelemetrySyncResult>(`${base(organizationId)}/sync-telemetry`, {
    method: 'POST',
    body: input,
  });
}
