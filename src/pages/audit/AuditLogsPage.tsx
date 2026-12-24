import { useMemo, useState } from 'react';
import { ClipboardList, Download, SearchX, ShieldCheck, Users } from 'lucide-react';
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
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import { fetchAuditLogs, type ApiAuditLog } from '@/services/api/audit';
import { rangeOptions, type RangeKey } from '@/services/domain-types';
import { downloadFile, formatDateTime, toCsv } from '@/lib/utils';

const rangeDays: Record<RangeKey, number> = { '24h': 1, '7d': 7, '30d': 30, '90d': 90 };
const PAGE_SIZE = 15;

function actionLabel(action: string): string {
  return action
    .split('.')
    .map((part) => part.replace(/_/g, ' '))
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' · ');
}

export function AuditLogsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const [search, setSearch] = useState('');
  const [range, setRange] = useState<RangeKey>('30d');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<ApiAuditLog | null>(null);

  const from = useMemo(
    () => new Date(Date.now() - rangeDays[range] * 86_400_000).toISOString(),
    [range],
  );

  const resource = useApiResource(
    organizationId
      ? `${organizationId}:${range}:${search}:${page}`
      : null,
    (signal) =>
      fetchAuditLogs(
        organizationId as string,
        {
          search: search.trim() || undefined,
          from,
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
        },
        signal,
      ),
  );

  const logs = resource.data?.logs ?? [];
  const total = resource.data?.total ?? 0;

  const stats = useMemo(() => {
    const actors = new Set(logs.map((entry) => entry.actor?.email ?? entry.actorId ?? 'system'));
    const resources = new Set(logs.map((entry) => entry.resourceType));
    return {
      actors: actors.size,
      resources: resources.size,
      latest: logs[0]?.createdAt,
    };
  }, [logs]);

  const exportCsv = () => {
    if (logs.length === 0) {
      toast.info('Nothing to export', {
        description: 'No audit entries match the current filters.',
      });
      return;
    }
    downloadFile(
      `shieldx-audit-logs-${range}.csv`,
      toCsv(
        logs.map((entry) => ({
          timestamp: entry.createdAt,
          actor: entry.actor?.email ?? entry.actorId ?? 'system',
          action: entry.action,
          resourceType: entry.resourceType,
          resourceId: entry.resourceId ?? '',
          metadata: JSON.stringify(entry.metadata ?? {}),
        })),
      ),
      'text/csv',
    );
    toast.success('Audit log export downloaded', {
      description: `${logs.length} entries from the current page exported.`,
    });
  };

  const rangeLabel = rangeOptions.find((option) => option.value === range)?.label ?? range;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Logs"
        description="Administrative activity recorded by the control API for this organization. Entries are tenant-scoped and read directly from the audit store."
        actions={
          <>
            <DateRangeSelect
              value={range}
              onChange={(value) => {
                setRange(value);
                setPage(1);
              }}
            />
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </>
        }
      />

      <DataState
        loading={resource.loading && !resource.data}
        error={resource.error}
        onRetry={resource.refresh}
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Audit entries"
            value={String(total)}
            icon={ClipboardList}
            tone="slate"
            hint={rangeLabel}
          />
          <StatCard
            label="Distinct actors"
            value={String(stats.actors)}
            icon={Users}
            tone="sky"
            hint="On the current page"
          />
          <StatCard
            label="Resource types"
            value={String(stats.resources)}
            icon={ShieldCheck}
            tone="emerald"
            hint="On the current page"
          />
          <StatCard
            label="Latest entry"
            value={stats.latest ? formatDateTime(stats.latest) : 'None'}
            icon={SearchX}
            tone="rose"
            hint={stats.latest ? 'Most recent audit record' : 'No records yet'}
          />
        </div>

        <Card>
          <div className="flex flex-col gap-3 border-b border-border/60 p-4 xl:flex-row xl:items-center xl:justify-between">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Search action, resource type or resource id…"
              className="w-full xl:w-96"
            />
          </div>

          {logs.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={ClipboardList}
                title={search ? 'No entries match this search' : 'No audit entries'}
                description={
                  search
                    ? 'Try a different action, resource type or resource id.'
                    : 'Audit history appears here once actions are performed in this organization.'
                }
                action={
                  search ? (
                    <Button size="sm" variant="outline" onClick={() => setSearch('')}>
                      Clear search
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead>Resource ID</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((entry) => (
                    <TableRow
                      key={entry.id}
                      className="cursor-pointer"
                      onClick={() => setDetail(entry)}
                    >
                      <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                        {formatDateTime(entry.createdAt)}
                      </TableCell>
                      <TableCell className="max-w-[190px] truncate text-xs text-slate-300">
                        {entry.actor?.email ?? entry.actorId ?? 'system'}
                      </TableCell>
                      <TableCell className="text-xs text-slate-200">
                        {actionLabel(entry.action)}
                      </TableCell>
                      <TableCell className="text-[11px] text-muted-foreground">
                        <Badge variant="muted">{entry.resourceType}</Badge>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate font-mono text-[11px] text-muted-foreground">
                        {entry.resourceId ?? '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={page}
                pageCount={pageCount}
                from={total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
                to={Math.min(page * PAGE_SIZE, total)}
                total={total}
                onPageChange={setPage}
                label="entries"
              />
            </>
          )}
        </Card>

        <p className="text-center text-[10px] text-muted-foreground">
          Showing audit entries for {rangeLabel.toLowerCase()} · {total} total records.
        </p>
      </DataState>

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-lg">
          {detail ? (
            <>
              <DialogHeader>
                <DialogTitle className="font-mono text-sm">{detail.id}</DialogTitle>
                <DialogDescription>
                  {actionLabel(detail.action)} · {formatDateTime(detail.createdAt)}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid gap-2 sm:grid-cols-2">
                {[
                  ['Actor', detail.actor?.email ?? detail.actorId ?? 'system'],
                  ['Action', detail.action],
                  ['Resource type', detail.resourceType],
                  ['Resource ID', detail.resourceId ?? '—'],
                  ['Recorded', formatDateTime(detail.createdAt)],
                  ['Record ID', detail.id],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
                  >
                    <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {label}
                    </dt>
                    <dd className="mt-0.5 break-words font-mono text-[11px] text-slate-200">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Metadata
                </p>
                <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] text-slate-300">
                  {JSON.stringify(detail.metadata ?? {}, null, 2)}
                </pre>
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
