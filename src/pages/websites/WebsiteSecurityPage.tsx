import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Ban,
  CheckCircle2,
  CircleAlert,
  Globe2,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShieldQuestion,
  Siren,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/EmptyState';
import { Pagination } from '@/components/common/Pagination';
import { DateRangeSelect } from '@/components/common/DateRangeSelect';
import { EnvironmentBadge, ProtectionBadge } from '@/components/common/Badges';
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import { useApiResource } from '@/hooks/useApiResource';
import { fetchWebsiteSecurityEvents, fetchWebsiteSecurityStatus } from '@/services/api/security';
import { analyticsRangeDays } from '@/services/api/analytics';
import { fetchActivityLogs, type ActivityAction } from '@/services/api/activity';
import type { RangeKey } from '@/services/domain-types';
import { formatCompact, formatDateTime, formatNumber } from '@/lib/utils';

const PAGE_SIZE = 25;

const SEVERITY_FILTERS = [
  { value: 'all', label: 'All severities' },
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
] as const;

const ACTION_FILTERS = [
  { value: 'all', label: 'All actions' },
  { value: 'BLOCK', label: 'Blocked' },
  { value: 'CHALLENGE', label: 'Challenged' },
  { value: 'ALLOW', label: 'Allowed' },
  { value: 'LOG', label: 'Logged' },
] as const;

function severityVariant(severity: string): 'destructive' | 'warning' | 'info' | 'muted' {
  if (severity === 'CRITICAL' || severity === 'critical') return 'destructive';
  if (severity === 'HIGH' || severity === 'high') return 'warning';
  if (severity === 'MEDIUM' || severity === 'medium') return 'warning';
  if (severity === 'LOW' || severity === 'low') return 'info';
  return 'muted';
}

function actionVariant(action: string): 'destructive' | 'warning' | 'default' | 'muted' {
  if (action === 'BLOCK' || action === 'blocked') return 'destructive';
  if (action === 'CHALLENGE' || action === 'challenged') return 'warning';
  if (action === 'ALLOW' || action === 'allowed') return 'default';
  return 'muted';
}

