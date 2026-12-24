import type { ApiIncidentPriority, ApiIncidentStatus, ApiSeverity } from '@/services/api/incidents';
import type { ApiMember } from '@/services/api/members';
import type { IncidentStatus, Severity } from '@/services/domain-types';

export interface MemberOption {
  id: string;
  label: string;
}

export function memberOptions(members: ApiMember[]): MemberOption[] {
  return members.map((member) => ({
    id: member.userId,
    label: member.displayName ? `${member.displayName} (${member.email})` : member.email,
  }));
}

export const INCIDENT_STATUS_OPTIONS: Array<{ value: ApiIncidentStatus; label: string }> = [
  { value: 'OPEN', label: 'New' },
  { value: 'ACKNOWLEDGED', label: 'Acknowledged' },
  { value: 'INVESTIGATING', label: 'Investigating' },
  { value: 'CONTAINED', label: 'Contained' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'REOPENED', label: 'Reopened' },
  { value: 'FALSE_POSITIVE', label: 'False positive' },
];

export const INCIDENT_PRIORITY_OPTIONS: Array<{ value: ApiIncidentPriority; label: string }> = [
  { value: 'P1', label: 'P1 — Critical response' },
  { value: 'P2', label: 'P2 — High response' },
  { value: 'P3', label: 'P3 — Standard response' },
  { value: 'P4', label: 'P4 — Low response' },
];

export const SEVERITY_OPTIONS: Array<{ value: ApiSeverity; label: string }> = [
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
  { value: 'INFO', label: 'Informational' },
];

/**
 * Mirrors the backend transition map so the UI only offers valid moves. The
 * control API still validates every transition; this is presentation only.
 */
export const STATUS_TRANSITIONS: Record<ApiIncidentStatus, ApiIncidentStatus[]> = {
  OPEN: ['ACKNOWLEDGED', 'INVESTIGATING', 'CONTAINED', 'FALSE_POSITIVE', 'RESOLVED'],
  ACKNOWLEDGED: ['INVESTIGATING', 'CONTAINED', 'FALSE_POSITIVE', 'RESOLVED'],
  INVESTIGATING: ['CONTAINED', 'FALSE_POSITIVE', 'RESOLVED'],
  CONTAINED: ['INVESTIGATING', 'FALSE_POSITIVE', 'RESOLVED'],
  RESOLVED: ['CLOSED', 'REOPENED'],
  CLOSED: ['REOPENED'],
  REOPENED: ['ACKNOWLEDGED', 'INVESTIGATING', 'CONTAINED', 'RESOLVED'],
  FALSE_POSITIVE: ['CLOSED', 'REOPENED'],
};

export function nextStatuses(status: ApiIncidentStatus): ApiIncidentStatus[] {
  return STATUS_TRANSITIONS[status] ?? [];
}

export function statusLabel(status: ApiIncidentStatus): string {
  return INCIDENT_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

export function toDomainStatus(value: string): IncidentStatus {
  return value.toLowerCase() as IncidentStatus;
}

export function toDomainSeverity(value: string): Severity {
  return value.toLowerCase() as Severity;
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—';
  if (ms < 0) return '0m';
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours < 24) return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours ? `${days}d ${remainingHours}h` : `${days}d`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
