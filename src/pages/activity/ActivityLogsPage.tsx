import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, Globe2, Info, ScrollText, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import { useApiResource } from '@/hooks/useApiResource';
import { useAuth } from '@/auth/AuthProvider';
import { fetchWebsites } from '@/services/api/websites';
import {
  fetchActivityLogs,
  type ActivityAction,
  type ActivityLogRow,
  type ActivitySeverity,
} from '@/services/api/activity';
import type { RangeKey } from '@/services/domain-types';

const PAGE_SIZE = 25;

const rangeDays: Record<RangeKey, number> = { '24h': 1, '7d': 7, '30d': 30, '90d': 90 };

const actionFilters: Array<{ value: 'all' | ActivityAction; label: string }> = [
  { value: 'all', label: 'All actions' },
  { value: 'ALLOWED', label: 'Allowed' },
  { value: 'BLOCKED', label: 'Blocked' },
  { value: 'CHALLENGED', label: 'Challenged' },
  { value: 'LOGGED', label: 'Logged' },
  { value: 'REPORTED', label: 'Reported' },
  { value: 'UNKNOWN', label: 'Unknown' },
];

const severityFilters: Array<{ value: 'all' | ActivitySeverity; label: string }> = [
  { value: 'all', label: 'All severities' },
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
  { value: 'INFO', label: 'Info' },
];

const statusFilters = [200, 201, 204, 301, 302, 400, 401, 403, 404, 429, 500, 502, 503];

const actionLabel: Record<ActivityAction, string> = {
  ALLOWED: 'Allowed',
  BLOCKED: 'Blocked',
  CHALLENGED: 'Challenged',
  LOGGED: 'Logged',
  REPORTED: 'Reported',
  UNKNOWN: 'Unknown',
};

const actionVariant: Record<
  ActivityAction,
  'default' | 'destructive' | 'warning' | 'info' | 'muted'
> = {
  ALLOWED: 'default',
  BLOCKED: 'destructive',
  CHALLENGED: 'warning',
  LOGGED: 'info',
  REPORTED: 'info',
  UNKNOWN: 'muted',
};

const severityLabel: Record<ActivitySeverity, string> = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
  INFO: 'Info',
};

const severityVariant: Record<
  ActivitySeverity,
  'secondary' | 'destructive' | 'warning' | 'info' | 'muted'
> = {
  CRITICAL: 'destructive',
  HIGH: 'warning',
  MEDIUM: 'info',
  LOW: 'secondary',
  INFO: 'muted',
};

function statusVariant(
  code: number | null,
): 'default' | 'destructive' | 'warning' | 'info' | 'muted' {
  if (code === null) return 'muted';
  if (code >= 500) return 'destructive';
  if (code >= 400) return 'warning';
  if (code >= 300) return 'info';
  if (code >= 200) return 'default';
  return 'muted';
}

/** Render a stored timestamp in the organization's configured timezone. */
function formatInZone(
  value: string | null | undefined,
  timezone: string,
  options: Intl.DateTimeFormatOptions,
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: timezone, ...options }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', options).format(date);
  }
}

