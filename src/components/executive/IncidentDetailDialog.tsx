import { Clock3, ShieldAlert } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { DataState } from '@/components/common/DataState';
import { ExecutiveSeverityBadge } from '@/components/executive/ExecutiveBadges';
import { useApiResource } from '@/hooks/useApiResource';
import { fetchExecutiveIncident } from '@/services/api/executive';
import { formatDateTime } from '@/lib/utils';

export function IncidentDetailDialog({
  organizationId,
  incidentId,
  open,
  onOpenChange,
}: {
  organizationId: string;
  incidentId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const detail = useApiResource(
    open && incidentId ? `${organizationId}:executive-incident:${incidentId}` : null,
    (signal) => fetchExecutiveIncident(organizationId, incidentId as string, signal),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-300" />
            Executive incident view
          </DialogTitle>
          <DialogDescription>
            Business-facing summary derived from the recorded incident. Financial and data-exposure
            statements are not inferred without evidence.
          </DialogDescription>
        </DialogHeader>

        <DataState loading={detail.loading} error={detail.error} onRetry={detail.refresh}>
          {detail.data ? (
            <div className="space-y-5 text-sm">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <ExecutiveSeverityBadge severity={detail.data.severity} />
                  <Badge variant="muted">{detail.data.statusLabel}</Badge>
                  <Badge variant="muted">{detail.data.websiteName}</Badge>
                </div>
                <h3 className="mt-2 text-base font-semibold text-white">{detail.data.title}</h3>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {detail.data.executiveSummary}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <ImpactBlock title="Potential business impact" body={detail.data.potentialBusinessImpact} />
                <ImpactBlock title="Operational impact" body={detail.data.operationalImpact} />
                <ImpactBlock title="Customer / data impact" body={detail.data.customerImpact} />
                <ImpactBlock
                  title="Resolution"
                  body={`${detail.data.resolutionStatus}${
                    detail.data.durationHours !== null
                      ? ` · ${detail.data.durationHours} hours from detection`
                      : ''
                  }`}
                />
              </div>

              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Recommended actions
                </p>
                <ul className="space-y-1.5">
                  {detail.data.recommendedNextSteps.map((step) => (
                    <li key={step} className="flex gap-2 text-xs leading-5 text-slate-300">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      {step}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Recorded timeline
                </p>
                {detail.data.timeline.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No timeline entries have been recorded for this incident.
                  </p>
                ) : (
                  <ol className="space-y-2 border-l border-border/70 pl-4">
                    {detail.data.timeline.map((event) => (
                      <li key={event.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full border border-emerald-400/60 bg-emerald-400/30" />
                        <p className="text-xs font-medium text-slate-200">{event.message}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                          <Clock3 className="h-3 w-3" />
                          {formatDateTime(event.createdAt)} · {event.actor}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              <p className="text-[10px] text-muted-foreground">
                Evidence generated at {formatDateTime(detail.data.detectedAt)}
                {detail.data.dataFreshness
                  ? ` · latest stored data ${formatDateTime(detail.data.dataFreshness)}`
                  : ''}
              </p>
            </div>
          ) : null}
        </DataState>
      </DialogContent>
    </Dialog>
  );
}

function ImpactBlock({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{title}</p>
      <p className="mt-1 text-xs leading-5 text-slate-300">{body}</p>
    </div>
  );
}
