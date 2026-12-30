import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  CalendarClock,
  ChevronRight,
  CircleCheck,
  CircleDashed,
  Download,
  ExternalLink,
  FilterX,
  Gauge,
  Globe2,
  Link2,
  Loader2,
  ScrollText,
  Server,
  ShieldAlert,
  ShieldCheck,
  TimerReset,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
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
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { messageFromError, useApiResource } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import { useAuth } from '@/auth/AuthProvider';
import { fetchWebsites } from '@/services/api/websites';
import {
  downloadActivityCsv,
  fetchActivityLog,
  fetchActivityLogs,
  fetchActivityRetention,
  fetchActivitySummary,
  updateActivityRetention,
  type ActivityAction,
  type ActivityLogDetail,
  type ActivityLogFilters,
  type ActivityLogRow,
  type ActivityRangeKey,
  type ActivityRetention,
  type ActivitySeverity,
  type ActivitySummary,
  type GatewayHealthStatus,
} from '@/services/api/activity';

const PAGE_SIZE = 25;

const rangeOptions: Array<{ value: ActivityRangeKey; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
];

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

function formatDuration(value: number | null): string {
  if (value === null) return 'Not available';
  if (value < 1000) return `${value} ms`;
  return `${(value / 1000).toFixed(2)} s`;
}

function requestTarget(row: Pick<ActivityLogRow, 'method' | 'path'>): string {
  const method = row.method ? row.method.toUpperCase() : '';
  const path = row.path ?? '';
  if (method && path) return `${method} ${path}`;
  if (path) return path;
  if (method) return method;
  return 'Not available';
}

function metadataValue(metadata: Record<string, unknown> | null | undefined, key: string) {
  const value = metadata?.[key];
  if (typeof value === 'string' && value.length > 0) return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return null;
}

function metadataJson(metadata: Record<string, unknown> | null | undefined): string {
  if (!metadata || Object.keys(metadata).length === 0) return '{}';
  try {
    return JSON.stringify(metadata, null, 2);
  } catch {
    return '{}';
  }
}

