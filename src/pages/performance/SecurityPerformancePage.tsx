import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Gauge,
  Globe2,
  Lightbulb,
  RefreshCw,
  ServerCog,
  Timer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { PerformanceTimelineChart } from '@/components/charts/PerformanceTimelineChart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import { formatDateTime, formatNumber } from '@/lib/utils';
import { fetchGatewayHealth } from '@/services/api/gateways';
import {
  fetchPerformanceBreakdown,
  fetchPerformanceComparison,
  fetchPerformanceGateways,
  fetchPerformanceInsights,
  fetchPerformanceOverview,
  fetchPerformanceTimeline,
  fetchPerformanceWebsites,
  fetchSlowRequests,
  type ComparisonFilters,
  type PerformanceChange,
  type PerformanceFilters,
  type PerformanceInsights,
  type PerformanceMetricSummary,
  type PerformanceRangeKey,
  type SlowRequestFilters,
} from '@/services/api/performance';
import { fetchWebsites } from '@/services/api/websites';

const RANGE_OPTIONS: Array<{ value: PerformanceRangeKey; label: string }> = [
  { value: '1h', label: 'Last hour' },
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom range' },
];

const SLOW_PAGE_SIZE = 10;

type TimelineMode = 'latency' | 'volume' | 'errors' | 'gateway';
type CompareMode = 'previous' | 'website' | 'gateway';

function toLocalInput(value: Date): string {
  const pad = (input: number) => String(input).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(
    value.getHours(),
  )}:${pad(value.getMinutes())}`;
}

function toIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function toActivityRange(range: PerformanceRangeKey | undefined): string {
  // The Activity Logs screen only understands presets; pick the closest
  // superset so the linked request stays visible.
  if (range === '7d') return '7d';
  if (range === '30d' || range === 'custom') return '30d';
  return '24h';
}

function fmtMs(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `${value.toFixed(1)} ms`;
}

function fmtRate(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `${(value * 100).toFixed(2)}%`;
}

function statusVariant(status: number | null | undefined) {
  if (status === null || status === undefined) return 'muted' as const;
  if (status >= 500) return 'destructive' as const;
  if (status >= 400) return 'warning' as const;
  return 'default' as const;
}

function ChangeBadge({
  change,
  higherIsWorse = true,
  label = 'change',
}: {
  change: PerformanceChange;
  higherIsWorse?: boolean;
  label?: string;
}) {
  if (!change.available || change.percent === null) {
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"
        title={change.reason ?? 'Insufficient data for a percentage change.'}
      >
        <AlertTriangle className="h-3 w-3" />
        Insufficient data
      </span>
    );
  }
  const positive = change.percent === 0 ? null : change.percent > 0;
  const good = positive === null ? null : higherIsWorse ? !positive : positive;
  const tone = good === null ? 'text-slate-300' : good ? 'text-emerald-300' : 'text-rose-300';
  const Icon = change.percent >= 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${tone}`}>
      <Icon className="h-3 w-3" />
      {change.percent >= 0 ? '+' : ''}
      {change.percent.toFixed(1)}% {label}
    </span>
  );
}

function MetricComparison({
  title,
  current,
  comparison,
  format,
  change,
  higherIsWorse = true,
}: {
  title: string;
  current: number | null;
  comparison: number | null;
  format: (value: number | null) => string;
  change: PerformanceChange;
  higherIsWorse?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      <div className="mt-1.5 flex items-baseline justify-between gap-2">
        <span className="text-lg font-semibold text-white">{format(current)}</span>
        <span className="text-[11px] text-muted-foreground">vs {format(comparison)}</span>
      </div>
      <div className="mt-2">
        <ChangeBadge change={change} higherIsWorse={higherIsWorse} />
      </div>
    </div>
  );
}

function SummaryCell({ summary }: { summary: PerformanceMetricSummary }) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs text-slate-200">{formatNumber(summary.requests)} requests</p>
      <p className="text-[10px] text-muted-foreground">
        {summary.measuredDuration} measured
        {summary.coverage !== null ? ` · ${(summary.coverage * 100).toFixed(1)}% coverage` : ''}
      </p>
    </div>
  );
}

function NotMeasured({ reason }: { reason?: string }) {
  return (
    <span className="text-[11px] text-muted-foreground" title={reason}>
      Not measured
    </span>
  );
}