function humanize(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

const ACTIVITY_ACTION_LABEL: Record<ActivityAction, string> = {
  ALLOWED: 'Allowed',
  BLOCKED: 'Blocked',
  CHALLENGED: 'Challenged',
  LOGGED: 'Logged',
  REPORTED: 'Reported',
  UNKNOWN: 'Unknown',
};

function activityActionVariant(
  action: ActivityAction,
): 'default' | 'destructive' | 'warning' | 'info' | 'muted' {
  if (action === 'BLOCKED') return 'destructive';
  if (action === 'CHALLENGED') return 'warning';
  if (action === 'REPORTED' || action === 'LOGGED') return 'info';
  if (action === 'ALLOWED') return 'default';
  return 'muted';
}

export function WebsiteSecurityPage() {
  const { websiteId } = useParams<{ websiteId: string }>();
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading } = usePermissions();
  const canRead = can('website:read') || can('security_event:read');

  const [range, setRange] = useState<RangeKey>('30d');
  const days = analyticsRangeDays[range] ?? 30;
  const [severity, setSeverity] = useState<string>('all');
  const [action, setAction] = useState<string>('all');
  const [page, setPage] = useState(1);

  const status = useApiResource(
    organizationId && websiteId ? `${organizationId}:website-security:${websiteId}:${days}` : null,
    (signal) =>
      fetchWebsiteSecurityStatus(organizationId as string, websiteId as string, { days }, signal),
  );

  const events = useApiResource(
    organizationId && websiteId
      ? `${organizationId}:website-security-events:${websiteId}:${days}:${severity}:${action}:${page}`
      : null,
    (signal) =>
      fetchWebsiteSecurityEvents(
        organizationId as string,
        websiteId as string,
        {
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
          days,
          ...(severity === 'all' ? {} : { severity }),
          ...(action === 'all' ? {} : { action }),
        },
        signal,
      ),
  );

  const data = status.data;
  const eventPage = events.data;
  const eventItems = eventPage?.items ?? [];

  const activityHistory = useApiResource(
    organizationId && websiteId ? `${organizationId}:website-activity:${websiteId}` : null,
    (signal) =>
      fetchActivityLogs(
        organizationId as string,
        { websiteId: websiteId as string, limit: 5, offset: 0 },
        signal,
      ),
  );
  const activityItems = activityHistory.data?.items ?? [];
  const activityTimezone = activityHistory.data?.timezone ?? 'UTC';

  const maxCategory = useMemo(
    () => Math.max(1, ...(data?.attackCategories ?? []).map((entry) => entry.count)),
    [data],
  );

  const pageCount = eventPage ? Math.max(1, Math.ceil(eventPage.total / PAGE_SIZE)) : 1;

  if (!organizationId || !websiteId) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Website security"
          description="Per-website protection posture, domains, certificates and traffic."
        />
        <EmptyState
          icon={Globe2}
          title="Website not selected"
          description="Open a website from the Websites page to inspect its security posture."
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/websites">Back to websites</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={data ? data.website.name : 'Website security'}
        description={
          data
            ? `${data.website.domain} · protection is derived from stored onboarding, certificate and gateway verification records.`
            : 'Loading stored protection posture…'
        }
        actions={<DateRangeSelect value={range} onChange={setRange} />}
        meta={
          data ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <EnvironmentBadge environment={data.website.environment} />
              <ProtectionBadge protection={data.protection} />
            </div>
          ) : undefined
        }
      />

      <div className="flex items-center gap-2">
        <Button asChild size="sm" variant="ghost">
          <Link to="/websites">
            <ArrowLeft className="h-3.5 w-3.5" />
            All websites
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to={`/policies?websiteId=${websiteId}`}>
            <Layers className="h-3.5 w-3.5" />
            Manage policies
          </Link>
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            status.refresh();
            events.refresh();
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {!permissionsLoading && !canRead ? (
        <EmptyState
          icon={ShieldQuestion}
          title="Website access required"
          description="Your role needs website:read or security_event:read to inspect this posture."
        />
      ) : (
        <DataState
          loading={status.loading && !status.data}
          error={status.error}
          onRetry={status.refresh}
          className="space-y-4"
        >
          {data ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Requests"
                  value={formatCompact(data.traffic.total)}
                  icon={Activity}
                  tone="sky"
                  hint={`${range} window`}
                />
                <StatCard
                  label="Blocked"
                  value={formatNumber(data.traffic.blocked)}
                  icon={Ban}
                  tone="rose"
                  hint="Stored block actions only"
                />
                <StatCard
                  label="Challenged"
                  value={formatNumber(data.traffic.challenged)}
                  icon={ShieldQuestion}
                  tone="amber"
                  hint="Challenges presented to clients"
                />
                <StatCard
                  label="Allowed"
                  value={formatNumber(data.traffic.allowed)}
                  icon={CheckCircle2}
                  tone="emerald"
                  hint="Passed through the control plane"
                />
              </div>

              <Card>
                <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-300" />
                      Protection status
                    </CardTitle>
                    <CardDescription>
                      A website is only marked Protected after the gateway verifies live traffic.
                    </CardDescription>
                  </div>
                  <ProtectionBadge protection={data.protection} />
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      Onboarding state
                    </p>
                    <p className="text-sm text-slate-200">
                      {humanize(data.website.onboardingState)}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      Proxy routing
                    </p>
                    <p className="text-sm text-slate-200">{humanize(data.website.proxyStatus)}</p>
                    {data.website.proxyStatusDetail ? (
                      <p className="text-[10px] text-muted-foreground">
                        {data.website.proxyStatusDetail}
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      Gateway verified
                    </p>
                    <p className="text-sm text-slate-200">
                      {data.website.trafficVerifiedAt
                        ? formatDateTime(data.website.trafficVerifiedAt)
                        : 'Not verified'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      Protection activated
                    </p>
                    <p className="text-sm text-slate-200">
                      {data.website.protectionActivatedAt
                        ? formatDateTime(data.website.protectionActivatedAt)
                        : '—'}
                    </p>
                  </div>
                  {!data.protection.gatewayVerified ? (
                    <p className="col-span-full flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-5 text-amber-200/90">
                      <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Gateway verification is incomplete. This website is reported as{' '}
                      {data.protection.label} instead of Protected until live traffic is confirmed.
                    </p>
                  ) : (
                    <p className="col-span-full flex items-start gap-2 rounded-lg border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2 text-[11px] leading-5 text-emerald-200/90">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      The gateway has verified live traffic for this website, so the Protected state
                      is not a manual claim.
                    </p>
                  )}
                </CardContent>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Globe2 className="h-4 w-4 text-sky-300" />
                      Domains
                    </CardTitle>
                    <CardDescription>DNS verification records for this property.</CardDescription>
                  </CardHeader>
                  <CardContent className="px-0 pb-0">
                    {data.domains.length === 0 ? (
                      <div className="p-4">
                        <EmptyState
                          icon={Globe2}
                          title="No domains"
                          description="This website has no domain verification records yet."
                        />
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="pl-5">Domain</TableHead>
                            <TableHead>Method</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Verified</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {data.domains.map((domain) => (
                            <TableRow key={domain.id}>
                              <TableCell className="pl-5">
                                <span className="text-xs text-slate-200">{domain.domain}</span>
                                {domain.isPrimary ? (
                                  <Badge variant="muted" className="ml-2">
                                    Primary
                                  </Badge>
                                ) : null}
                              </TableCell>
                              <TableCell className="text-[11px] text-muted-foreground">
                                {humanize(domain.method)}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant={
                                    domain.status === 'VERIFIED'
                                      ? 'default'
                                      : domain.status === 'FAILED'
                                        ? 'destructive'
                                        : 'warning'
                                  }
                                >
                                  {humanize(domain.status)}
                                </Badge>
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-[11px] text-muted-foreground">
                                {formatDateTime(domain.verifiedAt)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Lock className="h-4 w-4 text-emerald-300" />
                      SSL certificates
                    </CardTitle>
                    <CardDescription>Certificate status and expiry dates.</CardDescription>
                  </CardHeader>
                  <CardContent className="px-0 pb-0">
                    {data.ssl.length === 0 ? (
                      <div className="p-4">
                        <EmptyState
                          icon={Lock}
                          title="No certificates"
                          description="No SSL certificate records exist for this website."
                        />
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="pl-5">Issuer</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Expires</TableHead>
                            <TableHead>Auto-renew</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {data.ssl.map((certificate) => (
                            <TableRow key={certificate.id}>
                              <TableCell className="pl-5 text-xs text-slate-200">
                                {certificate.issuer}
                                {certificate.simulated ? (
                                  <Badge variant="muted" className="ml-2">
                                    Simulated
                                  </Badge>
                                ) : null}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant={
                                    certificate.status === 'ACTIVE'
                                      ? 'default'
                                      : certificate.status === 'EXPIRED'
                                        ? 'destructive'
                                        : 'warning'
                                  }
                                >
                                  {humanize(certificate.status)}
                                </Badge>
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-[11px] text-muted-foreground">
                                {formatDateTime(certificate.expiresAt)}
                              </TableCell>
                              <TableCell className="text-[11px] text-muted-foreground">
                                {certificate.autoRenew ? 'Yes' : 'No'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Layers className="h-4 w-4 text-violet-300" />
                      Applied policies
                    </CardTitle>
                    <CardDescription>Assignments active on this website.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {data.policies.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-border/60 px-3 py-4 text-center text-[11px] text-muted-foreground">
                        No policy is assigned to this website yet.
                      </p>
                    ) : (
                      data.policies.map((policy) => (
                        <div
                          key={policy.assignmentId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-slate-200">
                              {policy.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">{policy.mode}</p>
                          </div>
                          <Badge variant={policy.enabled ? 'default' : 'muted'}>
                            {policy.enabled ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Siren className="h-4 w-4 text-rose-300" />
                      Attack categories
                    </CardTitle>
                    <CardDescription>
                      Categorised events in the selected window. Counts are never estimated.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {data.attackCategories.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-border/60 px-3 py-4 text-center text-[11px] text-muted-foreground">
                        No categorised events were recorded in this window.
                      </p>
                    ) : (
                      data.attackCategories.map((entry) => (
                        <div key={entry.category} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-200">{entry.category}</span>
                            <span className="font-mono text-muted-foreground">{entry.count}</span>
                          </div>
                          <Progress
                            value={(entry.count / maxCategory) * 100}
                            indicatorClassName="bg-rose-400"
                          />
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>Recent security events</CardTitle>
                    <CardDescription>
                      Request-level decisions stored for this website.
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={severity}
                      onValueChange={(value) => {
                        setSeverity(value);
                        setPage(1);
                      }}
                    >
                      <SelectTrigger className="w-[150px]" aria-label="Severity filter">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SEVERITY_FILTERS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={action}
                      onValueChange={(value) => {
                        setAction(value);
                        setPage(1);
                      }}
                    >
                      <SelectTrigger className="w-[150px]" aria-label="Action filter">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ACTION_FILTERS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardHeader>
                <CardContent className="px-0 pb-0">
                  <DataState
                    loading={events.loading && !events.data}
                    error={events.error}
                    onRetry={events.refresh}
                  >
                    {eventItems.length === 0 ? (
                      <div className="p-4">
                        <EmptyState
                          icon={Activity}
                          title="No events"
                          description="No stored events match the selected filters and window."
                        />
                      </div>
                    ) : (
                      <>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="pl-5">Time</TableHead>
                              <TableHead>Source</TableHead>
                              <TableHead>Request</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Action</TableHead>
                              <TableHead>Severity</TableHead>
                              <TableHead>Category</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {eventItems.map((event) => (
                              <TableRow key={event.id}>
                                <TableCell className="whitespace-nowrap pl-5 text-[11px] text-muted-foreground">
                                  {formatDateTime(event.occurredAt)}
                                </TableCell>
                                <TableCell className="text-[11px] text-slate-200">
                                  {event.sourceIp}
                                  {event.country ? (
                                    <span className="ml-1 text-muted-foreground">
                                      {event.country}
                                    </span>
                                  ) : null}
                                </TableCell>
                                <TableCell className="max-w-[220px] truncate font-mono text-[11px] text-slate-300">
                                  {event.method} {event.path}
                                </TableCell>
                                <TableCell className="font-mono text-[11px]">
                                  {event.statusCode}
                                </TableCell>
                                <TableCell>
                                  <Badge variant={actionVariant(event.action)}>
                                    {humanize(event.action)}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  <Badge variant={severityVariant(event.severity)}>
                                    {humanize(event.severity)}
                                  </Badge>
                                </TableCell>
                                <TableCell className="max-w-[160px] truncate text-[11px] text-muted-foreground">
                                  {event.category ?? '—'}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        {eventPage ? (
                          <Pagination
                            page={page}
                            pageCount={pageCount}
                            from={eventPage.total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
                            to={Math.min(page * PAGE_SIZE, eventPage.total)}
                            total={eventPage.total}
                            onPageChange={setPage}
                            label="events"
                          />
                        ) : null}
                      </>
                    )}
                  </DataState>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>Activity history</CardTitle>
                    <CardDescription>
                      Requests and responses reported for this website by a connected source · times
                      in {activityTimezone}.
                    </CardDescription>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/activity-logs?websiteId=${websiteId}`}>View all activity</Link>
                  </Button>
                </CardHeader>
                <CardContent className="px-0 pb-0">
                  <DataState
                    loading={activityHistory.loading && !activityHistory.data}
                    error={activityHistory.error}
                    onRetry={activityHistory.refresh}
                  >
                    {activityItems.length === 0 ? (
                      <div className="p-4">
                        <EmptyState
                          icon={Activity}
                          title="No activity recorded yet"
                          description="No request/response activity has been stored for this website yet."
                        />
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="pl-5">Timestamp</TableHead>
                            <TableHead>Response status</TableHead>
                            <TableHead>Response time</TableHead>
                            <TableHead>Reported action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {activityItems.map((row) => (
                            <TableRow key={row.id}>
                              <TableCell className="whitespace-nowrap pl-5 font-mono text-[11px] text-muted-foreground">
                                {formatDateTime(row.requestAt)}
                              </TableCell>
                              <TableCell>
                                <Badge variant="muted">{row.statusCode ?? 'Not available'}</Badge>
                              </TableCell>
                              <TableCell className="whitespace-nowrap font-mono text-[11px] text-slate-300">
                                {row.durationMs === null ? 'Not available' : `${row.durationMs} ms`}
                              </TableCell>
                              <TableCell>
                                <Badge variant={activityActionVariant(row.action)}>
                                  {ACTIVITY_ACTION_LABEL[row.action]}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </DataState>
                </CardContent>
              </Card>
            </>
          ) : null}
        </DataState>
      )}
    </div>
  );
}
