import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Activity, ArrowLeft, Ban, Globe2, ShieldCheck, ShieldHalf } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/common/PageHeader';
import { DateRangeSelect } from '@/components/common/DateRangeSelect';
import { DataState } from '@/components/common/DataState';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/EmptyState';
import { TrafficChart } from '@/components/charts/TrafficChart';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import {
  analyticsRangeDays,
  fetchAnalyticsLive,
  fetchAnalyticsOverview,
  fetchAnalyticsTimeseries,
  fetchWebsiteAnalytics,
} from '@/services/api/analytics';
import { fetchWebsites } from '@/services/api/websites';
import type { RangeKey } from '@/services/domain-types';
import { formatCompact, formatNumber, formatPercent } from '@/lib/utils';

export function TrafficAnalyticsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const [searchParams] = useSearchParams();
  const [siteId, setSiteId] = useState(searchParams.get('site') ?? 'all');
  const [range, setRange] = useState<RangeKey>('7d');
  const days = analyticsRangeDays[range] ?? 7;

  const websiteList = useApiResource(
    organizationId ? `${organizationId}:websites` : null,
    (signal) => fetchWebsites(organizationId as string, { limit: 200 }, signal),
  );

  const scoped = siteId === 'all' ? undefined : siteId;
  const overview = useApiResource(
    organizationId ? `${organizationId}:traffic:${days}:${scoped ?? 'all'}` : null,
    (signal) =>
      fetchAnalyticsOverview(organizationId as string, { days, websiteId: scoped }, signal),
  );

  const timeseries = useApiResource(
    organizationId ? `${organizationId}:traffic-ts:${days}:${scoped ?? 'all'}` : null,
    (signal) =>
      fetchAnalyticsTimeseries(organizationId as string, { days, websiteId: scoped }, signal),
  );

  const websiteAnalytics = useApiResource(
    organizationId ? `${organizationId}:website-analytics:${days}` : null,
    (signal) => fetchWebsiteAnalytics(organizationId as string, { days }, signal),
  );

  const live = useApiResource(
    organizationId ? `${organizationId}:live` : null,
    (signal) => fetchAnalyticsLive(organizationId as string, {}, signal),
  );

  const websites = websiteList.data?.items ?? [];
  const selectedSite = websites.find((site) => site.id === siteId);
  const events = overview.data?.events;
  const total = events?.total ?? 0;
  const blocked = events?.byAction.BLOCK ?? 0;
  const challenged = events?.byAction.CHALLENGE ?? 0;
  const allowed = events?.byAction.ALLOW ?? 0;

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

  const categories = events?.topCategories ?? [];
  const totalCategoryCount = categories.reduce((sum, item) => sum + item.count, 0);
  const countries = events?.topCountries ?? [];
  const maxCountry = Math.max(...countries.map((country) => country.count), 1);

  const topSites = useMemo(
    () =>
      (websiteAnalytics.data?.items ?? [])
        .filter((item) => item.website)
        .slice(0, 6)
        .map((item) => ({
          id: item.websiteId ?? item.website?.id ?? 'unknown',
          domain: item.website?.domain ?? 'Unknown website',
          events: item.eventCount,
        })),
    [websiteAnalytics.data],
  );

  const loading =
    (overview.loading && !overview.data) || (timeseries.loading && !timeseries.data);
  const error = overview.error ?? timeseries.error;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Traffic Analytics"
        description="Recorded request volume, attack categories and source geography from stored control-plane events."
        actions={
          <>
            {selectedSite ? (
              <Button asChild variant="ghost" size="sm">
                <Link to="/traffic">
                  <ArrowLeft className="h-4 w-4" />
                  All websites
                </Link>
              </Button>
            ) : null}
            <Select value={siteId} onValueChange={setSiteId}>
              <SelectTrigger className="w-[210px]" aria-label="Filter traffic by website">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All websites</SelectItem>
                {websites.map((site) => (
                  <SelectItem key={site.id} value={site.id}>
                    {site.domain}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DateRangeSelect value={range} onChange={setRange} />
          </>
        }
      />

      <DataState
        loading={loading}
        error={error}
        onRetry={() => {
          overview.refresh();
          timeseries.refresh();
          websiteAnalytics.refresh();
          live.refresh();
        }}
        className="space-y-4"
      >
        {selectedSite ? (
          <div className="flex items-center gap-2 rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-3.5 py-2 text-[11px] text-sky-200">
            <Globe2 className="h-3.5 w-3.5" />
            Scoped to <span className="font-medium">{selectedSite.domain}</span>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Recorded events"
            value={formatCompact(total)}
            icon={Activity}
            tone="emerald"
            hint={`${range} window · ${formatNumber(events?.simulated ?? 0)} simulated`}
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
            hint={total > 0 ? formatPercent((challenged / total) * 100) : 'No events'}
          />
        </div>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Event volume</CardTitle>
              <CardDescription>
                Total, blocked and challenged events per day · {range}
                {selectedSite ? ` · ${selectedSite.domain}` : ''}
              </CardDescription>
            </div>
            <Badge variant="muted">
              {live.data?.latestEventAt
                ? `Latest ${new Date(live.data.latestEventAt).toLocaleTimeString()}`
                : 'No events'}
            </Badge>
          </CardHeader>
          <CardContent>
            <TrafficChart data={traffic} height={320} />
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Attack categories</CardTitle>
              <CardDescription>Classification counts · {range}</CardDescription>
            </CardHeader>
            <CardContent>
              {categories.length === 0 || totalCategoryCount === 0 ? (
                <EmptyState
                  compact
                  title="No attack categories"
                  description="No stored events carried an attack classification in this window."
                />
              ) : (
                <ul className="space-y-3">
                  {categories.map((category) => (
                    <li key={category.category} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="text-slate-300">{category.category}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {formatNumber(category.count)} ·{' '}
                          {formatPercent((category.count / totalCategoryCount) * 100)}
                        </span>
                      </div>
                      <Progress
                        value={(category.count / totalCategoryCount) * 100}
                        className="h-1.5"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top source countries</CardTitle>
              <CardDescription>Derived from the stored event stream</CardDescription>
            </CardHeader>
            <CardContent>
              {countries.length === 0 ? (
                <EmptyState
                  compact
                  title="No source geography"
                  description="Stored events have no country data for this filter."
                />
              ) : (
                <div className="space-y-3">
                  {countries.map((country) => (
                    <div key={country.country} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="truncate text-slate-300">
                          {country.country || 'Unknown'}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                          {formatNumber(country.count)} events
                        </span>
                      </div>
                      <Progress
                        value={(country.count / maxCountry) * 100}
                        className="h-1.5"
                        indicatorClassName="bg-gradient-to-r from-sky-500 to-emerald-400"
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Top targeted websites</CardTitle>
            <CardDescription>Recorded event volume across the workspace · {range}</CardDescription>
          </CardHeader>
          <CardContent>
            {topSites.length === 0 ? (
              <EmptyState
                compact
                title="No website data"
                description="Add a website and route events to populate targeting analytics."
              />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {topSites.map((site) => (
                  <Link
                    key={site.id}
                    to={`/traffic?site=${site.id}`}
                    className="rounded-lg border border-border/60 bg-muted/20 p-3 transition-colors hover:border-primary/30 hover:bg-muted/30"
                  >
                    <p className="truncate text-xs font-medium text-slate-200">{site.domain}</p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>{formatCompact(site.events)} events</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-[10px] text-muted-foreground">
          All values are aggregated from security events stored for this organization.
        </p>
      </DataState>
    </div>
  );
}