export function SecurityPerformancePage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;

  const initialTo = useMemo(() => new Date(), []);
  const initialFrom = useMemo(
    () => new Date(initialTo.getTime() - 24 * 60 * 60 * 1000),
    [initialTo],
  );

  const [range, setRange] = useState<PerformanceRangeKey>('24h');
  const [customFrom, setCustomFrom] = useState(() => toLocalInput(initialFrom));
  const [customTo, setCustomTo] = useState(() => toLocalInput(initialTo));
  const [websiteId, setWebsiteId] = useState('all');
  const [gatewayId, setGatewayId] = useState('all');
  const [timelineMode, setTimelineMode] = useState<TimelineMode>('latency');
  const [compareMode, setCompareMode] = useState<CompareMode>('previous');
  const [compareWebsiteId, setCompareWebsiteId] = useState('');
  const [compareGatewayId, setCompareGatewayId] = useState('');
  const [slowThresholdInput, setSlowThresholdInput] = useState('');
  const [slowThreshold, setSlowThreshold] = useState<number | undefined>(undefined);
  const [slowPage, setSlowPage] = useState(0);

  const customInvalid =
    range === 'custom' &&
    (!toIso(customFrom) || !toIso(customTo) || toIso(customFrom)! > toIso(customTo)!);

  const filters = useMemo<PerformanceFilters | null>(() => {
    if (range === 'custom' && customInvalid) return null;
    return {
      range,
      from: range === 'custom' ? toIso(customFrom) : undefined,
      to: range === 'custom' ? toIso(customTo) : undefined,
      websiteId: websiteId === 'all' ? undefined : websiteId,
      gatewayId: gatewayId === 'all' ? undefined : gatewayId,
    };
  }, [range, customFrom, customTo, customInvalid, websiteId, gatewayId]);

  const filterKey = filters
    ? `${filters.range}:${filters.from ?? ''}:${filters.to ?? ''}:${filters.websiteId ?? ''}:${
        filters.gatewayId ?? ''
      }`
    : null;

  const websitesResource = useApiResource(
    organizationId ? `performance:websites-list:${organizationId}` : null,
    (signal) => fetchWebsites(organizationId!, { limit: 200 }, signal),
  );
  const gatewayListResource = useApiResource(
    organizationId ? `performance:gateway-list:${organizationId}` : null,
    (signal) => fetchGatewayHealth(organizationId!, { limit: 200 }, signal),
  );

  const overview = useApiResource(
    organizationId && filterKey ? `performance:overview:${organizationId}:${filterKey}` : null,
    (signal) => fetchPerformanceOverview(organizationId!, filters!, signal),
  );
  const timeline = useApiResource(
    organizationId && filterKey ? `performance:timeline:${organizationId}:${filterKey}` : null,
    (signal) => fetchPerformanceTimeline(organizationId!, filters!, signal),
  );
  const gateways = useApiResource(
    organizationId && filterKey ? `performance:gateways:${organizationId}:${filterKey}` : null,
    (signal) => fetchPerformanceGateways(organizationId!, filters!, signal),
  );
  const websitePerformance = useApiResource(
    organizationId && filterKey ? `performance:site-perf:${organizationId}:${filterKey}` : null,
    (signal) => fetchPerformanceWebsites(organizationId!, filters!, signal),
  );
  const breakdown = useApiResource(
    organizationId && filterKey ? `performance:breakdown:${organizationId}:${filterKey}` : null,
    (signal) => fetchPerformanceBreakdown(organizationId!, filters!, signal),
  );

  const slowFilters = useMemo<SlowRequestFilters | null>(() => {
    if (!filters) return null;
    return {
      ...filters,
      limit: SLOW_PAGE_SIZE,
      offset: slowPage * SLOW_PAGE_SIZE,
      minDurationMs: slowThreshold,
    };
  }, [filters, slowPage, slowThreshold]);

  const slowRequests = useApiResource(
    organizationId && slowFilters
      ? `performance:slow:${organizationId}:${slowFilters.range}:${slowFilters.from ?? ''}:${
          slowFilters.to ?? ''
        }:${slowFilters.websiteId ?? ''}:${slowFilters.gatewayId ?? ''}:${
          slowFilters.minDurationMs ?? ''
        }:${slowPage}`
      : null,
    (signal) => fetchSlowRequests(organizationId!, slowFilters!, signal),
  );

  const comparisonFilters = useMemo<ComparisonFilters | null>(() => {
    if (!filters) return null;
    if (compareMode === 'previous') return filters;
    if (!overview.data) return null;
    const target = compareMode === 'website' ? compareWebsiteId : compareGatewayId;
    if (!target) return null;
    return {
      ...filters,
      compareFrom: overview.data.range.from,
      compareTo: overview.data.range.to,
      compareWebsiteId: compareMode === 'website' ? target : undefined,
      compareGatewayId: compareMode === 'gateway' ? target : undefined,
    };
  }, [filters, compareMode, compareWebsiteId, compareGatewayId, overview.data]);

  const comparisonKey = comparisonFilters
    ? `${comparisonFilters.range}:${comparisonFilters.from ?? ''}:${
        comparisonFilters.to ?? ''
      }:${comparisonFilters.websiteId ?? ''}:${comparisonFilters.gatewayId ?? ''}:${
        comparisonFilters.compareFrom ?? ''
      }:${comparisonFilters.compareTo ?? ''}:${comparisonFilters.compareWebsiteId ?? ''}:${
        comparisonFilters.compareGatewayId ?? ''
      }`
    : null;

  const comparison = useApiResource(
    organizationId && comparisonKey
      ? `performance:comparison:${organizationId}:${comparisonKey}`
      : null,
    (signal) => fetchPerformanceComparison(organizationId!, comparisonFilters!, signal),
  );
  const insights = useApiResource(
    organizationId && comparisonKey
      ? `performance:insights:${organizationId}:${comparisonKey}`
      : null,
    (signal) => fetchPerformanceInsights(organizationId!, comparisonFilters!, signal),
  );

  const gatewayOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const item of gatewayListResource.data?.items ?? []) ids.add(item.gatewayId);
    for (const item of gateways.data?.items ?? []) ids.add(item.gatewayId);
    return [...ids].sort();
  }, [gatewayListResource.data, gateways.data]);

  const refreshAll = () => {
    websitesResource.refresh();
    gatewayListResource.refresh();
    overview.refresh();
    timeline.refresh();
    gateways.refresh();
    websitePerformance.refresh();
    breakdown.refresh();
    slowRequests.refresh();
    comparison.refresh();
    insights.refresh();
  };

  const summary = overview.data;
  const coverage = summary?.totals.coverage ?? null;
  const hasActivity = (summary?.totals.requests ?? 0) > 0;
  const chartPoints = timeline.data?.points ?? [];
  const slowTotal = slowRequests.data?.total ?? 0;
  const slowMaxPage = Math.max(Math.ceil(slowTotal / SLOW_PAGE_SIZE), 1);
  const breakdownBuckets = breakdown.data?.durationBuckets ?? [];
  const breakdownMax = breakdownBuckets.reduce((max, bucket) => Math.max(max, bucket.count), 0);
  const insightList = insights.data?.insights ?? [];

  const timelineTabs: Array<{ value: TimelineMode; label: string }> = [
    { value: 'latency', label: 'Latency' },
    { value: 'volume', label: 'Volume' },
    { value: 'errors', label: 'Error rate' },
    { value: 'gateway', label: 'Gateway duration' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Performance"
        description="Measured request latency, gateway activity and slow requests from stored ShieldX telemetry. Gateway processing and upstream timings are reported as not measured rather than estimated."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={refreshAll}>
              <RefreshCw className="mr-2 h-3.5 w-3.5" />
              Refresh
            </Button>
          </>
        }
        meta={<Badge variant="info">Read-only telemetry</Badge>}
      />

      <Card>
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Time range
              </label>
              <Select
                value={range}
                onValueChange={(value) => setRange(value as PerformanceRangeKey)}
              >
                <SelectTrigger className="h-9 w-[170px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RANGE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {range === 'custom' ? (
              <>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    From
                  </label>
                  <Input
                    type="datetime-local"
                    value={customFrom}
                    onChange={(event) => setCustomFrom(event.target.value)}
                    className="h-9 w-[200px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    To
                  </label>
                  <Input
                    type="datetime-local"
                    value={customTo}
                    onChange={(event) => setCustomTo(event.target.value)}
                    className="h-9 w-[200px]"
                  />
                </div>
              </>
            ) : null}

            <div className="space-y-1">
              <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Website
              </label>
              <Select value={websiteId} onValueChange={setWebsiteId}>
                <SelectTrigger className="h-9 w-[200px]">
                  <SelectValue placeholder="All websites" />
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
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Gateway
              </label>
              <Select value={gatewayId} onValueChange={setGatewayId}>
                <SelectTrigger className="h-9 w-[190px]">
                  <SelectValue placeholder="All gateways" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All gateways</SelectItem>
                  {gatewayOptions.map((id) => (
                    <SelectItem key={id} value={id}>
                      {id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {websiteId !== 'all' || gatewayId !== 'all' ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setWebsiteId('all');
                  setGatewayId('all');
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>

          {customInvalid ? (
            <p className="text-xs text-amber-300">
              Select a valid custom range. The start must be before the end.
            </p>
          ) : null}

          {summary ? (
            <p className="text-[11px] text-muted-foreground">
              Showing {formatDateTime(summary.range.from)} → {formatDateTime(summary.range.to)} ·{' '}
              {formatNumber(summary.totals.requests)} observed requests
              {coverage !== null ? ` · ${(coverage * 100).toFixed(1)}% duration coverage` : ''}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <DataState
        loading={overview.loading && !overview.data}
        error={overview.error}
        onRetry={overview.refresh}
      >
        {!summary ? (
          <EmptyState
            icon={Timer}
            title="Select a performance window"
            description="Choose a valid time range to load measured performance telemetry."
          />
        ) : (
          <div className="space-y-6">
            <div className="rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-3.5 py-2.5 text-[11px] leading-5 text-sky-200">
              <span className="font-medium">Measurement boundary: </span>
              total request duration is measured from stored activity telemetry. Gateway processing
              time and upstream/application time are <span className="font-medium">not stored</span>
              , so they are never estimated from the total and no gateway overhead is inferred.
            </div>

            {!hasActivity ? (
              <EmptyState
                icon={Activity}
                title="No activity in this window"
                description="No stored activity records match the selected time range and filters. Charts and comparisons stay empty rather than showing synthetic values."
              />
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Observed requests"
                value={formatNumber(summary.totals.requests)}
                icon={Activity}
                tone="sky"
                hint={`${formatNumber(summary.totals.measuredDuration)} with a measured duration`}
              />
              <StatCard
                label="Average response"
                value={fmtMs(summary.latency.totalRequest.avgMs)}
                icon={Clock3}
                tone="emerald"
                hint="Total request duration"
              />
              <StatCard
                label="P95 latency"
                value={fmtMs(summary.latency.totalRequest.p95Ms)}
                icon={Gauge}
                tone="violet"
                hint={`P50 ${fmtMs(summary.latency.totalRequest.p50Ms)} · P99 ${fmtMs(
                  summary.latency.totalRequest.p99Ms,
                )}`}
              />
              <StatCard
                label="HTTP 5xx rate"
                value={fmtRate(summary.errors.gatewayErrorRate)}
                icon={AlertTriangle}
                tone={summary.errors.gatewayErrorRate ? 'rose' : 'slate'}
                hint={`${formatNumber(summary.errors.gatewayErrors)} of ${formatNumber(
                  summary.totals.requests,
                )} requests`}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Gateway processing"
                value="Not measured"
                icon={ServerCog}
                tone="slate"
                hint={summary.latency.gatewayProcessing.reason}
              />
              <StatCard
                label="Upstream response"
                value="Not measured"
                icon={Globe2}
                tone="slate"
                hint={summary.latency.upstreamResponse.reason}
              />
              <StatCard
                label="Duration coverage"
                value={coverage === null ? '—' : `${(coverage * 100).toFixed(1)}%`}
                icon={CheckCircle2}
                tone="slate"
                hint={`${formatNumber(summary.totals.unmeasuredDuration)} requests without duration`}
              />
              <StatCard
                label="Latest observation"
                value={summary.totals.lastSeenAt ? formatDateTime(summary.totals.lastSeenAt) : '—'}
                icon={Timer}
                tone="slate"
                hint="Most recent request in this window"
              />
            </div>

            <Card>
              <CardHeader className="flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle>Performance timeline</CardTitle>
                  <CardDescription>
                    {timeline.data?.bucket === 'minute'
                      ? 'Minute buckets'
                      : timeline.data?.bucket === 'hour'
                        ? 'Hourly buckets'
                        : timeline.data?.bucket === 'day'
                          ? 'Daily buckets'
                          : 'Weekly buckets'}{' '}
                    · measured activity only
                  </CardDescription>
                </div>
                <Tabs
                  value={timelineMode}
                  onValueChange={(value) => setTimelineMode(value as TimelineMode)}
                >
                  <TabsList>
                    {timelineTabs.map((tab) => (
                      <TabsTrigger key={tab.value} value={tab.value}>
                        {tab.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </CardHeader>
              <CardContent>
                <DataState
                  loading={timeline.loading && !timeline.data}
                  error={timeline.error}
                  onRetry={timeline.refresh}
                  skeleton={<div className="h-[280px] rounded-lg bg-muted/20" />}
                >
                  {timelineMode === 'gateway' ? (
                    <EmptyState
                      compact
                      icon={ServerCog}
                      title="Gateway processing time is not measured"
                      description="Stored telemetry does not contain a gateway processing timestamp or duration. This chart intentionally stays empty instead of deriving a value from total request duration."
                    />
                  ) : (
                    <PerformanceTimelineChart
                      data={chartPoints}
                      mode={timelineMode}
                      bucket={timeline.data?.bucket ?? 'hour'}
                      height={300}
                    />
                  )}
                </DataState>
              </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Request duration breakdown</CardTitle>
                  <CardDescription>
                    Only total request duration is measured. Stages are not additive.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <DataState
                    loading={breakdown.loading && !breakdown.data}
                    error={breakdown.error}
                    onRetry={breakdown.refresh}
                    skeleton={<div className="h-[220px] rounded-lg bg-muted/20" />}
                  >
                    <div className="space-y-2">
                      {(breakdown.data?.stages ?? []).map((stage) => (
                        <div
                          key={stage.key}
                          className="flex items-start justify-between gap-3 rounded-lg border border-border/70 bg-muted/20 p-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-200">{stage.label}</p>
                            <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                              {stage.note}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            {stage.available ? (
                              <span className="text-sm font-semibold text-white">
                                {fmtMs(stage.avgMs)}
                              </span>
                            ) : (
                              <Badge variant="muted">Not measured</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Measured duration distribution
                      </p>
                      {breakdownBuckets.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          No measured request durations in this window.
                        </p>
                      ) : (
                        breakdownBuckets.map((bucket) => (
                          <div key={bucket.label} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-300">{bucket.label}</span>
                              <span className="font-mono text-muted-foreground">
                                {formatNumber(bucket.count)}
                              </span>
                            </div>
                            <Progress
                              value={breakdownMax > 0 ? (bucket.count / breakdownMax) * 100 : 0}
                              className="h-1.5"
                            />
                          </div>
                        ))
                      )}
                    </div>

                    <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-5 text-amber-200">
                      {breakdown.data?.note ??
                        'Stage boundaries are not defined in the stored telemetry, so stages are not additive.'}
                    </p>
                  </DataState>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Period & entity comparison</CardTitle>
                  <CardDescription>
                    Percentage changes appear only when both windows have enough measured data.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Compare against
                      </label>
                      <Select
                        value={compareMode}
                        onValueChange={(value) => setCompareMode(value as CompareMode)}
                      >
                        <SelectTrigger className="h-9 w-[190px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="previous">Previous period</SelectItem>
                          <SelectItem value="website">Another website</SelectItem>
                          <SelectItem value="gateway">Another gateway</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {compareMode === 'website' ? (
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                          Website
                        </label>
                        <Select value={compareWebsiteId} onValueChange={setCompareWebsiteId}>
                          <SelectTrigger className="h-9 w-[190px]">
                            <SelectValue placeholder="Select website" />
                          </SelectTrigger>
                          <SelectContent>
                            {(websitesResource.data?.items ?? []).map((website) => (
                              <SelectItem key={website.id} value={website.id}>
                                {website.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ) : null}

                    {compareMode === 'gateway' ? (
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                          Gateway
                        </label>
                        <Select value={compareGatewayId} onValueChange={setCompareGatewayId}>
                          <SelectTrigger className="h-9 w-[190px]">
                            <SelectValue placeholder="Select gateway" />
                          </SelectTrigger>
                          <SelectContent>
                            {gatewayOptions.map((id) => (
                              <SelectItem key={id} value={id}>
                                {id}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ) : null}
                  </div>

                  <DataState
                    loading={comparison.loading && !comparison.data}
                    error={comparison.error}
                    onRetry={comparison.refresh}
                    skeleton={<div className="h-[220px] rounded-lg bg-muted/20" />}
                  >
                    {!comparison.data ? (
                      <p className="text-xs text-muted-foreground">
                        Select a comparison target to load a second window.
                      </p>
                    ) : (
                      <>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <MetricComparison
                            title="Requests"
                            current={comparison.data.current.requests}
                            comparison={comparison.data.comparison.requests}
                            format={(value) => (value === null ? '—' : formatNumber(value))}
                            change={comparison.data.changes.volume}
                            higherIsWorse={false}
                          />
                          <MetricComparison
                            title="Average latency"
                            current={comparison.data.current.avgMs}
                            comparison={comparison.data.comparison.avgMs}
                            format={fmtMs}
                            change={comparison.data.changes.avgMs}
                          />
                          <MetricComparison
                            title="P95 latency"
                            current={comparison.data.current.p95Ms}
                            comparison={comparison.data.comparison.p95Ms}
                            format={fmtMs}
                            change={comparison.data.changes.p95Ms}
                          />
                          <MetricComparison
                            title="P99 latency"
                            current={comparison.data.current.p99Ms}
                            comparison={comparison.data.comparison.p99Ms}
                            format={fmtMs}
                            change={comparison.data.changes.p99Ms}
                          />
                          <MetricComparison
                            title="HTTP 5xx rate"
                            current={comparison.data.current.gatewayErrorRate}
                            comparison={comparison.data.comparison.gatewayErrorRate}
                            format={fmtRate}
                            change={comparison.data.changes.gatewayErrorRate}
                          />
                        </div>
                        <p className="text-[11px] leading-5 text-muted-foreground">
                          Current window {formatDateTime(comparison.data.currentWindow.from)} →{' '}
                          {formatDateTime(comparison.data.currentWindow.to)} · comparison{' '}
                          {formatDateTime(comparison.data.comparisonWindow.from)} →{' '}
                          {formatDateTime(comparison.data.comparisonWindow.to)}
                        </p>
                        <p className="text-[11px] leading-5 text-muted-foreground">
                          {comparison.data.methodology}
                        </p>
                      </>
                    )}
                  </DataState>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Performance insights</CardTitle>
                <CardDescription>
                  Factual observations from the compared windows. No degradation is attributed to
                  the gateway without a gateway measurement.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DataState
                  loading={insights.loading && !insights.data}
                  error={insights.error}
                  onRetry={insights.refresh}
                  skeleton={<div className="h-[160px] rounded-lg bg-muted/20" />}
                >
                  <InsightList insights={insightList} />
                </DataState>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Website performance</CardTitle>
                <CardDescription>
                  Every registered website is listed. Gateway and upstream durations are not
                  measured, so they are not derived from total request duration.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DataState
                  loading={websitePerformance.loading && !websitePerformance.data}
                  error={websitePerformance.error}
                  onRetry={websitePerformance.refresh}
                  skeleton={<div className="h-[260px] rounded-lg bg-muted/20" />}
                >
                  {(websitePerformance.data?.items ?? []).length === 0 ? (
                    <EmptyState
                      compact
                      title="No websites registered"
                      description="Register a website to see website-level performance telemetry."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Website</TableHead>
                            <TableHead>Requests</TableHead>
                            <TableHead>Avg</TableHead>
                            <TableHead>P95</TableHead>
                            <TableHead>Gateway processing</TableHead>
                            <TableHead>Status mix</TableHead>
                            <TableHead>P95 vs previous</TableHead>
                            <TableHead>Last seen</TableHead>
                            <TableHead />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(websitePerformance.data?.items ?? []).map((item) => (
                            <TableRow key={item.websiteId}>
                              <TableCell>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium text-slate-200">
                                    {item.name}
                                  </p>
                                  <p className="truncate text-[10px] text-muted-foreground">
                                    {item.domain}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>
                                <SummaryCell summary={item.metrics} />
                              </TableCell>
                              <TableCell className="text-xs">{fmtMs(item.metrics.avgMs)}</TableCell>
                              <TableCell className="text-xs">{fmtMs(item.metrics.p95Ms)}</TableCell>
                              <TableCell>
                                <NotMeasured reason={item.gatewayProcessing.reason} />
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap gap-1">
                                  <Badge variant="default">
                                    {formatNumber(item.statusDistribution.success)} 2xx
                                  </Badge>
                                  <Badge variant="warning">
                                    {formatNumber(item.statusDistribution.clientErrors)} 4xx
                                  </Badge>
                                  <Badge variant="destructive">
                                    {formatNumber(item.statusDistribution.serverErrors)} 5xx
                                  </Badge>
                                </div>
                              </TableCell>
                              <TableCell>
                                <ChangeBadge change={item.changes.p95Ms} />
                              </TableCell>
                              <TableCell className="text-[11px] text-muted-foreground">
                                {formatDateTime(item.metrics.lastSeenAt)}
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setWebsiteId(item.websiteId)}
                                >
                                  Inspect
                                  <ArrowRight className="ml-1 h-3 w-3" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </DataState>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Gateway performance</CardTitle>
                <CardDescription>
                  Total request latency is measured. Gateway processing latency is not measured and
                  is shown as unavailable. Ingest failures are a telemetry delivery signal, not
                  request processing errors.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DataState
                  loading={gateways.loading && !gateways.data}
                  error={gateways.error}
                  onRetry={gateways.refresh}
                  skeleton={<div className="h-[260px] rounded-lg bg-muted/20" />}
                >
                  {(gateways.data?.items ?? []).length === 0 ? (
                    <EmptyState
                      compact
                      icon={ServerCog}
                      title="No gateway activity"
                      description="No gateway-attributed requests or verified gateway telemetry rows exist for this window."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Gateway</TableHead>
                            <TableHead>Websites</TableHead>
                            <TableHead>Requests</TableHead>
                            <TableHead>Avg</TableHead>
                            <TableHead>P50</TableHead>
                            <TableHead>P95</TableHead>
                            <TableHead>P99</TableHead>
                            <TableHead>Gateway processing</TableHead>
                            <TableHead>5xx rate</TableHead>
                            <TableHead>Last telemetry</TableHead>
                            <TableHead />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(gateways.data?.items ?? []).map((item) => (
                            <TableRow key={item.gatewayId}>
                              <TableCell>
                                <p className="font-mono text-xs text-slate-200">{item.gatewayId}</p>
                                <p className="mt-0.5 text-[10px] text-muted-foreground">
                                  {item.telemetry.available
                                    ? `${formatNumber(item.telemetry.totalEventsReceived)} events received`
                                    : 'No verified telemetry row'}
                                </p>
                              </TableCell>
                              <TableCell>
                                {item.websites.length === 0 ? (
                                  <span className="text-[11px] text-muted-foreground">
                                    No association
                                  </span>
                                ) : (
                                  <div className="space-y-0.5">
                                    {item.websites.map((website) => (
                                      <p key={website.id} className="text-[11px] text-slate-300">
                                        {website.name}
                                      </p>
                                    ))}
                                  </div>
                                )}
                              </TableCell>
                              <TableCell>
                                <SummaryCell summary={item.metrics} />
                              </TableCell>
                              <TableCell className="text-xs">{fmtMs(item.metrics.avgMs)}</TableCell>
                              <TableCell className="text-xs">{fmtMs(item.metrics.p50Ms)}</TableCell>
                              <TableCell className="text-xs">{fmtMs(item.metrics.p95Ms)}</TableCell>
                              <TableCell className="text-xs">{fmtMs(item.metrics.p99Ms)}</TableCell>
                              <TableCell>
                                <NotMeasured reason={item.gatewayProcessing.reason} />
                              </TableCell>
                              <TableCell className="text-xs">
                                {fmtRate(item.metrics.gatewayErrorRate)}
                              </TableCell>
                              <TableCell className="text-[11px] text-muted-foreground">
                                <p>{formatDateTime(item.telemetry.lastIngestAt)}</p>
                                {item.telemetry.failedIngestAttempts > 0 ? (
                                  <p className="mt-0.5 text-amber-300">
                                    {formatNumber(item.telemetry.failedIngestAttempts)} ingest
                                    failures
                                  </p>
                                ) : null}
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setGatewayId(item.gatewayId)}
                                >
                                  Inspect
                                  <ArrowRight className="ml-1 h-3 w-3" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </DataState>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle>Slow requests</CardTitle>
                  <CardDescription>
                    Highest measured request durations in the selected window. Sensitive request
                    data is never returned.
                  </CardDescription>
                </div>
                <div className="flex items-end gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Min duration (ms)
                    </label>
                    <Input
                      inputMode="numeric"
                      value={slowThresholdInput}
                      onChange={(event) => setSlowThresholdInput(event.target.value)}
                      placeholder="Any"
                      className="h-9 w-[120px]"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const parsed = Number(slowThresholdInput);
                      setSlowThreshold(
                        slowThresholdInput.trim() !== '' && Number.isFinite(parsed) && parsed > 0
                          ? parsed
                          : undefined,
                      );
                      setSlowPage(0);
                    }}
                  >
                    Apply
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <DataState
                  loading={slowRequests.loading && !slowRequests.data}
                  error={slowRequests.error}
                  onRetry={slowRequests.refresh}
                  skeleton={<div className="h-[280px] rounded-lg bg-muted/20" />}
                >
                  {(slowRequests.data?.items ?? []).length === 0 ? (
                    <EmptyState
                      compact
                      icon={Timer}
                      title="No slow measured requests"
                      description={
                        slowRequests.data?.thresholdMs
                          ? `No measured request reached ${formatNumber(
                              slowRequests.data.thresholdMs,
                            )} ms in this window.`
                          : 'No activity records with a measured duration exist in this window.'
                      }
                    />
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Request ID</TableHead>
                              <TableHead>Website</TableHead>
                              <TableHead>Request</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Total</TableHead>
                              <TableHead>Gateway processing</TableHead>
                              <TableHead>Time</TableHead>
                              <TableHead>Responding service</TableHead>
                              <TableHead />
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {(slowRequests.data?.items ?? []).map((item) => (
                              <TableRow key={item.id}>
                                <TableCell>
                                  <p className="font-mono text-[11px] text-slate-200">
                                    {item.requestId || item.id}
                                  </p>
                                  {item.gatewayId ? (
                                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                                      {item.gatewayId}
                                    </p>
                                  ) : null}
                                </TableCell>
                                <TableCell>
                                  {item.website ? (
                                    <div className="min-w-0">
                                      <p className="truncate text-xs text-slate-200">
                                        {item.website.name}
                                      </p>
                                      <p className="truncate text-[10px] text-muted-foreground">
                                        {item.website.domain}
                                      </p>
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-muted-foreground">
                                      Unassigned
                                    </span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1.5">
                                    <Badge variant="muted">{item.method || '—'}</Badge>
                                    <span className="max-w-[220px] truncate font-mono text-[11px] text-slate-300">
                                      {item.path || '/'}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Badge variant={statusVariant(item.statusCode)}>
                                    {item.statusCode ?? '—'}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-xs font-medium text-white">
                                  {fmtMs(item.durationMs)}
                                </TableCell>
                                <TableCell>
                                  <NotMeasured reason="No separate gateway processing duration is stored." />
                                </TableCell>
                                <TableCell className="text-[11px] text-muted-foreground">
                                  {formatDateTime(item.requestAt)}
                                </TableCell>
                                <TableCell className="text-[11px] text-muted-foreground">
                                  {item.respondingService ?? '—'}
                                </TableCell>
                                <TableCell>
                                  <Button asChild variant="ghost" size="sm">
                                    <Link
                                      to={`/activity-logs?search=${encodeURIComponent(
                                        item.requestId || item.id,
                                      )}${
                                        item.websiteId
                                          ? `&websiteId=${encodeURIComponent(item.websiteId)}`
                                          : ''
                                      }${filters ? `&range=${toActivityRange(filters.range)}` : ''}`}
                                    >
                                      Activity log
                                      <ExternalLink className="ml-1 h-3 w-3" />
                                    </Link>
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span>
                          {formatNumber(slowRequests.data?.total ?? 0)} measured requests
                          {slowRequests.data?.thresholdMs
                            ? ` at or above ${formatNumber(slowRequests.data.thresholdMs)} ms`
                            : ''}
                        </span>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={slowPage === 0}
                            onClick={() => setSlowPage((page) => Math.max(page - 1, 0))}
                          >
                            Previous
                          </Button>
                          <span>
                            Page {slowPage + 1} of {slowMaxPage}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={slowPage + 1 >= slowMaxPage}
                            onClick={() => setSlowPage((page) => page + 1)}
                          >
                            Next
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </DataState>
              </CardContent>
            </Card>
          </div>
        )}
      </DataState>
    </div>
  );
}

function InsightList({ insights }: { insights: PerformanceInsights['insights'] }) {
  if (insights.length === 0) {
    return (
      <EmptyState
        compact
        icon={Lightbulb}
        title="No insights yet"
        description="Insights appear when the selected windows contain measured telemetry to compare."
      />
    );
  }

  return (
    <ul className="space-y-2">
      {insights.map((insight, index) => {
        const tone =
          insight.severity === 'warning'
            ? 'border-amber-400/25 bg-amber-400/[0.06]'
            : insight.severity === 'positive'
              ? 'border-emerald-400/25 bg-emerald-400/[0.06]'
              : 'border-border/70 bg-muted/20';
        const Icon =
          insight.severity === 'warning'
            ? AlertTriangle
            : insight.severity === 'positive'
              ? CheckCircle2
              : Lightbulb;
        return (
          <li
            key={`${insight.title}-${index}`}
            className={`flex gap-3 rounded-lg border px-3 py-2.5 ${tone}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-200">{insight.title}</p>
              <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">{insight.detail}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
