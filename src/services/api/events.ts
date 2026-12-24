import type { SecurityEvent, Severity } from '@/services/domain-types';
import { apiRequest } from './client';

export interface LiveEventRow {
  id: string;
  eventId: string;
  organizationId: string;
  websiteId: string | null;
  occurredAt: string;
  receivedAt: string;
  requestId: string;
  gatewayId: string;
  schemaVersion: number;
  sourceIp: string;
  country: string;
  method: string;
  path: string;
  statusCode: number;
  ruleId: string;
  category: string;
  userAgent: string;
  action: 'ALLOW' | 'BLOCK' | 'CHALLENGE' | 'LOG';
  severity: 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  simulated: boolean;
  metadata: Record<string, unknown>;
  website?: { id: string; name: string; domain: string } | null;
}

export interface LiveEventPage {
  total: number;
  limit: number;
  offset: number;
  items: LiveEventRow[];
}

export interface LiveEventFilters {
  limit?: number;
  offset?: number;
  search?: string;
  websiteId?: string;
  severity?: string;
  action?: string;
  category?: string;
  requestId?: string;
  gatewayId?: string;
  from?: Date;
  to?: Date;
}

const actionMap: Record<LiveEventRow['action'], SecurityEvent['action']> = {
  ALLOW: 'allowed',
  BLOCK: 'blocked',
  CHALLENGE: 'challenged',
  LOG: 'logged',
};

const severityOrder: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

export function severityRank(severity: Severity): number {
  return severityOrder[severity] ?? 5;
}

export function toDashboardEvent(row: LiveEventRow): SecurityEvent {
  return {
    id: row.id,
    eventId: row.eventId,
    requestId: row.requestId || undefined,
    gatewayId: row.gatewayId || undefined,
    simulated: row.simulated,
    timestamp: row.occurredAt,
    websiteId: row.websiteId ?? '',
    website: row.website?.name || row.website?.domain || 'Unassigned website',
    sourceIp: row.sourceIp,
    country: row.country,
    method: row.method,
    path: row.path,
    statusCode: row.statusCode,
    action: actionMap[row.action] ?? 'logged',
    severity: row.severity.toLowerCase() as Severity,
    category: row.category,
    ruleId: row.ruleId,
    userAgent: row.userAgent,
  };
}

export function fetchLiveEvents(
  organizationId: string,
  filters: LiveEventFilters = {},
  signal?: AbortSignal,
): Promise<LiveEventPage> {
  const params = new URLSearchParams();
  params.set('limit', String(filters.limit ?? 200));
  params.set('offset', String(filters.offset ?? 0));
  if (filters.search) params.set('search', filters.search);
  if (filters.websiteId) params.set('websiteId', filters.websiteId);
  if (filters.severity) params.set('severity', filters.severity.toUpperCase());
  if (filters.action) params.set('action', filters.action.toUpperCase());
  if (filters.category) params.set('category', filters.category);
  if (filters.requestId) params.set('requestId', filters.requestId);
  if (filters.gatewayId) params.set('gatewayId', filters.gatewayId);
  if (filters.from) params.set('from', filters.from.toISOString());
  if (filters.to) params.set('to', filters.to.toISOString());
  return apiRequest<LiveEventPage>(
    `/organizations/${organizationId}/events?${params.toString()}`,
    { signal },
  );
}
