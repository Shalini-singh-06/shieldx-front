import type { GatewayHealthStatus, GatewayHealthSummary } from '@/services/api/gateways';

// Presentation helpers for gateway telemetry. Kept free of React so the rules
// can be unit tested: Unknown must never be rendered as healthy, and ages are
// always described as elapsed time, never as a fabricated timestamp.

export type StatusVariant = 'default' | 'warning' | 'destructive' | 'muted';

export function gatewayStatusVariant(status: GatewayHealthStatus): StatusVariant {
  switch (status) {
    case 'HEALTHY':
      return 'default';
    case 'DELAYED':
      return 'warning';
    case 'OFFLINE':
      return 'destructive';
    default:
      return 'muted';
  }
}

export function gatewayStatusLabel(status: GatewayHealthStatus): string {
  switch (status) {
    case 'HEALTHY':
      return 'Healthy';
    case 'DELAYED':
      return 'Delayed';
    case 'OFFLINE':
      return 'Offline';
    default:
      return 'Unknown';
  }
}

/** Elapsed time since the last verified signal, or an explicit no-signal note. */
export function formatSignalAge(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return 'No verified signal yet';
  }
  const value = Math.max(0, Math.floor(seconds));
  if (value < 60) return `${value}s ago`;
  const minutes = Math.floor(value / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function totalGateways(summary: GatewayHealthSummary): number {
  return summary.HEALTHY + summary.DELAYED + summary.OFFLINE + summary.UNKNOWN;
}

/** Gateways that need operator attention. Unknown is excluded on purpose. */
export function gatewaysNeedingAttention(summary: GatewayHealthSummary): number {
  return summary.DELAYED + summary.OFFLINE;
}

export function telemetryStatusMessage(status: GatewayHealthStatus): string {
  switch (status) {
    case 'HEALTHY':
      return 'Telemetry is arriving within the healthy window.';
    case 'DELAYED':
      return 'Telemetry is arriving later than expected.';
    case 'OFFLINE':
      return 'The gateway is offline, so new activity is not reaching ShieldX.';
    default:
      return 'No verified gateway telemetry has been received yet.';
  }
}
