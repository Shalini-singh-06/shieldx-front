import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Ban,
  CalendarClock,
  CircleAlert,
  Globe2,  Plus,
  ShieldCheck,
  ShieldHalf,
  ShieldQuestion,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/common/PageHeader';
import { OnboardingStatusBanner } from '@/components/onboarding/OnboardingStatusBanner';
import { StatCard } from '@/components/common/StatCard';
import { DateRangeSelect } from '@/components/common/DateRangeSelect';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { SeverityBadge, IncidentStatusBadge } from '@/components/common/Badges';
import { TrafficChart } from '@/components/charts/TrafficChart';
import { AttackDonut } from '@/components/charts/AttackDonut';
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import { useApiResource } from '@/hooks/useApiResource';
import {
  analyticsRangeDays,
  fetchAnalyticsOverview,
  fetchAnalyticsTimeseries,
  fetchWebsiteAnalytics,
} from '@/services/api/analytics';
import { fetchSecurityOverview } from '@/services/api/security';
import { fetchIncidents, type ApiIncident } from '@/services/api/incidents';
import type { RangeKey } from '@/services/domain-types';
import { formatCompact, formatNumber, formatPercent, formatDateTime } from '@/lib/utils';

function toSeverity(value: string) {
  return value.toLowerCase() as 'critical' | 'high' | 'medium' | 'low' | 'info';
}

function toStatus(value: string) {
  return value.toLowerCase() as 'open' | 'investigating' | 'contained' | 'resolved';
}

