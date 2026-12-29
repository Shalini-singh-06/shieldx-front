import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Clock3,
  Globe2,
  HeartPulse,
  RefreshCw,
  Search,
  ServerCog,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import {
  fetchGatewayDetail,
  fetchGatewayHealth,
  type GatewayHealthListResponse,
  type GatewayHealthRow,
  type GatewayHealthStatus,
  type GatewayHealthDetailResponse,
} from '@/services/api/gateways';
import {
  formatSignalAge,
  gatewayStatusLabel,
  gatewayStatusVariant,
  gatewaysNeedingAttention,
  telemetryStatusMessage,
  totalGateways,
} from '@/lib/gatewayHealth';
import { formatDateTime, formatNumber } from '@/lib/utils';

const STATUS_FILTERS: Array<{ value: 'ALL' | GatewayHealthStatus; label: string }> = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'HEALTHY', label: 'Healthy' },
  { value: 'DELAYED', label: 'Delayed' },
  { value: 'OFFLINE', label: 'Offline' },
  { value: 'UNKNOWN', label: 'Unknown' },
];

function timeOrNotRecorded(value: string | null | undefined): string {
  return value ? formatDateTime(value) : 'Not recorded';
}

export function GatewayHealthPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;

  const [statusFilter, setStatusFilter] = useState<'ALL' | GatewayHealthStatus>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(null);

  const query = useMemo(
    () => ({
      status: statusFilter === 'ALL' ? undefined : statusFilter,
      search: search || undefined,
    }),
    [statusFilter, search],
  );

  const list = useApiResource<GatewayHealthListResponse>(
    organizationId
      ? `${organizationId}:gateway-health:${statusFilter}:${search}`
      : null,
    (signal) =>
      fetchGatewayHealth(organizationId as string, { ...query, limit: 200 }, signal),
  );

  const detail = useApiResource<GatewayHealthDetailResponse>(
    organizationId && selectedGatewayId
      ? `${organizationId}:gateway-health:detail:${selectedGatewayId}`
      : null,
    (signal) => fetchGatewayDetail(organizationId as string, selectedGatewayId as string, signal),
  );

  const data = list.data;
  const summary = data?.summary;
  const selected =
    detail.data?.gateway ??
    data?.items.find((item) => item.gatewayId === selectedGatewayId) ??
    null;

  function applySearch() {
    setSearch(searchInput.trim());
  }

  function refresh() {
    list.refresh();
    if (selectedGatewayId) detail.refresh();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gateway Health"
        description="Whether your gateways are actually reporting. Status comes from a verified heartbeat or an accepted ingest batch, never from old event records."
        meta={<Badge variant="outline">Telemetry monitoring</Badge>}
        actions={
          <Button variant="outline" size="sm" onClick={refresh} disabled={list.loading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${list.loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      <DataState loading={list.loading && !data} error={list.error} onRetry={list.refresh}>
        {data ? (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Healthy"
                value={formatNumber(data.summary.HEALTHY)}
                icon={HeartPulse}
                tone="emerald"
                hint={`Verified signal within ${formatSignalAge(0).replace('0s ago', '')}${data.thresholds.healthyWithinSeconds}s.`}
              />
              <StatCard
                label="Delayed"
                value={formatNumber(data.summary.DELAYED)}
                icon={Clock3}
                tone="amber"
                hint={`Signal older than ${data.thresholds.healthyWithinSeconds}s but within ${data.thresholds.delayedWithinSeconds}s.`}
              />
              <StatCard
                label="Offline"
                value={formatNumber(data.summary.OFFLINE)}
                icon={WifiOff}
                tone="rose"
                hint={`No verified signal for more than ${data.thresholds.delayedWithinSeconds}s.`}
              />
              <StatCard
                label="Unknown"
                value={formatNumber(data.summary.UNKNOWN)}
                icon={ServerCog}
                tone="slate"
                hint="Never sent a verified heartbeat or accepted batch. Not treated as healthy."
              />
            </div>

            {data.summary.UNKNOWN > 0 ? (
              <div className="flex items-start gap-3 rounded-xl border border-sky-400/25 bg-sky-400/[0.06] p-4">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                <p className="text-xs leading-5 text-sky-100/85">
                  {data.summary.UNKNOWN === 1
                    ? 'One gateway has'
                    : `${data.summary.UNKNOWN} gateways have`}{' '}
                  no verified signal yet. They appear here because events were recorded in the
                  past, but past traffic is not proof the gateway is currently reporting.
                </p>
              </div>
            ) : null}

            <Card>
              <CardHeader className="flex-row flex-wrap items-end justify-between gap-3 pb-3">
                <div>
                  <CardTitle className="text-base">Connected gateways</CardTitle>
                  <CardDescription>
                    {formatNumber(totalGateways(data.summary))} gateway
                    {totalGateways(data.summary) === 1 ? '' : 's'} known to this organization ·{' '}
                    {gatewaysNeedingAttention(data.summary)} need attention · generated{' '}
                    {formatDateTime(data.generatedAt)}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="gateway-status-filter" className="sr-only">
                      Filter by status
                    </label>
                    <Select
                      value={statusFilter}
                      onValueChange={(value) =>
                        setStatusFilter(value as 'ALL' | GatewayHealthStatus)
                      }
                    >
                      <SelectTrigger id="gateway-status-filter" className="h-9 w-[150px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_FILTERS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Input
                      value={searchInput}
                      onChange={(event) => setSearchInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') applySearch();
                      }}
                      placeholder="Search gateway ID"
                      className="h-9 w-[200px]"
                      aria-label="Search gateway ID"
                    />
                    <Button variant="outline" size="sm" onClick={applySearch}>
                      <Search className="mr-1.5 h-3.5 w-3.5" />
                      Search
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {data.items.length === 0 ? (
                  <div className="px-6 pb-6">
                    <EmptyState
                      compact
                      icon={ServerCog}
                      title="No gateways match this view"
                      description={
                        totalGateways(data.summary) === 0
                          ? 'No gateway has reported to this organization yet. Connect a gateway to start receiving telemetry.'
                          : 'Adjust the status filter or search term to see other gateways.'
                      }
                    />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Gateway</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Last verified signal</TableHead>
                        <TableHead>Last event</TableHead>
                        <TableHead className="text-right">Events received</TableHead>
                        <TableHead>Websites</TableHead>
                        <TableHead className="text-right">Alerts</TableHead>
                        <TableHead className="text-right">Detail</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.items.map((row) => (
                        <TableRow
                          key={row.id}
                          className="cursor-pointer"
                          onClick={() => setSelectedGatewayId(row.gatewayId)}
                        >
                          <TableCell>
                            <div className="font-mono text-xs text-slate-200">{row.gatewayId}</div>
                            <div className="text-[10px] text-muted-foreground">
                              First seen {timeOrNotRecorded(row.firstSeenAt)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={gatewayStatusVariant(row.status)}>
                              {gatewayStatusLabel(row.status)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs text-slate-200">
                              {formatSignalAge(row.lastSignalAgeSeconds)}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              {row.lastSignalAt
                                ? formatDateTime(row.lastSignalAt)
                                : 'Heartbeat or ingest required'}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs text-slate-200">
                              {timeOrNotRecorded(row.lastEventAt)}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              Received by ShieldX
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-xs text-slate-200">
                            {formatNumber(row.totalEventsReceived)}
                          </TableCell>
                          <TableCell>
                            {row.websites.length === 0 ? (
                              <span className="text-[11px] text-muted-foreground">
                                Not associated
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {row.websites.slice(0, 2).map((website) => (
                                  <Badge key={website.id} variant="muted">
                                    {website.name}
                                  </Badge>
                                ))}
                                {row.websites.length > 2 ? (
                                  <Badge variant="outline">+{row.websites.length - 2}</Badge>
                                ) : null}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {row.alerts.length === 0 ? (
                              <span className="text-[11px] text-muted-foreground">None</span>
                            ) : (
                              <Badge
                                variant={
                                  row.alerts.some((alert) => alert.severity === 'critical')
                                    ? 'destructive'
                                    : 'warning'
                                }
                              >
                                {row.alerts.length}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelectedGatewayId(row.gatewayId);
                              }}
                            >
                              View
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <p className="text-[10px] leading-4 text-muted-foreground">
              Healthy: verified signal within {data.thresholds.healthyWithinSeconds}s · Delayed:
              within {data.thresholds.delayedWithinSeconds}s · Offline: no verified signal beyond
              that. A website with no traffic is not treated as broken, and no events does not mean
              a website is secure.
            </p>
          </div>
        ) : null}
      </DataState>

      <Dialog
        open={Boolean(selectedGatewayId)}
        onOpenChange={(open) => {
          if (!open) setSelectedGatewayId(null);
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <ServerCog className="h-4 w-4 text-sky-300" />
              <span className="font-mono text-sm">{selectedGatewayId}</span>
              {selected ? (
                <Badge variant={gatewayStatusVariant(selected.status)}>
                  {gatewayStatusLabel(selected.status)}
                </Badge>
              ) : null}
            </DialogTitle>
            <DialogDescription>
              {selected?.statusReason ?? 'Loading gateway telemetry…'}
            </DialogDescription>
          </DialogHeader>

          <DataState
            loading={detail.loading && !detail.data}
            error={detail.error}
            onRetry={detail.refresh}
          >
            {selected ? <GatewayDetail gateway={selected} /> : null}
          </DataState>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GatewayDetail({ gateway }: { gateway: GatewayHealthRow }) {
  return (
    <div className="space-y-4 text-sm">
      {gateway.alerts.length > 0 ? (
        <section className="space-y-2">
          <SectionTitle>Active alerts</SectionTitle>
          <ul className="space-y-2">
            {gateway.alerts.map((alert) => (
              <li
                key={`${alert.kind}-${alert.title}`}
                className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <div>
                  <p className="text-xs font-medium text-amber-200">{alert.title}</p>
                  <p className="mt-0.5 text-[11px] leading-4 text-amber-100/75">{alert.message}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
          No active telemetry alerts for this gateway.
        </p>
      )}

      <section>
        <SectionTitle>Verified signals</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <Fact label="Last heartbeat (ShieldX time)" value={timeOrNotRecorded(gateway.lastHeartbeatAt)} />
          <Fact label="Last accepted batch (ShieldX time)" value={timeOrNotRecorded(gateway.lastIngestAt)} />
          <Fact
            label="Last verified signal"
            value={
              gateway.lastSignalAt
                ? `${formatDateTime(gateway.lastSignalAt)} · ${formatSignalAge(gateway.lastSignalAgeSeconds)}`
                : 'No verified signal yet'
            }
          />
          <Fact label="Heartbeat support" value={gateway.heartbeatSupported ? 'Supported' : 'Not supported'} />
        </div>
      </section>

      <section>
        <SectionTitle>Event freshness</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <Fact label="Last event received (ShieldX time)" value={timeOrNotRecorded(gateway.lastEventAt)} />
          <Fact
            label="Last event occurred (gateway time)"
            value={timeOrNotRecorded(gateway.lastEventOccurredAt)}
          />
          <Fact label="Total events received" value={formatNumber(gateway.totalEventsReceived)} />
          <Fact label="Last batch ID" value={gateway.lastBatchId ?? 'Not recorded'} mono />
          <Fact label="Events in last batch" value={formatNumber(gateway.lastBatchAccepted)} />
          <Fact
            label="Failed ingest attempts"
            value={`${formatNumber(gateway.failedIngestAttempts)}${
              gateway.lastFailureAt ? ` · last ${formatDateTime(gateway.lastFailureAt)}` : ''
            }`}
          />
        </div>
        {gateway.freshness.warning ? (
          <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-5 text-amber-200/90">
            {gateway.freshness.warning}
          </p>
        ) : null}
        {gateway.lastFailureReason ? (
          <p className="mt-2 break-words rounded-lg border border-border/70 bg-muted/20 px-3 py-2 font-mono text-[10px] leading-4 text-muted-foreground">
            {gateway.lastFailureReason}
          </p>
        ) : null}
      </section>

      <section>
        <SectionTitle>Associated websites</SectionTitle>
        {gateway.websites.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            No website has been associated with this gateway yet. A website is linked when the
            gateway reports it in an accepted batch.
          </p>
        ) : (
          <ul className="space-y-2">
            {gateway.websites.map((website) => (
              <li
                key={website.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-card/40 px-3 py-2"
              >
                <div>
                  <p className="text-xs font-medium text-slate-200">{website.name}</p>
                  <p className="text-[10px] text-muted-foreground">{website.domain}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-muted-foreground">
                    Last event {timeOrNotRecorded(website.lastEventAt)}
                  </span>
                  <Button asChild size="sm" variant="ghost">
                    <Link to={`/websites/${website.id}/security`}>
                      <Globe2 className="h-3.5 w-3.5" />
                      Open
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-[10px] leading-4 text-muted-foreground">
        <Activity className="mr-1 inline h-3 w-3" />
        {telemetryStatusMessage(gateway.status)} Heartbeat and ingest times are the server receive
        time; the gateway's own clock is never used to decide health.
      </p>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
    </h3>
  );
}

function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/40 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-0.5 text-xs text-slate-200 ${mono ? 'font-mono break-all' : ''}`}>
        {value}
      </p>
    </div>
  );
}
