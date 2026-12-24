import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { formatDateTime } from '@/lib/utils';
import type { ExecutiveKpi } from '@/services/api/executive';

const statusTone: Record<string, string> = {
  good: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  warning: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  critical: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
  unknown: 'border-border bg-muted/40 text-slate-300',
};

const statusLabel: Record<string, string> = {
  good: 'Healthy',
  warning: 'Needs attention',
  critical: 'Critical',
  unknown: 'Insufficient data',
};

export function KpiCard({
  kpi,
  drillDownHref,
}: {
  kpi: ExecutiveKpi;
  drillDownHref?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Card className="flex h-full flex-col">
        <CardHeader className="gap-2 pb-3">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{kpi.label}</CardTitle>
            <span
              className={cn(
                'rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide',
                statusTone[kpi.status] ?? statusTone.unknown,
              )}
            >
              {statusLabel[kpi.status] ?? kpi.status}
            </span>
          </div>
          <p className="text-2xl font-semibold tracking-tight text-white">{kpi.display}</p>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-between gap-3">
          <p className="text-xs leading-5 text-muted-foreground">{kpi.detail}</p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
              {kpi.lastUpdated ? `Updated ${formatDateTime(kpi.lastUpdated)}` : 'No stored data yet'}
            </span>
            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setOpen(true)}>
              <Info className="mr-1 h-3.5 w-3.5" />
              Evidence
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{kpi.label}</DialogTitle>
            <DialogDescription>{kpi.detail}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Value</p>
              <p className="mt-1 text-lg font-semibold text-white">{kpi.display}</p>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Evidence recorded for this period
              </p>
              <dl className="grid gap-2 sm:grid-cols-2">
                {kpi.evidence.map((item) => (
                  <div key={item.label} className="rounded-lg border border-border/60 p-2.5">
                    <dt className="text-[11px] text-muted-foreground">{item.label}</dt>
                    <dd className="mt-0.5 break-words text-xs font-medium text-white">
                      {item.href ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-300 underline-offset-2 hover:underline"
                        >
                          {item.value}
                          <ArrowUpRight className="h-3 w-3" />
                        </a>
                      ) : (
                        item.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
              <p>
                <span className="font-medium text-slate-300">Period start:</span>{' '}
                {formatDateTime(kpi.period.from)}
              </p>
              <p>
                <span className="font-medium text-slate-300">Period end:</span>{' '}
                {formatDateTime(kpi.period.to)}
              </p>
            </div>
            <p className="rounded-lg border border-border/60 bg-card/60 p-3 text-[11px] leading-5 text-muted-foreground">
              Values are calculated from stored organization data. When the underlying data is not
              available the KPI reads “Insufficient Data” rather than showing an estimate.
            </p>
          </div>
          <DialogFooter>
            {drillDownHref ? (
              <Button asChild>
                <Link to={drillDownHref} onClick={() => setOpen(false)}>
                  Open detailed view
                  <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : null}
            <Button variant="outline" onClick={() => setOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function KpiStatusBadge({ status }: { status: string }) {
  return <Badge variant="muted">{statusLabel[status] ?? status}</Badge>;
}
