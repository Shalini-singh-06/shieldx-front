import { Badge } from '@/components/ui/badge';
import type {
  ComplianceControlStatus,
  ExecutiveIncidentStatus,
  ExecutiveSeverity,
} from '@/services/api/executive';
import { CONTROL_STATUS_LABELS } from '@/services/api/executive';

const severityVariant: Record<ExecutiveSeverity, 'destructive' | 'warning' | 'info' | 'muted'> = {
  CRITICAL: 'destructive',
  HIGH: 'warning',
  MEDIUM: 'warning',
  LOW: 'info',
  INFO: 'muted',
};

const statusVariant: Record<ExecutiveIncidentStatus, 'destructive' | 'warning' | 'info' | 'default'> = {
  OPEN: 'destructive',
  INVESTIGATING: 'warning',
  CONTAINED: 'info',
  RESOLVED: 'default',
};

const controlVariant: Record<ComplianceControlStatus, 'default' | 'warning' | 'destructive' | 'info' | 'muted'> = {
  COMPLIANT: 'default',
  PARTIALLY_COMPLIANT: 'warning',
  NON_COMPLIANT: 'destructive',
  NEEDS_REVIEW: 'info',
  NOT_ASSESSED: 'muted',
};

export function ExecutiveSeverityBadge({ severity }: { severity: ExecutiveSeverity }) {
  return <Badge variant={severityVariant[severity]}>{severity.charAt(0) + severity.slice(1).toLowerCase()}</Badge>;
}

export function ExecutiveStatusBadge({ status }: { status: ExecutiveIncidentStatus }) {
  return (
    <Badge variant={statusVariant[status]}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </Badge>
  );
}

export function ControlStatusBadge({ status }: { status: ComplianceControlStatus }) {
  return <Badge variant={controlVariant[status]}>{CONTROL_STATUS_LABELS[status]}</Badge>;
}
