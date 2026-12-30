import { apiRequest } from './client';

// ---------------------------------------------------------------------------
// Security performance client.
//
// Every figure is aggregated by the control API from stored activity logs.
// Gateway processing and upstream durations are not measured and are returned
// as `available: false`; the UI must render "Not measured" rather than infer
// them from total request duration.
// ---------------------------------------------------------------------------

export type PerformanceRangeKey = '1h' | '24h' | '7d' | '30d' | 'custom';

export interface PerformanceFilters {
  range: PerformanceRangeKey;
  from?: string;
  to?: string;
  websiteId?: string;
  gatewayId?: string;
}

export interface PerformanceChange {
  available: boolean;
  percent: number | null;
  reason: string | null;
}

export interface PerformanceMetricSummary {
  requests: number;
  measuredDuration: number;
  unmeasuredDuration: number;
  coverage: number | null;
  avgMs: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  gatewayErrors: number;
  clientErrors: number;
  successResponses: number;
  gatewayErrorRate: number | null;
  firstSeenAt: string | null;
  lastSeenAt: string | null;
}

export interface PerformanceRange {
  from: string;
  to: string;
  preset: PerformanceRangeKey;
  websiteId: string | null;
  gatewayId: string | null;
}

export interface PerformanceAvailabilityStage {
  available: boolean;
  source: string | null;
  note: string;
}

export interface PerformanceOverview {
  range: PerformanceRange;
  generatedAt: string;
  source: string;
  totals: {
    requests: number;
    measuredDuration: number;
    unmeasuredDuration: number;
    coverage: number | null;
    firstSeenAt: string | null;
    lastSeenAt: string | null;
  };
  latency: {
    totalRequest: {
      avgMs: number | null;
      p50Ms: number | null;
      p95Ms: number | null;
      p99Ms: number | null;
    };
    gatewayProcessing: { available: false; avgMs: null; reason: string };
    upstreamResponse: { available: false; avgMs: null; reason: string };
  };
  errors: {
    gatewayErrors: number;
    clientErrors: number;
    successResponses: number;
    gatewayErrorRate: number | null;
    definition: string;
  };
  availability: {
    totalRequestDuration: PerformanceAvailabilityStage;
    gatewayProcessingDuration: PerformanceAvailabilityStage;
    upstreamResponseDuration: PerformanceAvailabilityStage;
  };
  note: string;
}

export interface PerformanceTimelinePoint {
  bucket: string;
  requests: number;
  measuredDuration: number;
  avgMs: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  gatewayErrors: number;
  gatewayErrorRate: number | null;
}

export interface PerformanceTimeline {
  range: PerformanceRange;
  bucket: 'minute' | 'hour' | 'day' | 'week';
  generatedAt: string;
  points: PerformanceTimelinePoint[];
  note: string;
}

export interface PerformanceGatewayItem {
  gatewayId: string;
  websites: Array<{ id: string; name: string; domain: string }>;
  metrics: PerformanceMetricSummary;
  previous: PerformanceMetricSummary;
  changes: {
    volume: PerformanceChange;
    avgMs: PerformanceChange;
    p95Ms: PerformanceChange;
    gatewayErrorRate: PerformanceChange;
  };
  telemetry: {
    available: boolean;
    lastIngestAt: string | null;
    lastEventAt: string | null;
    lastEventOccurredAt: string | null;
    totalEventsReceived: number;
    failedIngestAttempts: number;
    lastFailureAt: string | null;
    lastFailureReason: string | null;
    firstSeenAt: string | null;
    note: string;
  };
  gatewayProcessing: {
    available: false;
    avgMs: null;
    p50Ms: null;
    p95Ms: null;
    p99Ms: null;
    reason: string;
  };
}

export interface PerformanceGateways {
  range: PerformanceRange;
  generatedAt: string;
  items: PerformanceGatewayItem[];
  totals: { gateways: number; requests: number };
  comparisonWindow: { from: string; to: string };
  note: string;
}

export interface PerformanceWebsiteItem {
  websiteId: string;
  name: string;
  domain: string;
  status: string;
  metrics: PerformanceMetricSummary;
  statusDistribution: {
    success: number;
    clientErrors: number;
    serverErrors: number;
    unknown: number;
  };
  previous: PerformanceMetricSummary;
  changes: {
    volume: PerformanceChange;
    avgMs: PerformanceChange;
    p95Ms: PerformanceChange;
    gatewayErrorRate: PerformanceChange;
  };
  gatewayProcessing: {
    available: false;
    avgMs: null;
    p50Ms: null;
    p95Ms: null;
    p99Ms: null;
    reason: string;
  };
  upstreamResponse: { available: false; avgMs: null; reason: string };
}

export interface PerformanceWebsites {
  range: PerformanceRange;
  generatedAt: string;
  items: PerformanceWebsiteItem[];
  totals: { websites: number; requests: number };
  comparisonWindow: { from: string; to: string };
  note: string;
}

export interface PerformanceBreakdown {
  range: PerformanceRange;
  generatedAt: string;
  totalRequestDuration: {
    available: true;
    avgMs: number | null;
    p50Ms: number | null;
    p95Ms: number | null;
    p99Ms: number | null;
    measuredRequests: number;
  };
  stages: Array<{
    key: string;
    label: string;
    available: boolean;
    avgMs: number | null;
    p50Ms: number | null;
    p95Ms: number | null;
    p99Ms: number | null;
    note: string;
  }>;
  additive: false;
  durationBuckets: Array<{ label: string; count: number }>;
  note: string;
}

