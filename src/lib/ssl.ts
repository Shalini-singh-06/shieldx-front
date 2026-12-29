import type { BadgeProps } from '@/components/ui/badge';
import type {
  SslCertificateChange,
  SslMonitorStatus,
  SslTargetSource,
} from '@/services/api/sslIntelligence';

type BadgeVariant = NonNullable<BadgeProps['variant']>;

export const SSL_STATUS_ORDER: SslMonitorStatus[] = [
  'VALID',
  'EXPIRING_SOON',
  'EXPIRED',
  'INVALID',
  'CHAIN_INVALID',
  'MONITORING_ERROR',
  'UNKNOWN',
];

export const SSL_STATUS_LABELS: Record<SslMonitorStatus, string> = {
  VALID: 'Valid',
  EXPIRING_SOON: 'Expiring soon',
  EXPIRED: 'Expired',
  INVALID: 'Invalid certificate',
  CHAIN_INVALID: 'Chain validation failed',
  MONITORING_ERROR: 'Monitoring error',
  UNKNOWN: 'Unknown',
};

export const SSL_STATUS_VARIANTS: Record<SslMonitorStatus, BadgeVariant> = {
  VALID: 'default',
  EXPIRING_SOON: 'warning',
  EXPIRED: 'destructive',
  INVALID: 'destructive',
  CHAIN_INVALID: 'destructive',
  MONITORING_ERROR: 'info',
  UNKNOWN: 'muted',
};

/** Certificate problems, as opposed to an inability to complete the check. */
export function isCertificateFailure(status: SslMonitorStatus): boolean {
  return status === 'EXPIRED' || status === 'INVALID' || status === 'CHAIN_INVALID';
}

export function statusLabel(status: SslMonitorStatus): string {
  return SSL_STATUS_LABELS[status] ?? 'Unknown';
}

export function statusVariant(status: SslMonitorStatus): BadgeVariant {
  return SSL_STATUS_VARIANTS[status] ?? 'muted';
}

export function statusExplanation(status: SslMonitorStatus): string {
  switch (status) {
    case 'VALID':
      return 'Hostname matches, the chain validates against trusted roots, and the certificate is not near expiry.';
    case 'EXPIRING_SOON':
      return 'The certificate is trusted but will expire inside a configured warning threshold.';
    case 'EXPIRED':
      return 'The certificate validity window has ended. Browsers reject it regardless of chain or hostname.';
    case 'INVALID':
      return 'The certificate was served but does not match the hostname or failed validation.';
    case 'CHAIN_INVALID':
      return 'The certificate is within its validity window but the chain is not trusted by a known root.';
    case 'MONITORING_ERROR':
      return 'ShieldX could not complete the TLS check (DNS, timeout or handshake). This is not a certificate verdict.';
    default:
      return 'No successful check has been recorded yet. Monitoring is not considered active until a check succeeds.';
  }
}

export const CHANGE_LABELS: Record<SslCertificateChange, string> = {
  NONE: 'No change',
  FIRST_SEEN: 'First observed',
  RENEWAL: 'Renewed',
  REPLACEMENT: 'Unexpected replacement',
};

export const CHANGE_VARIANTS: Record<SslCertificateChange, BadgeVariant> = {
  NONE: 'outline',
  FIRST_SEEN: 'info',
  RENEWAL: 'default',
  REPLACEMENT: 'warning',
};

export const SOURCE_LABELS: Record<SslTargetSource, string> = {
  WEBSITE: 'Website domain',
  DOMAIN_VERIFICATION: 'Verified custom domain',
};

/** Turns remaining days into a compact, human-readable hint. */
export function remainingDaysLabel(days: number | null | undefined): string {
  if (days === null || days === undefined) return '—';
  if (days < 0) return `Expired ${Math.abs(days)}d ago`;
  if (days === 0) return 'Expires today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

export function thresholdLabel(days: number): string {
  return days === 1 ? '1 day' : `${days} days`;
}

/** Days until the largest configured warning threshold. */
export function largestThreshold(thresholds: number[]): number {
  return thresholds.length > 0 ? Math.max(...thresholds) : 30;
}
