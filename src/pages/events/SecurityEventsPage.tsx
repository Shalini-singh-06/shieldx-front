import { useMemo, useState } from 'react';
import { Download, ScrollText, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { DateRangeSelect } from '@/components/common/DateRangeSelect';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { ActionBadge, SeverityBadge } from '@/components/common/Badges';
import { useClientTable } from '@/hooks/useClientTable';
import { useLiveEvents } from '@/hooks/useLiveEvents';
import { useAuth } from '@/auth/AuthProvider';
import type { RangeKey, SecurityEvent, Severity } from '@/services/domain-types';
import { downloadFile, formatDateTime, toCsv } from '@/lib/utils';

const rangeDays: Record<RangeKey, number> = { '24h': 1, '7d': 7, '30d': 30, '90d': 90 };

const rangeLabels: Record<RangeKey, string> = {
  '24h': 'Last 24 hours',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
};

export function SecurityEventsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const live = useLiveEvents(organizationId, Boolean(organizationId));
  const sourceEvents = live.events;

  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState<'all' | Severity>('all');
  const [action, setAction] = useState<
    'all' | 'allowed' | 'blocked' | 'challenged' | 'logged'
  >('all');
  const [website, setWebsite] = useState('all');
  const [range, setRange] = useState<RangeKey>('7d');
  const [detail, setDetail] = useState<SecurityEvent | null>(null);

  const websites = useMemo(
    () => [...new Set(sourceEvents.map((event) => event.website))].sort(),
    [sourceEvents],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const cutoff = Date.now() - rangeDays[range] * 86_400_000;
    return sourceEvents.filter((event) => {
      const matchesSearch =
        !term ||
        event.sourceIp.toLowerCase().includes(term) ||
        event.path.toLowerCase().includes(term) ||
        event.website.toLowerCase().includes(term) ||
        event.ruleId.toLowerCase().includes(term) ||
        event.category.toLowerCase().includes(term) ||
        (event.requestId ?? '').toLowerCase().includes(term) ||
        (event.gatewayId ?? '').toLowerCase().includes(term);
      const matchesSeverity = severity === 'all' || event.severity === severity;
      const matchesAction = action === 'all' || event.action === action;
      const matchesWebsite = website === 'all' || event.website === website;
      const matchesRange = new Date(event.timestamp).getTime() >= cutoff;
      return matchesSearch && matchesSeverity && matchesAction && matchesWebsite && matchesRange;
    });
  }, [sourceEvents, search, severity, action, website, range]);

  const table = useClientTable(filtered, 12);

  const exportCsv = () => {
    if (filtered.length === 0) {
      toast.info('Nothing to export', {
        description: 'No security events match the current filters.',
      });
      return;
    }
    const csv = toCsv(
      filtered.map((event) => ({
        timestamp: event.timestamp,
        website: event.website,
        eventId: event.eventId ?? event.id,
        requestId: event.requestId ?? '',
        gatewayId: event.gatewayId ?? '',
        sourceIp: event.sourceIp,
        country: event.country,
        method: event.method,
        path: event.path,
        statusCode: event.statusCode,
        action: event.action,
        severity: event.severity,
        category: event.category,
        ruleId: event.ruleId,
      })),
    );
    downloadFile(`shieldx-events-${range}.csv`, csv, 'text/csv');
    toast.success('Security event export downloaded', {
      description: `${filtered.length} rows exported from stored tenant events.`,
    });
  };

  const rangeLabel = rangeLabels[range];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Security Events"
        description="Request-level events stored for this organization by the gateway → collector → processor pipeline. Timestamps and actions come from the tenant event store."
        actions={
          <>
            <Badge variant="info">Live tenant data</Badge>
            <DateRangeSelect value={range} onChange={setRange} />
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </>
        }
      />

      <DataState
        loading={live.loading && sourceEvents.length === 0}
        error={live.error}
        onRetry={live.refresh}
      >
        <Card>
          <div className="flex flex-col gap-3 border-b border-border/60 p-4 xl:flex-row xl:items-center xl:justify-between">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search IP, path, rule, category, event or request ID…"
              className="w-full xl:w-80"
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select value={severity} onValueChange={(value) => setSeverity(value as typeof severity)}>
                <SelectTrigger className="w-full sm:w-36" aria-label="Filter by severity">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All severities</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="info">Info</SelectItem>
                </SelectContent>
              </Select>
              <Select value={action} onValueChange={(value) => setAction(value as typeof action)}>
                <SelectTrigger className="w-full sm:w-36" aria-label="Filter by action">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All actions</SelectItem>
                  <SelectItem value="allowed">Allowed</SelectItem>
                  <SelectItem value="blocked">Blocked</SelectItem>
                  <SelectItem value="challenged">Challenged</SelectItem>
                  <SelectItem value="logged">Logged</SelectItem>
                </SelectContent>
              </Select>
              <Select value={website} onValueChange={setWebsite}>
                <SelectTrigger className="w-full sm:w-52" aria-label="Filter by website">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All websites</SelectItem>
                  {websites.map((entry) => (
                    <SelectItem key={entry} value={entry}>
                      {entry}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={ScrollText}
                title={sourceEvents.length === 0 ? 'No stored events yet' : 'No events match these filters'}
                description={
                  sourceEvents.length === 0
                    ? 'The control API has no security events for this organization and range yet. Send gateway traffic or widen the date range.'
                    : 'Widen the date range or clear severity, action and website filters.'
                }
                action={
                  sourceEvents.length === 0 ? undefined : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSearch('');
                        setSeverity('all');
                        setAction('all');
                        setWebsite('all');
                        setRange('90d');
                      }}
                    >
                      Reset filters
                    </Button>
                  )
                }
              />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Website</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Request</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Severity</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.pageItems.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                        {formatDateTime(event.timestamp)}
                      </TableCell>
                      <TableCell className="max-w-[180px] truncate text-xs text-slate-300">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate">{event.website}</span>
                          {event.simulated ? (
                            <Badge variant="muted" className="shrink-0 text-[9px] uppercase">
                              Simulated
                            </Badge>
                          ) : null}
                        </span>
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setDetail(event)}
                          className="flex flex-col items-start text-left"
                        >
                          <span className="font-mono text-[11px] text-slate-200 hover:text-primary">
                            {event.sourceIp}
                          </span>
                          <span className="text-[10px] text-muted-foreground">{event.country}</span>
                        </button>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-[11px] text-slate-300">{event.method}</span>{' '}
                        <span className="font-mono text-[11px] text-muted-foreground">{event.path}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="muted">{event.category}</Badge>
                      </TableCell>
                      <TableCell>
                        <ActionBadge action={event.action} />
                      </TableCell>
                      <TableCell>
                        <SeverityBadge severity={event.severity} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={table.page}
                pageCount={table.pageCount}
                from={table.from}
                to={table.to}
                total={table.total}
                onPageChange={table.setPage}
                label="events"
              />
            </>
          )}
        </Card>

        <p className="text-center text-[10px] text-muted-foreground">
          Showing the {sourceEvents.length} most recent stored events from {rangeLabel.toLowerCase()} ·{' '}
          {filtered.length} matches · {live.total} total events available
          {live.error ? ` · refresh error: ${live.error}` : ''}
        </p>
      </DataState>

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-xl">
          {detail ? (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle className="font-mono">{detail.sourceIp}</DialogTitle>
                  <SeverityBadge severity={detail.severity} />
                  <ActionBadge action={detail.action} />
                </div>
                <DialogDescription>
                  {detail.website} · {formatDateTime(detail.timestamp)}
                </DialogDescription>
              </DialogHeader>

              <dl className="grid gap-2 sm:grid-cols-2">
                {[
                  ['Request', `${detail.method} ${detail.path}`],
                  ['Status code', String(detail.statusCode)],
                  ['Country', detail.country],
                  ['Category', detail.category],
                  ['Matched rule', detail.ruleId],
                  ['Event ID', detail.eventId ?? detail.id],
                  ['Request ID', detail.requestId ?? '—'],
                  ['Gateway ID', detail.gatewayId ?? '—'],
                  ['User agent', detail.userAgent],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                    <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
                    <dd className="mt-0.5 break-words font-mono text-[11px] text-slate-200">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-5 text-amber-200/90">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {detail.simulated === false
                  ? 'This event was stored by the event pipeline for this organization. It describes gateway enforcement for this organization.'
                  : 'This event is marked simulated by the source that produced it. Treat the action as a modelled decision rather than confirmed enforcement.'}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setDetail(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