/** Debounce the free-text search so typing does not fire a request per key. */
function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function ActivityLogsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const [searchParams] = useSearchParams();

  const [websiteId, setWebsiteId] = useState(searchParams.get('websiteId') ?? 'all');
  const [range, setRange] = useState<ActivityRangeKey>(() => {
    // Deep links from performance slow requests can point at older telemetry;
    // only accept a known preset so the filters never receive an invalid value.
    const requested = searchParams.get('range');
    return requested === 'today' || requested === '24h' || requested === '7d' || requested === '30d'
      ? requested
      : '7d';
  });
  const [status, setStatus] = useState('all');
  const [action, setAction] = useState<'all' | ActivityAction>('all');
  const [severity, setSeverity] = useState<'all' | ActivitySeverity>('all');
  const [method, setMethod] = useState('all');
  const [respondingService, setRespondingService] = useState('all');
  const [dataSource, setDataSource] = useState('all');
  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ActivityLogRow | null>(null);
  const [exporting, setExporting] = useState(false);
  const [retentionOpen, setRetentionOpen] = useState(false);
  const [retentionDraft, setRetentionDraft] = useState('90');
  const [savingRetention, setSavingRetention] = useState(false);

  const { can } = usePermissions();
  const canRead = can('security_event:read');
  const canConfigureRetention = can('organization:update');

  const debouncedSearch = useDebouncedValue(search);

  const websitesResource = useApiResource(
    organizationId ? `websites:${organizationId}` : null,
    (signal) => fetchWebsites(organizationId!, { limit: 200 }, signal),
  );

  const offset = (page - 1) * PAGE_SIZE;

  const filters = useMemo<ActivityLogFilters>(
    () => ({
      websiteId: websiteId === 'all' ? undefined : websiteId,
      status: status === 'all' ? undefined : Number(status),
      action: action === 'all' ? undefined : action,
      severity: severity === 'all' ? undefined : severity,
      method: method === 'all' ? undefined : method,
      respondingService: respondingService === 'all' ? undefined : respondingService,
      dataSource: dataSource === 'all' ? undefined : dataSource,
      search: debouncedSearch.trim() || undefined,
      range,
    }),
    [
      websiteId,
      status,
      action,
      severity,
      method,
      respondingService,
      dataSource,
      debouncedSearch,
      range,
    ],
  );

  /** One signature so the table, summary and export always describe the same rows. */
  const filterKey = useMemo(
    () =>
      [
        filters.websiteId ?? '',
        filters.status ?? '',
        filters.action ?? '',
        filters.severity ?? '',
        filters.method ?? '',
        filters.respondingService ?? '',
        filters.dataSource ?? '',
        filters.search ?? '',
        filters.range ?? '',
      ].join('|'),
    [filters],
  );

  const activityKey = organizationId ? `${organizationId}|${filterKey}|${offset}` : null;

  const activityResource = useApiResource(activityKey, (signal) =>
    fetchActivityLogs(organizationId!, { ...filters, limit: PAGE_SIZE, offset }, signal),
  );

  const summaryResource = useApiResource(
    organizationId ? `${organizationId}|activity-summary|${filterKey}` : null,
    (signal) => fetchActivitySummary(organizationId!, filters, signal),
  );

  const retentionResource = useApiResource(
    organizationId ? `${organizationId}|activity-retention` : null,
    (signal) => fetchActivityRetention(organizationId!, signal),
  );

  const data = activityResource.data;
  const timezone = data?.timezone ?? 'UTC';
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const fromRow = total === 0 ? 0 : offset + 1;
  const toRow = Math.min(offset + items.length, total);

  const detailKey =
    organizationId && selected ? `activity-log:${organizationId}:${selected.id}` : null;
  const detailResource = useApiResource(detailKey, (signal) =>
    fetchActivityLog(organizationId!, selected!.id, signal),
  );
  const detail =
    detailResource.data && detailResource.data.id === selected?.id
      ? detailResource.data
      : null;

  const filtersActive =
    websiteId !== 'all' ||
    status !== 'all' ||
    action !== 'all' ||
    severity !== 'all' ||
    method !== 'all' ||
    respondingService !== 'all' ||
    dataSource !== 'all' ||
    search.trim() !== '' ||
    range !== '7d';

  const resetFilters = () => {
    setWebsiteId('all');
    setRange('7d');
    setStatus('all');
    setAction('all');
    setSeverity('all');
    setMethod('all');
    setRespondingService('all');
    setDataSource('all');
    setSearch('');
    setPage(1);
  };

  const changeWebsite = (value: string) => {
    setWebsiteId(value);
    setPage(1);
  };
  const changeRange = (value: string) => {
    setRange(value as ActivityRangeKey);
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
  const changeMethod = (value: string) => {
    setMethod(value);
    setPage(1);
  };
  const changeService = (value: string) => {
    setRespondingService(value);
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

  const closeDetail = () => setSelected(null);

  const exportCsv = async () => {
    if (!organizationId || exporting) return;
    setExporting(true);
    try {
      const result = await downloadActivityCsv(organizationId, filters);
      const url = URL.createObjectURL(result.blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = result.filename ?? 'activity-logs.csv';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      const rows = Number(result.headers['x-export-row-count'] ?? '0');
      const truncated = result.headers['x-export-truncated'] === 'true';
      if (truncated) {
        toast.warning(`Exported ${rows.toLocaleString()} matching records`, {
          description:
            'The export reached the row cap. Narrow the filters to export the complete set.',
        });
      } else {
        toast.success(`Exported ${rows.toLocaleString()} ${rows === 1 ? 'record' : 'records'}`, {
          description: 'The CSV contains the current filters and organization scope.',
        });
      }
    } catch (failure) {
      toast.error('Activity export failed', { description: messageFromError(failure) });
    } finally {
      setExporting(false);
    }
  };

  const openRetention = () => {
    setRetentionDraft(String(retentionResource.data?.retentionDays ?? 90));
    setRetentionOpen(true);
  };

  const saveRetention = async () => {
    if (!organizationId) return;
    const days = Number(retentionDraft);
    const retention = retentionResource.data;
    const minDays = retention?.minDays ?? 7;
    const maxDays = retention?.maxDays ?? 3650;
    if (!Number.isInteger(days) || days < minDays || days > maxDays) {
      toast.error(`Enter a whole number of days between ${minDays} and ${maxDays}`);
      return;
    }
    setSavingRetention(true);
    try {
      const updated = await updateActivityRetention(organizationId, days);
      toast.success(`Retention set to ${updated.retentionDays} days`, {
        description:
          'The next cleanup uses the new window. Incident-linked records stay preserved as evidence.',
      });
      setRetentionOpen(false);
      retentionResource.refresh();
      summaryResource.refresh();
    } catch (failure) {
      toast.error('Retention could not be updated', {
        description: messageFromError(failure),
      });
    } finally {
      setSavingRetention(false);
    }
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
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={exportCsv}
              disabled={!canRead || exporting}
              title={
                canRead
                  ? 'Download the currently filtered records as CSV'
                  : 'You do not have permission to export activity logs'
              }
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Export CSV
            </Button>
            <Select value={range} onValueChange={changeRange}>
              <SelectTrigger className="w-44" aria-label="Date range">
                <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {rangeOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <ActivitySummaryPanel
        summary={summaryResource.data}
        loading={summaryResource.loading && summaryResource.data === null}
        error={summaryResource.error}
        timezone={timezone}
        onRetry={summaryResource.refresh}
      />

      <DataState
        loading={activityResource.loading && data === null}
        error={activityResource.error}
        onRetry={activityResource.refresh}
      >
        <Card>
          <div className="space-y-3 border-b border-border/60 p-4">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <SearchInput
                value={search}
                onChange={changeSearch}
                placeholder="Search request ID, event ID, website, domain or source IP…"
                className="w-full lg:max-w-md"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-muted-foreground">
                  {total} {total === 1 ? 'request' : 'requests'}
                </span>
                {filtersActive ? (
                  <Button size="sm" variant="ghost" onClick={resetFilters}>
                    <FilterX className="h-3.5 w-3.5" />
                    Reset filters
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <Select value={websiteId} onValueChange={changeWebsite}>
                <SelectTrigger aria-label="Filter by website">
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

              <Select value={severity} onValueChange={changeSeverity}>
                <SelectTrigger aria-label="Filter by severity">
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

              <Select value={status} onValueChange={changeStatus}>
                <SelectTrigger aria-label="Filter by HTTP status">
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
                <SelectTrigger aria-label="Filter by reported action">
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

              <Select value={method} onValueChange={changeMethod}>
                <SelectTrigger aria-label="Filter by HTTP method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All methods</SelectItem>
                  {(data?.methods ?? []).map((entry) => (
                    <SelectItem key={entry} value={entry}>
                      {entry.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={respondingService} onValueChange={changeService}>
                <SelectTrigger aria-label="Filter by responding service">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All services</SelectItem>
                  {(data?.respondingServices ?? []).map((entry) => (
                    <SelectItem key={entry} value={entry}>
                      {entry}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={dataSource} onValueChange={changeDataSource}>
                <SelectTrigger aria-label="Filter by data source">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All sources</SelectItem>
                  {(data?.dataSources ?? []).map((entry) => (
                    <SelectItem key={entry} value={entry}>
                      {entry}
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
                    : 'Widen the date range or clear the website, severity, status, action, method, service, source and search filters.'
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
              <Table className="min-w-[1420px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Request time</TableHead>
                    <TableHead>Website</TableHead>
                    <TableHead>Request</TableHead>
                    <TableHead>Source IP</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Action reason</TableHead>
                    <TableHead>Duration</TableHead>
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
                      tabIndex={0}
                      onClick={() => setSelected(row)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelected(row);
                        }
                      }}
                      aria-label={`Open details for request ${row.requestId || row.id}`}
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
                      <TableCell className="max-w-[260px]">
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
                        {formatDuration(row.durationMs)}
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

      <Card>
        <div className="flex flex-col gap-3 border-b border-border/60 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-2">
            <TimerReset className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <div>
              <h2 className="text-sm font-semibold text-slate-200">Log retention</h2>
              <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
                Activity records older than the retention window are deleted by a scheduled
                cleanup. Records linked to an incident are always preserved as evidence. This
                window is separate from short-lived event deduplication, which never deletes
                stored activity.
              </p>
            </div>
          </div>
          {canConfigureRetention && retentionResource.data ? (
            <Button size="sm" variant="outline" onClick={openRetention}>
              Configure retention
            </Button>
          ) : null}
        </div>
        <div className="p-4">
          {retentionResource.loading && retentionResource.data === null ? (
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-full" />
              ))}
            </div>
          ) : retentionResource.error && retentionResource.data === null ? (
            <ErrorState
              compact
              title="Retention settings could not be loaded"
              description={retentionResource.error}
              onRetry={retentionResource.refresh}
            />
          ) : retentionResource.data ? (
            <RetentionFacts retention={retentionResource.data} timezone={timezone} />
          ) : null}
        </div>
      </Card>

      <Dialog open={retentionOpen} onOpenChange={setRetentionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configure log retention</DialogTitle>
            <DialogDescription>
              Choose how long activity records are kept. Cleanup runs on a schedule and deletes
              only records older than the window that are not linked to an incident.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="activity-retention-days">Retention period (days)</Label>
              <Input
                id="activity-retention-days"
                type="number"
                min={retentionResource.data?.minDays ?? 7}
                max={retentionResource.data?.maxDays ?? 3650}
                value={retentionDraft}
                onChange={(event) => setRetentionDraft(event.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Allowed range: {retentionResource.data?.minDays ?? 7} to{' '}
                {retentionResource.data?.maxDays ?? 3650} days.
              </p>
            </div>
            <p className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
              {retentionPreview(retentionDraft, timezone)}
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRetentionOpen(false)}
              disabled={savingRetention}
            >
              Cancel
            </Button>
            <Button onClick={saveRetention} disabled={savingRetention}>
              {savingRetention ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Save retention
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && closeDetail()}>
        <SheetContent
          side="right"
          className="w-full max-w-full gap-0 p-0 sm:max-w-xl lg:max-w-2xl"
        >
          {selected ? (
            <>
              <div className="border-b border-border/60 p-5 pr-12">
                <div className="flex flex-wrap items-center gap-2">
                  <SheetTitle className="font-mono text-sm">
                    {selected.requestId || 'Activity record'}
                  </SheetTitle>
                  <Badge variant={actionVariant[selected.action]}>
                    {actionLabel[selected.action]}
                  </Badge>
                  {selected.severity ? (
                    <Badge variant={severityVariant[selected.severity]}>
                      {severityLabel[selected.severity]}
                    </Badge>
                  ) : null}
                </div>
                <SheetDescription className="mt-1">
                  {selected.website?.name ?? 'Unknown website'} ·{' '}
                  {formatFullTimestamp(selected.occurredAt ?? selected.requestAt, timezone) ??
                    'Timestamp not available'}
                </SheetDescription>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {detailResource.loading && !detail ? (
                  <DetailSkeleton />
                ) : detailResource.error && !detail ? (
                  <ErrorState
                    compact
                    title="Request details could not be loaded"
                    description={detailResource.error}
                    onRetry={detailResource.refresh}
                  />
                ) : detail ? (
                  <ActivityDetail detail={detail} timezone={timezone} />
                ) : (
                  <DetailSkeleton />
                )}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

const gatewayStatusVariant: Record<
  GatewayHealthStatus,
  'default' | 'warning' | 'destructive' | 'muted'
> = {
  HEALTHY: 'default',
  DELAYED: 'warning',
  OFFLINE: 'destructive',
  UNKNOWN: 'muted',
};

const gatewayStatusLabel: Record<GatewayHealthStatus, string> = {
  HEALTHY: 'Healthy',
  DELAYED: 'Delayed',
  OFFLINE: 'Offline',
  UNKNOWN: 'Unknown',
};

function formatInterval(seconds: number): string {
  if (seconds >= 86_400) {
    const days = Math.round(seconds / 86_400);
    return days === 1 ? 'every day' : `every ${days} days`;
  }
  if (seconds >= 3_600) {
    const hours = Math.round(seconds / 3_600);
    return hours === 1 ? 'every hour' : `every ${hours} hours`;
  }
  return `every ${Math.max(1, Math.round(seconds / 60))} minutes`;
}

function retentionPreview(value: string, timezone: string): string {
  const days = Number(value);
  if (!Number.isFinite(days) || days <= 0) {
    return 'Enter a retention period to preview the cleanup cutoff.';
  }
  const cutoff = new Date(Date.now() - days * 86_400_000);
  const label = formatFullTimestamp(cutoff.toISOString(), timezone) ?? cutoff.toISOString();
  return `Records older than ${label} become eligible for cleanup. Incident-linked records remain preserved.`;
}

function RetentionFacts({
  retention,
  timezone,
}: {
  retention: ActivityRetention;
  timezone: string;
}) {
  const lastCleanup = retention.lastPurgeAt
    ? `${formatFullTimestamp(retention.lastPurgeAt, timezone) ?? retention.lastPurgeAt} · ${
        retention.lastPurgeDeleted === null
          ? 'deleted count not recorded'
          : `${retention.lastPurgeDeleted.toLocaleString()} deleted`
      }`
    : 'No cleanup has run yet';

  const facts: Array<[string, ReactNode]> = [
    ['Current retention', `${retention.retentionDays} days`],
    ['Cleanup cutoff', formatFullTimestamp(retention.cutoff, timezone) ?? retention.cutoff],
    ['Records stored', retention.totalRecords.toLocaleString()],
    ['Eligible for next cleanup', retention.eligibleForPurge.toLocaleString()],
    ['Incident-linked (preserved)', retention.preservedIncidentLinked.toLocaleString()],
    ['Oldest record', retention.oldestRecordAt
      ? formatFullTimestamp(retention.oldestRecordAt, timezone) ?? retention.oldestRecordAt
      : 'No records stored'],
    ['Last cleanup', lastCleanup],
    [
      'Automatic cleanup',
      retention.sweepEnabled
        ? `Enabled · ${formatInterval(retention.sweepIntervalSeconds)}`
        : 'Disabled by operator',
    ],
  ];

  return (
    <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {facts.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 break-words text-[11px] text-slate-200">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ActivitySummaryPanel({
  summary,
  loading,
  error,
  timezone,
  onRetry,
}: {
  summary: ActivitySummary | null | undefined;
  loading: boolean;
  error: string | null;
  timezone: string;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <Card>
        <div className="space-y-3 p-4" aria-busy="true" aria-label="Loading activity summary">
          <Skeleton className="h-4 w-40" />
          <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
          <Skeleton className="h-24 w-full" />
        </div>
      </Card>
    );
  }

  if (error && !summary) {
    return (
      <Card>
        <div className="p-4">
          <ErrorState
            compact
            title="Activity summary could not be loaded"
            description={error}
            onRetry={onRetry}
          />
        </div>
      </Card>
    );
  }

  if (!summary) return null;

  const actions = summary.actions;
  const metrics: Array<{ label: string; value: number; icon: typeof Activity; note?: string }> = [
    { label: 'Requests observed', value: summary.total, icon: Activity },
    { label: 'Allowed', value: actions.ALLOWED, icon: CircleCheck },
    { label: 'Blocked', value: actions.BLOCKED, icon: ShieldAlert },
    { label: 'Challenged', value: actions.CHALLENGED, icon: ShieldCheck },
    { label: 'Logged only', value: actions.LOGGED, icon: ScrollText },
    {
      label: 'High severity',
      value: summary.highSeverity,
      icon: ShieldAlert,
      note: 'High and critical',
    },
  ];

  const telemetry = summary.gatewayTelemetry;

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 p-4">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-muted-foreground" />
            <div>
              <h2 className="text-sm font-semibold text-slate-200">Activity summary</h2>
              <p className="text-[11px] text-muted-foreground">
                Counted from stored records that match the current filters.
              </p>
            </div>
          </div>
          <span className="font-mono text-[10px] text-muted-foreground">
            {formatTimestamp(summary.freshness.latestRequestAt, timezone) ?? 'No requests'} latest
          </span>
        </div>

        <div className="grid gap-2 p-4 sm:grid-cols-3 xl:grid-cols-6">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <div
                key={metric.label}
                className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
              >
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <Icon className="h-3 w-3" />
                  {metric.label}
                </div>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-100">
                  {metric.value.toLocaleString()}
                </p>
                {metric.note ? (
                  <p className="text-[10px] text-muted-foreground">{metric.note}</p>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="border-t border-border/60">
          {summary.websiteActivity.length === 0 ? (
            <p className="px-4 py-4 text-[11px] text-muted-foreground">
              No activity matches the current filters.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Website</TableHead>
                  <TableHead className="text-right">Requests</TableHead>
                  <TableHead className="text-right">Allowed</TableHead>
                  <TableHead className="text-right">Blocked</TableHead>
                  <TableHead className="text-right">Challenged</TableHead>
                  <TableHead className="text-right">Logged</TableHead>
                  <TableHead className="text-right">High severity</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.websiteActivity.map((website) => (
                  <TableRow key={website.websiteId ?? 'unassigned'}>
                    <TableCell className="max-w-[240px]">
                      <span className="block truncate text-xs text-slate-300">
                        {website.name ?? 'Website not recorded'}
                      </span>
                      <span className="block truncate font-mono text-[10px] text-muted-foreground">
                        {website.domain ?? ''}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-[11px] text-slate-200">
                      {website.total.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[11px] text-slate-300">
                      {website.allowed.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[11px] text-slate-300">
                      {website.blocked.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[11px] text-slate-300">
                      {website.challenged.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[11px] text-slate-300">
                      {website.logged.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[11px] text-slate-300">
                      {website.highSeverity.toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-2 border-b border-border/60 p-4">
          <Server className="h-4 w-4 text-muted-foreground" />
          <div>
            <h2 className="text-sm font-semibold text-slate-200">Gateway telemetry</h2>
            <p className="text-[11px] text-muted-foreground">
              Verified heartbeat and ingestion signals.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-border/60 p-4">
          {(['HEALTHY', 'DELAYED', 'OFFLINE', 'UNKNOWN'] as GatewayHealthStatus[]).map(
            (status) => (
              <Badge key={status} variant={gatewayStatusVariant[status]}>
                {gatewayStatusLabel[status]} {telemetry.summary[status] ?? 0}
              </Badge>
            ),
          )}
        </div>

        <div className="space-y-2 p-4">
          {telemetry.items.length === 0 ? (
            <p className="text-[11px] leading-5 text-muted-foreground">
              No gateway telemetry has been recorded yet. Activity can still arrive from a
              connected source without a registered gateway.
            </p>
          ) : (
            telemetry.items.map((gateway) => (
              <div
                key={gateway.gatewayId}
                className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[11px] text-slate-200">
                    {gateway.gatewayId}
                  </span>
                  <Badge variant={gatewayStatusVariant[gateway.status]}>
                    {gatewayStatusLabel[gateway.status]}
                  </Badge>
                </div>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {gateway.lastEventAt
                    ? `Last event ${formatTimestamp(gateway.lastEventAt, timezone) ?? gateway.lastEventAt}`
                    : 'No event time recorded'}
                  {' · '}
                  {gateway.totalEventsReceived.toLocaleString()} events received
                </p>
                {gateway.freshness.warning ? (
                  <p className="mt-1 text-[10px] leading-4 text-amber-200/90">
                    {gateway.freshness.warning}
                  </p>
                ) : null}
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading request details">
      <Skeleton className="h-4 w-40" />
      <div className="grid gap-2 sm:grid-cols-2">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full" />
        ))}
      </div>
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

type TimelineSource = 'Gateway' | 'ShieldX' | 'Derived';

interface TimelineStep {
  key: string;
  title: string;
  source: TimelineSource;
  timestamp: string | null;
  timestampNote?: string;
  description: string;
  state: 'recorded' | 'missing';
}

function buildTimeline(detail: ActivityLogDetail, timezone: string): TimelineStep[] {
  const event = detail.securityEvent;
  const gatewayTime = detail.occurredAt;
  const actionReported = detail.action !== 'UNKNOWN';
  const hasEvaluation =
    Boolean(event) || Boolean(detail.ruleId) || Boolean(detail.severity) || actionReported;

  const evaluationParts = [
    detail.ruleId ? `Rule ${detail.ruleId}` : null,
    detail.severity ? `${severityLabel[detail.severity]} severity` : null,
    actionReported ? actionLabel[detail.action] : null,
  ].filter((value): value is string => Boolean(value));

  return [
    {
      key: 'observed',
      title: 'Request observed',
      source: gatewayTime ? 'Gateway' : 'Derived',
      timestamp: formatFullTimestamp(gatewayTime ?? detail.requestAt, timezone),
      timestampNote: gatewayTime ? 'Source event time' : 'Derived request time',
      description: gatewayTime
        ? 'The connected gateway reported when it observed this request.'
        : 'ShieldX derived the request time from the stored response time and reported duration.',
      state: 'recorded',
    },
    {
      key: 'evaluation',
      title: 'Security evaluation',
      source: 'Gateway',
      timestamp: hasEvaluation
        ? formatFullTimestamp(event?.occurredAt ?? gatewayTime, timezone)
        : null,
      timestampNote: 'Source event time',
      description:
        evaluationParts.length > 0
          ? evaluationParts.join(' · ')
          : 'No security evaluation details were recorded for this request.',
      state: hasEvaluation ? 'recorded' : 'missing',
    },
    {
      key: 'action',
      title: 'Action reported',
      source: 'Gateway',
      timestamp: actionReported
        ? formatFullTimestamp(gatewayTime ?? detail.requestAt, timezone)
        : null,
      timestampNote: 'Source event time',
      description: actionReported
        ? `${actionLabel[detail.action]}${detail.actionReason ? ` · ${detail.actionReason}` : ''}`
        : 'The source did not report an action for this request.',
      state: actionReported ? 'recorded' : 'missing',
    },
    {
      key: 'response',
      title: 'Response recorded',
      source: 'Gateway',
      timestamp: formatFullTimestamp(detail.responseAt, timezone),
      timestampNote: 'Source response time',
      description:
        detail.responseAt === null
          ? 'The source did not report a response time.'
          : `${detail.statusCode ?? 'Status not reported'} · ${formatDuration(detail.durationMs)}`,
      state: detail.responseAt === null ? 'missing' : 'recorded',
    },
    {
      key: 'ingested',
      title: 'Event ingested into ShieldX',
      source: 'ShieldX',
      timestamp: formatFullTimestamp(event?.receivedAt ?? detail.createdAt, timezone),
      timestampNote: event?.receivedAt ? 'Security event received' : 'Activity row created',
      description: event?.receivedAt
        ? 'ShieldX received and stored the security event for this request.'
        : 'ShieldX stored the activity row for this request.',
      state: 'recorded',
    },
    {
      key: 'incident',
      title: 'Incident linked',
      source: 'ShieldX',
      timestamp: formatFullTimestamp(detail.incidentLinkedAt, timezone),
      timestampNote: detail.incidentLinkedAt ? 'Linked by ShieldX' : 'Link time not recorded',
      description: detail.incident
        ? `${detail.incident.incidentNumber} · ${detail.incident.title} · ${detail.incident.status}`
        : 'No incident is linked to this request.',
      state: detail.incident ? 'recorded' : 'missing',
    },
  ];
}

function sourceVariant(source: TimelineSource): 'info' | 'violet' | 'muted' {
  if (source === 'Gateway') return 'info';
  if (source === 'ShieldX') return 'violet';
  return 'muted';
}

function ActivityDetail({ detail, timezone }: { detail: ActivityLogDetail; timezone: string }) {
  const steps = buildTimeline(detail, timezone);
  const event = detail.securityEvent;

  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Activity className="h-3.5 w-3.5" />
            Request timeline
          </h3>
        </div>
        <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
          <span className="font-medium text-sky-300">Gateway</span> timestamps come from the
          connected source. <span className="font-medium text-violet-300">ShieldX</span>{' '}
          timestamps record ingestion and linking inside ShieldX. Missing times are never
          estimated.
        </p>
        <ol className="mt-4 space-y-4 border-l border-border/70 pl-5">
          {steps.map((step) => (
            <li key={step.key} className="relative">
              <span className="absolute -left-[27px] top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-border bg-sidebar">
                {step.state === 'recorded' ? (
                  <CircleCheck className="h-3 w-3 text-emerald-300" />
                ) : (
                  <CircleDashed className="h-3 w-3 text-muted-foreground" />
                )}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-medium text-slate-200">{step.title}</p>
                <Badge variant={sourceVariant(step.source)}>{step.source}</Badge>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-slate-300">
                {step.timestamp ?? 'Time not recorded'}
                {step.timestamp && step.timestampNote ? (
                  <span className="ml-1 font-sans text-[10px] text-muted-foreground">
                    ({step.timestampNote})
                  </span>
                ) : null}
              </p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <DetailSection title="Request information" icon={Globe2}>
        <DetailGrid
          rows={[
            ['Request ID', detail.requestId || 'Not available'],
            ['Event ID', detail.eventId ?? metadataValue(detail.metadata, 'eventId') ?? 'Not available'],
            ['HTTP method', detail.method ? detail.method.toUpperCase() : 'Not available'],
            ['Request path', detail.path || 'Not available'],
            ['Source IP', detail.sourceIp || 'Not available'],
            ['Gateway event time', formatFullTimestamp(detail.occurredAt, timezone) ?? 'Not available'],
            ['Request time', formatFullTimestamp(detail.requestAt, timezone) ?? 'Not available'],
            ['Website', websiteLabel(detail)],
          ]}
        />
      </DetailSection>

      <DetailSection title="Response information" icon={Server}>
        <DetailGrid
          rows={[
            ['Status code', detail.statusCode === null ? 'Not available' : String(detail.statusCode)],
            ['Response time', formatFullTimestamp(detail.responseAt, timezone) ?? 'Not available'],
            ['Duration', formatDuration(detail.durationMs)],
            ['Responding service', detail.respondingService || 'Not available'],
          ]}
        />
      </DetailSection>

      <DetailSection title="Security decision" icon={ShieldCheck}>
        <DetailGrid
          rows={[
            ['Reported action', actionLabel[detail.action]],
            ['Action reason', detail.actionReason || 'Not available'],
            ['Rule ID', detail.ruleId || 'Not available'],
            ['Severity', detail.severity ? severityLabel[detail.severity] : 'Not available'],
            ['Data source', detail.dataSource || 'Not available'],
          ]}
        />
        <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-5 text-amber-200/90">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {detail.action === 'UNKNOWN'
              ? 'The source did not report an action for this request. ShieldX does not infer blocked or allowed from the status code.'
              : 'The reported action comes from the connected source. ShieldX does not derive it from the response status.'}
          </span>
        </div>
      </DetailSection>

      <DetailSection title="Event metadata" icon={ScrollText}>
        <DetailGrid
          rows={[
            ['Gateway ID', metadataValue(detail.metadata, 'gatewayId') ?? 'Not available'],
            ['Category', metadataValue(detail.metadata, 'category') ?? 'Not available'],
            ['Rule ID', metadataValue(detail.metadata, 'ruleId') ?? detail.ruleId ?? 'Not available'],
            ['ShieldX ingestion time', formatFullTimestamp(detail.createdAt, timezone) ?? 'Not available'],
          ]}
        />
        <MetadataBlock label="Activity metadata" value={metadataJson(detail.metadata)} />
        {event ? (
          <MetadataBlock label="Security event metadata" value={metadataJson(event.metadata)} />
        ) : null}
      </DetailSection>

      <DetailSection title="Related security event" icon={ShieldCheck}>
        {event ? (
          <>
            <DetailGrid
              rows={[
                ['Event ID', event.eventId],
                ['Gateway ID', event.gatewayId],
                ['Category', event.category],
                ['Occurred at', formatFullTimestamp(event.occurredAt, timezone) ?? 'Not available'],
                ['Received at', formatFullTimestamp(event.receivedAt, timezone) ?? 'Not available'],
                ['Request', requestTarget(event)],
                ['Status code', String(event.statusCode)],
                ['Source IP', event.sourceIp],
                ['Rule ID', event.ruleId],
                ['Severity', severityLabel[event.severity]],
                ['Stored action', event.action],
              ]}
            />
            <Link
              to="/events"
              className="mt-2 inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
            >
              Open Security Events
              <ChevronRight className="h-3 w-3" />
            </Link>
          </>
        ) : (
          <p className="rounded-lg border border-dashed border-border/70 bg-muted/10 px-3 py-3 text-[11px] leading-5 text-muted-foreground">
            No matching security event is stored for this request.
          </p>
        )}
      </DetailSection>

      <DetailSection title="Related incident" icon={Link2}>
        {detail.incident ? (
          <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
            <Link
              to={`/incidents/${detail.incident.id}`}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-primary hover:underline"
            >
              {detail.incident.incidentNumber} · {detail.incident.title}
              <ExternalLink className="h-3 w-3" />
            </Link>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Status {detail.incident.status} ·{' '}
              {detail.incidentLinkedAt
                ? `linked ${formatFullTimestamp(detail.incidentLinkedAt, timezone)}`
                : 'link time not recorded'}
            </p>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border/70 bg-muted/10 px-3 py-3 text-[11px] leading-5 text-muted-foreground">
            No incident is linked to this request.
          </p>
        )}
      </DetailSection>
    </div>
  );
}

function websiteLabel(detail: ActivityLogDetail): string {
  if (!detail.website) return 'Not available';
  return detail.website.domain
    ? `${detail.website.name} · ${detail.website.domain}`
    : detail.website.name;
}

function DetailSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Activity;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
        <Icon className="h-3.5 w-3.5" />
        {title}
      </h3>
      {children}
    </section>
  );
}

function DetailGrid({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 break-words font-mono text-[11px] text-slate-200">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function MetadataBlock({ label, value }: { label: string; value: string }) {
  return (
    <details className="rounded-lg border border-border/60 bg-muted/20">
      <summary className="cursor-pointer px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </summary>
      <pre className="max-h-56 overflow-auto border-t border-border/60 px-3 py-2 font-mono text-[10px] leading-5 text-slate-300">
        {value}
      </pre>
    </details>
  );
}