export interface SlowRequestItem {
  id: string;
  requestId: string;
  website: { id: string; name: string; domain: string } | null;
  websiteId: string | null;
  method: string;
  path: string;
  statusCode: number | null;
  durationMs: number | null;
  requestAt: string;
  occurredAt: string | null;
  responseAt: string | null;
  respondingService: string | null;
  action: string;
  dataSource: string;
  gatewayId: string | null;
  gatewayProcessingMs: null;
}

export interface SlowRequests {
  range: PerformanceRange;
  generatedAt: string;
  total: number;
  limit: number;
  offset: number;
  thresholdMs: number | null;
  items: SlowRequestItem[];
  note: string;
}

export interface PerformanceComparison {
  currentWindow: PerformanceRange;
  comparisonWindow: PerformanceRange;
  current: PerformanceMetricSummary;
  comparison: PerformanceMetricSummary;
  changes: {
    volume: PerformanceChange;
    avgMs: PerformanceChange;
    p50Ms: PerformanceChange;
    p95Ms: PerformanceChange;
    p99Ms: PerformanceChange;
    gatewayErrorRate: PerformanceChange;
  };
  methodology: string;
  generatedAt: string;
}

export type PerformanceInsightSeverity = 'info' | 'warning' | 'positive';

export interface PerformanceInsights {
  currentWindow: PerformanceRange;
  comparisonWindow: { from: string; to: string };
  generatedAt: string;
  insights: Array<{
    severity: PerformanceInsightSeverity;
    title: string;
    detail: string;
  }>;
  note: string;
}

export interface SlowRequestFilters extends PerformanceFilters {
  limit?: number;
  offset?: number;
  minDurationMs?: number;
}

export interface ComparisonFilters extends PerformanceFilters {
  compareFrom?: string;
  compareTo?: string;
  compareWebsiteId?: string;
  compareGatewayId?: string;
}

function rangeParams(filters: PerformanceFilters): URLSearchParams {
  const params = new URLSearchParams({ range: filters.range });
  if (filters.range === 'custom') {
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
  }
  if (filters.websiteId) params.set('websiteId', filters.websiteId);
  if (filters.gatewayId) params.set('gatewayId', filters.gatewayId);
  return params;
}

export function fetchPerformanceOverview(
  organizationId: string,
  filters: PerformanceFilters,
  signal?: AbortSignal,
): Promise<PerformanceOverview> {
  return apiRequest<PerformanceOverview>(
    `/organizations/${organizationId}/performance/overview?${rangeParams(filters).toString()}`,
    { signal },
  );
}

export function fetchPerformanceTimeline(
  organizationId: string,
  filters: PerformanceFilters,
  signal?: AbortSignal,
): Promise<PerformanceTimeline> {
  return apiRequest<PerformanceTimeline>(
    `/organizations/${organizationId}/performance/timeline?${rangeParams(filters).toString()}`,
    { signal },
  );
}

export function fetchPerformanceGateways(
  organizationId: string,
  filters: PerformanceFilters,
  signal?: AbortSignal,
): Promise<PerformanceGateways> {
  return apiRequest<PerformanceGateways>(
    `/organizations/${organizationId}/performance/gateways?${rangeParams(filters).toString()}`,
    { signal },
  );
}

export function fetchPerformanceWebsites(
  organizationId: string,
  filters: PerformanceFilters,
  signal?: AbortSignal,
): Promise<PerformanceWebsites> {
  return apiRequest<PerformanceWebsites>(
    `/organizations/${organizationId}/performance/websites?${rangeParams(filters).toString()}`,
    { signal },
  );
}

export function fetchPerformanceBreakdown(
  organizationId: string,
  filters: PerformanceFilters,
  signal?: AbortSignal,
): Promise<PerformanceBreakdown> {
  return apiRequest<PerformanceBreakdown>(
    `/organizations/${organizationId}/performance/breakdown?${rangeParams(filters).toString()}`,
    { signal },
  );
}

export function fetchSlowRequests(
  organizationId: string,
  filters: SlowRequestFilters,
  signal?: AbortSignal,
): Promise<SlowRequests> {
  const params = rangeParams(filters);
  if (filters.limit !== undefined) params.set('limit', String(filters.limit));
  if (filters.offset !== undefined) params.set('offset', String(filters.offset));
  if (filters.minDurationMs !== undefined) {
    params.set('minDurationMs', String(filters.minDurationMs));
  }
  return apiRequest<SlowRequests>(
    `/organizations/${organizationId}/performance/slow-requests?${params.toString()}`,
    { signal },
  );
}

export function fetchPerformanceComparison(
  organizationId: string,
  filters: ComparisonFilters,
  signal?: AbortSignal,
): Promise<PerformanceComparison> {
  const params = rangeParams(filters);
  if (filters.compareFrom) params.set('compareFrom', filters.compareFrom);
  if (filters.compareTo) params.set('compareTo', filters.compareTo);
  if (filters.compareWebsiteId) params.set('compareWebsiteId', filters.compareWebsiteId);
  if (filters.compareGatewayId) params.set('compareGatewayId', filters.compareGatewayId);
  return apiRequest<PerformanceComparison>(
    `/organizations/${organizationId}/performance/comparison?${params.toString()}`,
    { signal },
  );
}

export function fetchPerformanceInsights(
  organizationId: string,
  filters: ComparisonFilters,
  signal?: AbortSignal,
): Promise<PerformanceInsights> {
  const params = rangeParams(filters);
  if (filters.compareFrom) params.set('compareFrom', filters.compareFrom);
  if (filters.compareTo) params.set('compareTo', filters.compareTo);
  if (filters.compareWebsiteId) params.set('compareWebsiteId', filters.compareWebsiteId);
  if (filters.compareGatewayId) params.set('compareGatewayId', filters.compareGatewayId);
  return apiRequest<PerformanceInsights>(
    `/organizations/${organizationId}/performance/insights?${params.toString()}`,
    { signal },
  );
}
