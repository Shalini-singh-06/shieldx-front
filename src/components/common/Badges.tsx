import { Badge } from '@/components/ui/badge';
import type { EventAction, IncidentStatus, Severity, WebsiteStatus } from '@/services/domain-types';

type BadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive' | 'warning' | 'info' | 'violet' | 'muted';

export function severityVariant(severity: Severity): BadgeVariant {
  switch (severity) {
    case 'critical':
      return 'destructive';
    case 'high':
      return 'warning';
    case 'medium':
      return 'warning';
    case 'low':
      return 'info';
    default:
      return 'muted';
  }
}

export const severityLabel: Record<Severity, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  info: 'Info',
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <Badge variant={severityVariant(severity)}>{severityLabel[severity]}</Badge>;
}

export function ActionBadge({ action }: { action: EventAction }) {
  const variant: BadgeVariant =
    action === 'blocked' ? 'destructive' : action === 'challenged' ? 'warning' : 'default';
  return (
    <Badge variant={variant} className="capitalize">
      {action}
    </Badge>
  );
}

export function WebsiteStatusBadge({ status }: { status: WebsiteStatus }) {
  if (status === 'protected') {
    return <Badge variant="default">Protected</Badge>;
  }
  if (status === 'monitoring') {
    return <Badge variant="info">Monitoring</Badge>;
  }
  return <Badge variant="muted">Paused</Badge>;
}

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  const variant: BadgeVariant =
    status === 'open'
      ? 'destructive'
      : status === 'acknowledged'
        ? 'warning'
        : status === 'reopened'
          ? 'warning'
          : status === 'investigating'
            ? 'warning'
            : status === 'contained'
              ? 'info'
              : status === 'false_positive'
                ? 'muted'
                : status === 'resolved'
                  ? 'default'
                  : 'secondary';
  const labels: Record<IncidentStatus, string> = {
    open: 'New',
    acknowledged: 'Acknowledged',
    investigating: 'Investigating',
    contained: 'Contained',
    resolved: 'Resolved',
    closed: 'Closed',
    reopened: 'Reopened',
    false_positive: 'False positive',
  };
  return <Badge variant={variant}>{labels[status]}</Badge>;
}

export function PriorityBadge({ priority }: { priority: string }) {
  const variant: BadgeVariant =
    priority === 'P1'
      ? 'destructive'
      : priority === 'P2'
        ? 'warning'
        : priority === 'P3'
          ? 'info'
          : 'muted';
  return <Badge variant={variant}>{priority}</Badge>;
}

export function SlaBadge({
  breached,
  state,
}: {
  breached: boolean;
  state?: 'ON_TRACK' | 'AT_RISK' | 'BREACHED' | 'MET' | 'CLOSED';
}) {
  const variant: BadgeVariant = breached
    ? 'destructive'
    : state === 'AT_RISK'
      ? 'warning'
      : state === 'MET' || state === 'CLOSED'
        ? 'default'
        : 'info';
  const label = breached
    ? 'SLA breached'
    : state === 'AT_RISK'
      ? 'SLA at risk'
      : state === 'MET' || state === 'CLOSED'
        ? 'SLA met'
        : 'SLA on track';
  return <Badge variant={variant}>{label}</Badge>;
}

export function BooleanBadge({ value, labels }: { value: boolean; labels: [string, string] }) {
  return <Badge variant={value ? 'default' : 'muted'}>{value ? labels[0] : labels[1]}</Badge>;
}

export function EnvironmentBadge({ environment }: { environment: string }) {
  const variant: BadgeVariant =
    environment === 'PRODUCTION' ? 'destructive' : environment === 'STAGING' ? 'warning' : 'info';
  const label =
    environment === 'PRODUCTION'
      ? 'Production'
      : environment === 'STAGING'
        ? 'Staging'
        : environment === 'DEVELOPMENT'
          ? 'Development'
          : environment;
  return <Badge variant={variant}>{label}</Badge>;
}

/**
 * Derived lifecycle badge. `gatewayVerified` is shown so an operator never
 * mistakes "Protected" for a claim that has not been confirmed by the gateway.
 */
export function ProtectionBadge({
  protection,
}: {
  protection: { label: string; tone: string; gatewayVerified: boolean };
}) {
  const variant: BadgeVariant =
    protection.tone === 'emerald'
      ? 'default'
      : protection.tone === 'sky'
        ? 'info'
        : protection.tone === 'amber'
          ? 'warning'
          : protection.tone === 'rose'
            ? 'destructive'
            : 'muted';
  return (
    <Badge
      variant={variant}
      title={
        protection.gatewayVerified
          ? 'Gateway has verified live traffic for this website'
          : 'Gateway traffic verification is not complete'
      }
    >
      {protection.label}
    </Badge>
  );
}