function formatTimestamp(value: string | null | undefined, timezone: string): string | null {
  return formatInZone(value, timezone, {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function formatFullTimestamp(value: string | null | undefined, timezone: string): string | null {
  return formatInZone(value, timezone, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  });
}

function requestTarget(row: ActivityLogRow): string {
  const method = row.method ? row.method.toUpperCase() : '';
  const path = row.path ?? '';
  if (method && path) return `${method} ${path}`;
  if (path) return path;
  if (method) return method;
  return 'Not available';
}

export function ActivityLogsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const [searchParams] = useSearchParams();

  const [websiteId, setWebsiteId] = useState(searchParams.get('websiteId') ?? 'all');
  const [range, setRange] = useState<RangeKey>('7d');
  const [status, setStatus] = useState('all');
  const [action, setAction] = useState<'all' | ActivityAction>('all');
  const [severity, setSeverity] = useState<'all' | ActivitySeverity>('all');
  const [dataSource, setDataSource] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<ActivityLogRow | null>(null);

  const websitesResource = useApiResource(
    organizationId ? `websites:${organizationId}` : null,
    (signal) => fetchWebsites(organizationId!, { limit: 200 }, signal),
  );

  const { from, to } = useMemo(() => {
    const end = new Date();
    const start = new Date(end.getTime() - rangeDays[range] * 86_400_000);
    return { from: start, to: end };
  }, [range]);

  const offset = (page - 1) * PAGE_SIZE;

  const activityKey = organizationId
    ? [
        organizationId,
        websiteId,
        from.toISOString(),
        to.toISOString(),
        status,
        action,
        severity,
        dataSource,
        search.trim(),
        offset,
      ].join('|')
    : null;

  const activityResource = useApiResource(activityKey, (signal) =>
    fetchActivityLogs(
      organizationId!,
      {
        websiteId: websiteId === 'all' ? undefined : websiteId,
        status: status === 'all' ? undefined : Number(status),
        action: action === 'all' ? undefined : action,
        severity: severity === 'all' ? undefined : severity,
        dataSource: dataSource === 'all' ? undefined : dataSource,
        search: search.trim() || undefined,
        from,
        to,
        limit: PAGE_SIZE,
        offset,
      },
      signal,
    ),
  );

  const data = activityResource.data;
  const timezone = data?.timezone ?? 'UTC';
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const fromRow = total === 0 ? 0 : offset + 1;
  const toRow = Math.min(offset + items.length, total);

  const filtersActive =
    websiteId !== 'all' ||
    status !== 'all' ||
    action !== 'all' ||
    severity !== 'all' ||
    dataSource !== 'all' ||
    search.trim() !== '' ||
    range !== '7d';

  const resetFilters = () => {
    setWebsiteId('all');
    setRange('7d');
    setStatus('all');
    setAction('all');
    setSeverity('all');
    setDataSource('all');
    setSearch('');
    setPage(1);
  };

  const changeWebsite = (value: string) => {
    setWebsiteId(value);
    setPage(1);
  };
  const changeRange = (value: RangeKey) => {
    setRange(value);
    setPage(1);
  };
  const changeStatus = (value: string) => {
    setStatus(value);
    setPage(1);
  };
  const changeAction = (value: string) => {
    setAction(value as 'all' | ActivityAction);
    setPage(1);
  };
  const changeSeverity = (value: string) => {
    setSeverity(value as 'all' | ActivitySeverity);
    setPage(1);
  };
  const changeDataSource = (value: string) => {
    setDataSource(value);
    setPage(1);
  };
  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Activity Logs"
        description="Request and response history reported by a connected activity source for the websites in this organization. Every field is shown exactly as the source reported it."
        meta={
          <Badge variant="outline">
            <Globe2 className="h-3 w-3" />
            {timezone}
          </Badge>
        }
        actions={<DateRangeSelect value={range} onChange={changeRange} />}
      />

      <DataState
        loading={activityResource.loading && data === null}
        error={activityResource.error}
        onRetry={activityResource.refresh}
      >
        <Card>
          <div className="flex flex-col gap-3 border-b border-border/60 p-4 xl:flex-row xl:items-center xl:justify-between">
            <SearchInput
              value={search}
              onChange={changeSearch}
              placeholder="Search request ID, path, source IP, rule, service or source…"
              className="w-full xl:w-80"
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <Select value={websiteId} onValueChange={changeWebsite}>
                <SelectTrigger className="w-full sm:w-48" aria-label="Filter by website">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All websites</SelectItem>
                  {(websitesResource.data?.items ?? []).map((website) => (
                    <SelectItem key={website.id} value={website.id}>
                      {website.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={status} onValueChange={changeStatus}>
                <SelectTrigger className="w-full sm:w-32" aria-label="Filter by response status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  {statusFilters.map((code) => (
                    <SelectItem key={code} value={String(code)}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={action} onValueChange={changeAction}>
                <SelectTrigger className="w-full sm:w-36" aria-label="Filter by reported action">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {actionFilters.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={severity} onValueChange={changeSeverity}>
                <SelectTrigger className="w-full sm:w-36" aria-label="Filter by severity">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {severityFilters.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={dataSource} onValueChange={changeDataSource}>
                <SelectTrigger className="w-full sm:w-40" aria-label="Filter by data source">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All sources</SelectItem>
                  {(data?.dataSources ?? []).map((source) => (
                    <SelectItem key={source} value={source}>
                      {source}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {data !== null && items.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={ScrollText}
                title={
                  total === 0 && !filtersActive
                    ? 'No activity recorded yet'
                    : 'No activity matches these filters'
                }
                description={
                  total === 0 && !filtersActive
                    ? 'No request/response activity has been stored for this organization in the selected range.'
                    : 'Widen the date range or clear the website, status, action, severity, source and search filters.'
                }
                action={
                  filtersActive ? (
                    <Button size="sm" variant="outline" onClick={resetFilters}>
                      Reset filters
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <>
              <Table className="min-w-[1360px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Request time</TableHead>
                    <TableHead>Website</TableHead>
                    <TableHead>Request</TableHead>
                    <TableHead>Source IP</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Action reason</TableHead>
                    <TableHead>Response time</TableHead>
                    <TableHead>Responded</TableHead>
                    <TableHead>Responding service</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Source</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((row) => (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer"
                      onClick={() => setDetail(row)}
                    >
                      <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                        {formatTimestamp(row.requestAt, timezone) ?? 'Not available'}
                      </TableCell>
                      <TableCell className="max-w-[200px]">
                        <span className="block truncate text-xs text-slate-300">
                          {row.website?.name ?? 'Not available'}
                        </span>
                        <span className="block truncate font-mono text-[10px] text-muted-foreground">
                          {row.website?.domain ?? ''}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-[240px]">
                        <span className="block truncate font-mono text-[11px] text-slate-200">
                          {requestTarget(row)}
                        </span>
                        <span className="block truncate font-mono text-[10px] text-muted-foreground">
                          {row.requestId || 'Request ID not available'}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-[11px] text-slate-300">
                        {row.sourceIp || 'Not available'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(row.statusCode)}>
                          {row.statusCode ?? '—'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={actionVariant[row.action]}>{actionLabel[row.action]}</Badge>
                      </TableCell>
                      <TableCell className="max-w-[260px]">
                        <span className="block truncate text-[11px] text-slate-300">
                          {row.actionReason || 'Not available'}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-[11px] text-slate-300">
                        {row.durationMs === null ? 'Not available' : `${row.durationMs} ms`}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                        {formatTimestamp(row.responseAt, timezone) ?? 'Not available'}
                      </TableCell>
                      <TableCell className="max-w-[150px]">
                        <span className="block truncate font-mono text-[11px] text-slate-300">
                          {row.respondingService || 'Not available'}
                        </span>
                      </TableCell>
                      <TableCell>
                        {row.severity ? (
                          <Badge variant={severityVariant[row.severity]}>
                            {severityLabel[row.severity]}
                          </Badge>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Not available</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-[11px] text-slate-300">
                        {row.dataSource || 'Not available'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={page}
                pageCount={pageCount}
                from={fromRow}
                to={toRow}
                total={total}
                onPageChange={setPage}
                label="requests"
              />
            </>
          )}
        </Card>

        <p className="text-center text-[10px] text-muted-foreground">
          Times shown in {timezone} · Actions are reported by the connected source and never
          inferred from the status code.
        </p>
      </DataState>

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          {detail ? (
            <ActivityDetail detail={detail} timezone={timezone} onClose={() => setDetail(null)} />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ActivityDetail({
  detail,
  timezone,
  onClose,
}: {
  detail: ActivityLogRow;
  timezone: string;
  onClose: () => void;
}) {
  const rows: Array<[string, string]> = [
    ['Request ID', detail.requestId || 'Not available'],
    [
      'Website',
      detail.website
        ? detail.website.domain
          ? `${detail.website.name} · ${detail.website.domain}`
          : detail.website.name
        : 'Not available',
    ],
    ['Request timestamp', formatFullTimestamp(detail.requestAt, timezone) ?? 'Not available'],
    ['Response timestamp', formatFullTimestamp(detail.responseAt, timezone) ?? 'Not available'],
    ['Response duration', detail.durationMs === null ? 'Not available' : `${detail.durationMs} ms`],
    ['HTTP method', detail.method ? detail.method.toUpperCase() : 'Not available'],
    ['Request path', detail.path || 'Not available'],
    ['Source IP', detail.sourceIp || 'Not available'],
    [
      'Response status code',
      detail.statusCode === null ? 'Not available' : String(detail.statusCode),
    ],
    ['Responding service', detail.respondingService || 'Not available'],
    ['Rule ID', detail.ruleId || 'Not available'],
    ['Severity', detail.severity ? severityLabel[detail.severity] : 'Not available'],
    ['Reported action', actionLabel[detail.action]],
    ['Data source', detail.dataSource || 'Not available'],
  ];

  return (
    <>
      <DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <DialogTitle className="font-mono text-base">
            {detail.requestId || 'Activity record'}
          </DialogTitle>
          <Badge variant={actionVariant[detail.action]}>{actionLabel[detail.action]}</Badge>
          {detail.severity ? (
            <Badge variant={severityVariant[detail.severity]}>
              {severityLabel[detail.severity]}
            </Badge>
          ) : null}
        </div>
        <DialogDescription>
          {detail.website?.name ?? 'Unknown website'} ·{' '}
          {formatFullTimestamp(detail.requestAt, timezone) ?? 'Timestamp not available'}
        </DialogDescription>
      </DialogHeader>

      <dl className="grid gap-2 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 break-words font-mono text-[11px] text-slate-200">{value}</dd>
          </div>
        ))}
        <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 sm:col-span-2">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Action reason
          </dt>
          <dd className="mt-0.5 break-words text-[11px] leading-5 text-slate-200">
            {detail.actionReason || 'Not available'}
          </dd>
        </div>
        <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 sm:col-span-2">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Related incident
          </dt>
          <dd className="mt-0.5 font-mono text-[11px] text-slate-200">
            {detail.incident ? (
              <Link
                to={`/incidents/${detail.incident.id}`}
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                {detail.incident.incidentNumber} · {detail.incident.title}
                <ExternalLink className="h-3 w-3" />
              </Link>
            ) : (
              'Not available'
            )}
          </dd>
        </div>
      </dl>

      <div className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-5 text-amber-200/90">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          {detail.action === 'UNKNOWN'
            ? 'The source did not report an action for this request. ShieldX does not infer blocked or allowed from the status code.'
            : 'The reported action comes from the connected source. ShieldX does not derive it from the response status.'}
        </span>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      </DialogFooter>
    </>
  );
}
