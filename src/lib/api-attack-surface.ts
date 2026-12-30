import type { BadgeProps } from '@/components/ui/badge';
import type {
  ApiChangeConfidence,
  ApiChangeType,
  ApiDiscoverySource,
  ApiEndpointStatus,
  ApiEvidenceState,
} from '@/services/api/api-attack-surface';

type BadgeVariant = NonNullable<BadgeProps['variant']>;

export const STATUS_ORDER: ApiEndpointStatus[] = [
  'ACTIVE',
  'INACTIVE',
  'DEPRECATED',
  'UNVERIFIED',
];

export const STATUS_LABELS: Record<ApiEndpointStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  DEPRECATED: 'Deprecated',
  UNVERIFIED: 'Unverified',
};

export const STATUS_VARIANTS: Record<ApiEndpointStatus, BadgeVariant> = {
  ACTIVE: 'default',
  INACTIVE: 'warning',
  DEPRECATED: 'muted',
  UNVERIFIED: 'info',
};

export const SOURCE_ORDER: ApiDiscoverySource[] = [
  'OPENAPI_IMPORT',
  'GATEWAY_TELEMETRY',
  'MANUAL_ENTRY',
  'APPLICATION_INVENTORY',
];

export const SOURCE_LABELS: Record<ApiDiscoverySource, string> = {
  OPENAPI_IMPORT: 'OpenAPI import',
  GATEWAY_TELEMETRY: 'Gateway telemetry',
  MANUAL_ENTRY: 'Manual entry',
  APPLICATION_INVENTORY: 'Application inventory',
};

export const SOURCE_VARIANTS: Record<ApiDiscoverySource, BadgeVariant> = {
  OPENAPI_IMPORT: 'info',
  GATEWAY_TELEMETRY: 'violet',
  MANUAL_ENTRY: 'warning',
  APPLICATION_INVENTORY: 'muted',
};

export const EVIDENCE_LABELS: Record<ApiEvidenceState, string> = {
  DOCUMENTED_AND_OBSERVED: 'Documented and observed',
  DOCUMENTED_ONLY: 'Documented only',
  OBSERVED_ONLY: 'Observed only',
  UNVERIFIED: 'Unverified',
};

export const EVIDENCE_VARIANTS: Record<ApiEvidenceState, BadgeVariant> = {
  DOCUMENTED_AND_OBSERVED: 'default',
  DOCUMENTED_ONLY: 'info',
  OBSERVED_ONLY: 'violet',
  UNVERIFIED: 'muted',
};

export const CHANGE_TYPE_LABELS: Record<ApiChangeType, string> = {
  ENDPOINT_ADDED: 'Endpoint added',
  ENDPOINT_REMOVED: 'Endpoint removed',
  TRAFFIC_OBSERVED: 'Traffic observed',
  METHOD_CHANGED: 'Method changed',
  PARAMETER_ADDED: 'Parameter added',
  PARAMETER_REMOVED: 'Parameter removed',
  REQUEST_SCHEMA_CHANGED: 'Request schema changed',
  RESPONSE_SCHEMA_CHANGED: 'Response schema changed',
  AUTH_CHANGED: 'Authentication changed',
  STATUS_CHANGED: 'Status changed',
};

export const CHANGE_CONFIDENCE_LABELS: Record<ApiChangeConfidence, string> = {
  CONFIRMED_SCHEMA_CHANGE: 'Confirmed schema change',
  OBSERVED_TRAFFIC_CHANGE: 'Observed traffic change',
  MISSING_TELEMETRY: 'Missing telemetry',
  UNVERIFIED_REMOVAL: 'Unverified removal',
  MANUAL_OVERRIDE: 'Manual override',
};

export const CHANGE_CONFIDENCE_VARIANTS: Record<ApiChangeConfidence, BadgeVariant> = {
  CONFIRMED_SCHEMA_CHANGE: 'info',
  OBSERVED_TRAFFIC_CHANGE: 'violet',
  MISSING_TELEMETRY: 'warning',
  UNVERIFIED_REMOVAL: 'warning',
  MANUAL_OVERRIDE: 'muted',
};

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'] as const;

export function statusLabel(status: ApiEndpointStatus): string {
  return STATUS_LABELS[status] ?? status;
}

export function sourceLabel(source: ApiDiscoverySource): string {
  return SOURCE_LABELS[source] ?? source;
}

export function changeTypeLabel(change: ApiChangeType): string {
  return CHANGE_TYPE_LABELS[change] ?? change;
}

export function confidenceLabel(confidence: ApiChangeConfidence): string {
  return CHANGE_CONFIDENCE_LABELS[confidence] ?? confidence;
}

/** Formats a bounded JSON definition for old-vs-new comparison. */
export function formatDefinition(value: unknown): string {
  if (value === null || value === undefined) {
    return '—';
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
