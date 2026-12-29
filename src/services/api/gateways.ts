import { apiRequest } from './client';

// ---------------------------------------------------------------------------
// Gateway health client.
//
// Every value comes from verified gateway signals recorded by the control API
// (a heartbeat or an accepted ingest batch). A gateway that has never reported
// is "Unknown"; the UI must never promote it to healthy from old event rows.
// ---------------------------------------------------------------------------

export type GatewayHealthStatus = 'HEALTHY' | 'DELAYED' | 'OFFLINE' | 'UNKNOWN';

export type GatewayAlertKind =
  | 'GATEWAY_OFFLINE'
  | 'TELEMETRY_STOPPED'
  | 'INGESTION_FAILURES'
  | 'DELAYED_PROCESSING';

export interface GatewayAlert {
  kind: GatewayAlertKind;
  severity: 'warning' | 'critical';
  title: string;
  message: string;
  since: string | null;
}

export interface GatewayThresholds {
  healthyWithinSeconds: number;
  delayedWithinSeconds: number;
  telemetryStopWithinSeconds: number;
  failureWindowSeconds: number;
}

export interface GatewayFreshness {
  lastEventAt: string | null;
  secondsSinceLastEvent: number | null;
  lastSuccessfulBatchAt: string | null;
  lastBatchId: string | null;
  lastBatchAccepted: number;
  telemetryAvailable: boolean;
  delayed: boolean;
  warning: string | null;
}

export interface AssociatedWebsite {
  id: string;
  name: string;
  domain: string;
  lastEventAt: string | null;
}

export interface GatewayHealthRow {
  id: string;
  gatewayId: string;
  organizationId: string;
  status: GatewayHealthStatus;
  statusReason: string;
  heartbeatSupported: boolean;
  lastHeartbeatAt: string | null;
  lastIngestAt: string | null;
  lastSignalAt: string | null;
  lastSignalAgeSeconds: number | null;
  lastEventAt: string | null;
  lastEventOccurredAt: string | null;
  totalEventsReceived: number;
  lastBatchId: string | null;
  lastBatchAccepted: number;
  failedIngestAttempts: number;
  lastFailureAt: string | null;
  lastFailureReason: string | null;
  firstSeenAt: string;
  websites: AssociatedWebsite[];
  freshness: GatewayFreshness;
  alerts: GatewayAlert[];
}

export interface GatewayHealthSummary {
  HEALTHY: number;
  DELAYED: number;
  OFFLINE: number;
  UNKNOWN: number;
}

export interface GatewayHealthListResponse {
  total: number;
  limit: number;
  offset: number;
  items: GatewayHealthRow[];
  summary: GatewayHealthSummary;
  thresholds: GatewayThresholds;
  generatedAt: string;
}

export interface GatewayHealthDetailResponse {
  gateway: GatewayHealthRow;
  thresholds: GatewayThresholds;
  generatedAt: string;
}

export interface WebsiteTelemetryGateway {
  gatewayId: string;
  status: GatewayHealthStatus;
  statusReason: string;
  lastSignalAt: string | null;
  lastEventAt: string | null;
  totalEventsReceived: number;
}

export interface WebsiteTelemetry {
  status: GatewayHealthStatus;
  verified: boolean;
  message: string;
  gatewayId: string | null;
  lastHeartbeatAt: string | null;
  lastIngestAt: string | null;
  lastSignalAt: string | null;
  lastEventAt: string | null;
  secondsSinceLastEvent: number | null;
  lastSuccessfulBatchAt: string | null;
  lastBatchId: string | null;
  lastBatchAccepted: number;
  totalEventsReceived: number;
  failedIngestAttempts: number;
  lastFailureAt: string | null;
  lastFailureReason: string | null;
  alerts: GatewayAlert[];
  gateways: WebsiteTelemetryGateway[];
  thresholds: GatewayThresholds;
  generatedAt: string;
}

export interface GatewayHealthQuery {
  status?: GatewayHealthStatus;
  search?: string;
  limit?: number;
  offset?: number;
}

export function fetchGatewayHealth(
  organizationId: string,
  query: GatewayHealthQuery = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    limit: String(query.limit ?? 50),
    offset: String(query.offset ?? 0),
  });
  if (query.status) params.set('status', query.status);
  if (query.search) params.set('search', query.search);
  return apiRequest<GatewayHealthListResponse>(
    `/organizations/${organizationId}/gateways?${params.toString()}`,
    { signal },
  );
}

export function fetchGatewayDetail(
  organizationId: string,
  gatewayId: string,
  signal?: AbortSignal,
) {
  return apiRequest<GatewayHealthDetailResponse>(
    `/organizations/${organizationId}/gateways/${encodeURIComponent(gatewayId)}`,
    { signal },
  );
}

export function fetchWebsiteTelemetry(
  organizationId: string,
  websiteId: string,
  signal?: AbortSignal,
) {
  return apiRequest<WebsiteTelemetry>(
    `/organizations/${organizationId}/websites/${websiteId}/telemetry`,
    { signal },
  );
}