export function SecurityOverviewPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading } = usePermissions();
  const canAddWebsite = can('website:write') && can('origin:write');
  const [range, setRange] = useState<RangeKey>('7d');
  const days = analyticsRangeDays[range] ?? 7;

  const overview = useApiResource(
    organizationId ? `${organizationId}:overview:${days}` : null,
    (signal) => fetchAnalyticsOverview(organizationId as string, { days }, signal),
  );

  const timeseries = useApiResource(
    organizationId ? `${organizationId}:timeseries:${days}` : null,
    (signal) => fetchAnalyticsTimeseries(organizationId as string, { days }, signal),
  );

  const websites = useApiResource(
    organizationId ? `${organizationId}:website-analytics:${days}` : null,
    (signal) => fetchWebsiteAnalytics(organizationId as string, { days }, signal),
  );

  const incidents = useApiResource(
    organizationId ? `${organizationId}:active-incidents` : null,
    (signal) => fetchIncidents(organizationId as string, { limit: 50 }, signal),
  );

  const securityOverview = useApiResource(
    organizationId ? `${organizationId}:security-overview:${days}` : null,
    (signal) => fetchSecurityOverview(organizationId as string, { days }, signal),
  );

  const events = overview.data?.events;
  const traffic = useMemo(
    () =>
      (timeseries.data?.buckets ?? []).map((bucket) => ({
        label: new Date(bucket.day).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        total: bucket.total,
        allowed: Math.max(bucket.total - bucket.blocked - bucket.challenged, 0),
        blocked: bucket.blocked,
        challenged: bucket.challenged,
      })),
    [timeseries.data],
  );

  const total = events?.total ?? 0;
  const blocked = events?.byAction.BLOCK ?? 0;
  const challenged = events?.byAction.CHALLENGE ?? 0;
  const allowed = events?.byAction.ALLOW ?? 0;
  const logged = events?.byAction.LOG ?? 0;
  const simulated = events?.simulated ?? 0;
  const categories = events?.topCategories ?? [];
  const topRules = events?.topRules ?? [];
  const topCountries = events?.topCountries ?? [];

  const topSites = useMemo(
    () =>
      (websites.data?.items ?? [])
        .filter((item) => item.website)
        .slice(0, 5)
        .map((item) => ({
          id: item.websiteId ?? item.website?.id ?? 'unknown',
          domain: item.website?.domain ?? 'Unknown website',
          events: item.eventCount,
        })),
    [websites.data],
  );
  const maxSiteEvents = Math.max(...topSites.map((site) => site.events), 1);

  const activeIncidents: ApiIncident[] = useMemo(
    () =>
      (incidents.data?.items ?? []).filter(
        (incident) =>
          incident.status === 'OPEN' ||
          incident.status === 'ACKNOWLEDGED' ||
          incident.status === 'INVESTIGATING' ||
          incident.status === 'CONTAINED' ||
          incident.status === 'REOPENED',
      ),
    [incidents.data],
  );

  const protection = useMemo(() => {
    const kpis = securityOverview.data?.kpis;
    const protectedCount = kpis?.protectedWebsites ?? 0;
    const pendingCount =
      (kpis?.pendingVerification ?? 0) +
      (kpis?.configurationPending ?? 0) +
      (kpis?.sslPending ?? 0);
    const failedCount = kpis?.failedWebsites ?? 0;
    const suspendedCount = kpis?.suspendedWebsites ?? 0;
    const all = kpis?.totalWebsites ?? 0;
    return {
      protectedCount,
      pendingCount,
      failedCount,
      suspendedCount,
      sslExpiring: securityOverview.data?.ssl.expiringSoon ?? 0,
      blockedRequests: kpis?.totalBlockedRequests ?? 0,
      percentage: all === 0 ? 0 : (protectedCount / all) * 100,
    };
  }, [securityOverview.data]);

  const loading =
    (overview.loading && !overview.data) ||
    (timeseries.loading && !timeseries.data) ||
    (websites.loading && !websites.data) ||
    (securityOverview.loading && !securityOverview.data);
  const error = overview.error ?? timeseries.error ?? websites.error ?? securityOverview.error;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Security Overview"
        description="Live posture from stored security events, incidents and websites for this organization. Unavailable metrics stay empty rather than being estimated."
        actions={
          <>
            <DateRangeSelect value={range} onChange={setRange} />
            {canAddWebsite ? (
              <Button asChild size="sm">
                <Link to="/websites/new">
                  <Plus className="h-4 w-4" />
                  Add website
                </Link>
              </Button>
            ) : (
              <Button
                size="sm"
                disabled
                title={
                  permissionsLoading
                    ? 'Checking your permissions'
                    : 'Adding websites requires the website:write permission'
                }
              >
                <Plus className="h-4 w-4" />
                Add website
              </Button>
            )}
          </>
        }
      />

      <OnboardingStatusBanner />

      <DataState
        loading={loading}
        error={error}
        onRetry={() => {
          overview.refresh();
          timeseries.refresh();
          websites.refresh();
          incidents.refresh();
          securityOverview.refresh();
        }}
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Recorded events"
            value={formatCompact(total)}
            icon={Activity}
            tone="emerald"
            hint={`${range} window · ${formatNumber(simulated)} simulated`}
          />
          <StatCard
            label="Allowed"
            value={formatCompact(allowed)}
            icon={ShieldCheck}
            tone="sky"
            hint={total > 0 ? formatPercent((allowed / total) * 100) : 'No events'}
          />
          <StatCard
            label="Blocked"
            value={formatCompact(blocked)}
            icon={Ban}
            tone="rose"
            hint={total > 0 ? formatPercent((blocked / total) * 100) : 'No events'}
          />
          <StatCard
            label="Challenged"
            value={formatCompact(challenged)}
            icon={ShieldHalf}
            tone="amber"
            hint={logged > 0 ? `${formatNumber(logged)} logged` : 'No challenges'}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Protected websites"
            value={formatNumber(protection.protectedCount)}
            icon={ShieldCheck}
            tone="emerald"
            hint="Gateway-verified live traffic only"
            footer={
              <Link
                to="/websites"
                className="text-[11px] text-emerald-300/90 hover:text-emerald-200"
              >
                Inspect website posture →
              </Link>
            }
          />
          <StatCard
            label="Pending verification"
            value={formatNumber(protection.pendingCount)}
            icon={ShieldQuestion}
            tone={protection.pendingCount > 0 ? 'amber' : 'slate'}
            hint="Domain, SSL or configuration pending"
            footer={
              <Link
                to="/websites"
                className="text-[11px] text-amber-300/90 hover:text-amber-200"
              >
                Continue onboarding →
              </Link>
            }
          />
          <StatCard
            label="Blocked requests"
            value={formatCompact(protection.blockedRequests)}
            icon={Ban}
            tone="rose"
            hint={`${range} window · stored block actions`}
          />
          <StatCard
            label="SSL expiring soon"
            value={formatNumber(protection.sslExpiring)}
            icon={CalendarClock}
            tone={protection.sslExpiring > 0 ? 'amber' : 'slate'}
            hint="Active certificates expiring within 30 days"
            footer={
              <Link
                to="/environments"
                className="text-[11px] text-sky-300/90 hover:text-sky-200"
              >
                Compare environments →
              </Link>
            }
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Event trend</CardTitle>
                <CardDescription>
                  Total, blocked and challenged events per day · {range}
                </CardDescription>
              </div>
              <Badge variant="muted">Stored events</Badge>
            </CardHeader>
            <CardContent>
              <TrafficChart data={traffic} />
              <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Total
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400" /> Blocked
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> Challenged
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Attack categories</CardTitle>
              <CardDescription>Threat distribution for {range}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <AttackDonut data={categories} />
              <ul className="space-y-2">
                {categories.slice(0, 5).map((category) => (
                  <li
                    key={category.category}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="truncate text-muted-foreground">{category.category}</span>
                    <span className="font-mono text-slate-300">
                      {formatNumber(category.count)}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Security incidents</CardTitle>
                <CardDescription>Unresolved incidents</CardDescription>
              </div>
              <Badge variant={activeIncidents.length > 0 ? 'destructive' : 'muted'}>
                {activeIncidents.length} active
              </Badge>
            </CardHeader>
            <CardContent>
              {activeIncidents.length === 0 ? (
                <EmptyState
                  compact
                  icon={CircleAlert}
                  title="No active incidents"
                  description="No unresolved incidents are stored for this organization."
                />
              ) : (
                <ul className="space-y-3">
                  {activeIncidents.slice(0, 4).map((incident) => (
                    <li
                      key={incident.id}
                      className="space-y-1.5 border-b border-border/50 pb-3 last:border-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <SeverityBadge severity={toSeverity(incident.severity)} />
                        <IncidentStatusBadge status={toStatus(incident.status)} />
                      </div>
                      <Link
                        to="/incidents"
                        className="line-clamp-2 text-xs font-medium text-slate-200 hover:text-primary"
                      >
                        {incident.title}
                      </Link>
                      <p className="text-[10px] text-muted-foreground">
                        {incident.website?.domain ?? 'Unlinked website'} ·{' '}
                        {formatDateTime(incident.updatedAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <Button asChild variant="ghost" size="sm" className="mt-3 w-full">
                <Link to="/incidents">Open incident queue</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top targeted websites</CardTitle>
              <CardDescription>Ranked by recorded events · {range}</CardDescription>
            </CardHeader>
            <CardContent>
              {topSites.length === 0 ? (
                <EmptyState
                  compact
                  icon={Globe2}
                  title="No website events"
                  description="Add a website and route traffic to populate targeting data."
                />
              ) : (
                <ul className="space-y-3">
                  {topSites.map((site) => (
                    <li key={site.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-slate-200">
                          {site.domain}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                          {formatNumber(site.events)}
                        </span>
                      </div>
                      <Progress
                        value={(site.events / maxSiteEvents) * 100}
                        className="h-1.5"
                        indicatorClassName="bg-gradient-to-r from-rose-500 to-amber-400"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Protection status</CardTitle>
              <CardDescription>Website status across this organization</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-3xl font-semibold text-white">
                    {formatPercent(protection.percentage, 0)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">gateway-verified protected</p>
                </div>
                <Badge variant={protection.protectedCount > 0 ? 'default' : 'muted'}>
                  {protection.protectedCount} verified
                </Badge>
              </div>
              <Progress value={protection.percentage} indicatorClassName="bg-emerald-400" />
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  {
                    label: 'Protected',
                    value: protection.protectedCount,
                    tone: 'text-emerald-300',
                  },
                  {
                    label: 'Pending',
                    value: protection.pendingCount,
                    tone: 'text-amber-300',
                  },
                  {
                    label: 'Failed',
                    value: protection.failedCount,
                    tone: 'text-rose-300',
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg border border-border/60 bg-muted/20 py-2"
                  >
                    <p className={`text-lg font-semibold ${item.tone}`}>{item.value}</p>
                    <p className="text-[10px] text-muted-foreground">{item.label}</p>
                  </div>
                ))}
              </div>
              <p className="text-[10px] leading-5 text-muted-foreground">
                Derived from stored onboarding, certificate and gateway verification records. A
                website is only counted as protected after live traffic is confirmed.
              </p>
              <Button asChild variant="ghost" size="sm" className="w-full">
                <Link to="/environments">Compare environments</Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Top rules</CardTitle>
              <CardDescription>Rules with the most recorded matches · {range}</CardDescription>
            </CardHeader>
            <CardContent>
              {topRules.length === 0 ? (
                <EmptyState
                  compact
                  title="No rule matches"
                  description="No stored events matched a WAF rule in this window."
                />
              ) : (
                <ul className="space-y-3">
                  {topRules.map((rule) => (
                    <li key={rule.ruleId} className="flex items-center justify-between gap-3">
                      <span className="truncate font-mono text-[11px] text-slate-300">
                        {rule.ruleId}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {formatNumber(rule.count)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top source countries</CardTitle>
              <CardDescription>Derived from stored event geography · {range}</CardDescription>
            </CardHeader>
            <CardContent>
              {topCountries.length === 0 ? (
                <EmptyState
                  compact
                  title="No source geography"
                  description="Stored events have no country data in this window."
                />
              ) : (
                <ul className="space-y-3">
                  {topCountries.map((country) => (
                    <li
                      key={country.country}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="truncate text-[11px] text-slate-300">
                        {country.country || 'Unknown'}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {formatNumber(country.count)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </DataState>
    </div>
  );
}
