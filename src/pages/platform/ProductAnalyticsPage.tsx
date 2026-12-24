import { useMemo } from 'react';
import {
  Activity,
  Building2,
  CreditCard,
  Globe2,
  Server,
  ShieldAlert,
  ShieldCheck,
  Users,
  UserCheck,
  PieChart,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import { fetchPlatformAnalytics } from '@/services/api/platform';

function share(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 100);
}

function DistributionBar({
  label,
  count,
  total,
  tone,
}: {
  label: string;
  count: number;
  total: number;
  tone: string;
}) {
  const percent = share(count, total);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="truncate font-medium text-slate-200">{label}</span>
        <span className="shrink-0 text-muted-foreground">
          {count} · {percent}%
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted/40">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function ProductAnalyticsPage() {
  const { session } = useAuth();
  const isPlatformAdmin = session?.platformRole === 'SUPER_ADMIN';
  const resource = useApiResource(isPlatformAdmin ? 'platform:analytics' : null, (signal) =>
    fetchPlatformAnalytics(signal),
  );

  const analytics = resource.data;

  const trend = useMemo(() => {
    const days = analytics?.signupTrend ?? [];
    return days.slice(-14);
  }, [analytics]);

  const trendMax = useMemo(
    () =>
      Math.max(
        1,
        ...trend.map((day) => Math.max(day.organizations, day.users)),
      ),
    [trend],
  );

  if (!isPlatformAdmin) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Product Analytics"
          description="Cross-tenant platform metrics for ShieldX operators."
        />
        <Card>
          <EmptyState
            icon={PieChart}
            title="Platform administrator access required"
            description="Product analytics aggregates every organization and user on the platform, so it is restricted to accounts with the platform SUPER_ADMIN role. Contact a platform operator if you need access."
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/overview">Back to overview</Link>
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Product Analytics"
        description="Live cross-tenant counts for organizations, accounts, subscriptions and platform traffic. Every figure is read directly from the control API."
        actions={
          <Button size="sm" variant="outline" onClick={resource.refresh} disabled={resource.loading}>
            <Activity className="h-4 w-4" />
            Refresh
          </Button>
        }
        meta={
          analytics ? (
            <span className="text-[11px] text-muted-foreground">
              Updated {new Date(analytics.generatedAt).toLocaleString()}
            </span>
          ) : undefined
        }
      />

      <DataState
        loading={resource.loading && !resource.data}
        error={resource.error}
        onRetry={resource.refresh}
        className="space-y-5"
      >
        {analytics ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Organizations"
                value={String(analytics.organizations.total)}
                icon={Building2}
                tone="emerald"
                hint={`${analytics.organizations.newLast30Days} created in the last 30 days`}
              />
              <StatCard
                label="Users"
                value={String(analytics.users.total)}
                icon={Users}
                tone="sky"
                hint={`${analytics.users.newLast30Days} new · ${analytics.users.verified} verified`}
              />
              <StatCard
                label="Memberships"
                value={String(analytics.memberships.total)}
                icon={UserCheck}
                tone="violet"
                hint={`${analytics.memberships.active} active · ${analytics.memberships.suspended} suspended`}
              />
              <StatCard
                label="Active sessions"
                value={String(analytics.sessions.active)}
                icon={ShieldCheck}
                tone="emerald"
                hint={`${analytics.sessions.total} sessions issued in total`}
              />
              <StatCard
                label="Protected websites"
                value={String(analytics.websites.total)}
                icon={Globe2}
                tone="sky"
                hint="Properties onboarded across all tenants"
              />
              <StatCard
                label="Open incidents"
                value={String(analytics.incidents.open)}
                icon={ShieldAlert}
                tone={analytics.incidents.open > 0 ? 'amber' : 'emerald'}
                hint={`${analytics.incidents.total} incidents recorded in total`}
              />
              <StatCard
                label="Security events (30d)"
                value={analytics.securityEvents.last30Days.toLocaleString()}
                icon={Server}
                tone="rose"
                hint={`${analytics.securityEvents.total.toLocaleString()} events stored overall`}
              />
              <StatCard
                label="Subscriptions"
                value={String(analytics.subscriptions.total)}
                icon={CreditCard}
                tone="violet"
                hint="Organizations with a subscription record"
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Plan distribution</CardTitle>
                  <CardDescription>Active subscription plans across all organizations.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {analytics.subscriptions.byPlan.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No subscription records have been created yet.
                    </p>
                  ) : (
                    analytics.subscriptions.byPlan.map((row) => (
                      <DistributionBar
                        key={row.plan}
                        label={row.plan}
                        count={row.count}
                        total={analytics.subscriptions.total}
                        tone="bg-emerald-400/70"
                      />
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Subscription status</CardTitle>
                  <CardDescription>Billing lifecycle state of those subscriptions.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {analytics.subscriptions.byStatus.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No subscription records have been created yet.
                    </p>
                  ) : (
                    analytics.subscriptions.byStatus.map((row) => (
                      <DistributionBar
                        key={row.status}
                        label={row.status.replace(/_/g, ' ')}
                        count={row.count}
                        total={analytics.subscriptions.total}
                        tone="bg-sky-400/70"
                      />
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Signups · last 14 days</CardTitle>
                <CardDescription>
                  New organizations and user accounts created per day.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {trend.map((day) => (
                    <div key={day.date} className="flex items-center gap-3">
                      <span className="w-20 shrink-0 text-[10px] text-muted-foreground">
                        {day.date.slice(5)}
                      </span>
                      <div className="flex flex-1 items-center gap-1">
                        <div
                          className="h-2 rounded-sm bg-emerald-400/70"
                          style={{ width: `${(day.organizations / trendMax) * 100}%` }}
                          title={`${day.organizations} organizations`}
                        />
                        <div
                          className="h-2 rounded-sm bg-sky-400/70"
                          style={{ width: `${(day.users / trendMax) * 100}%` }}
                          title={`${day.users} users`}
                        />
                      </div>
                      <span className="w-16 shrink-0 text-right text-[10px] text-muted-foreground">
                        {day.organizations} org · {day.users} usr
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-4 text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm bg-emerald-400/70" />
                    Organizations
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm bg-sky-400/70" />
                    Users
                  </span>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Account security</CardTitle>
                  <CardDescription>Platform-wide authentication posture.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Email verified</span>
                    <span className="font-medium text-slate-200">
                      {analytics.users.verified} / {analytics.users.total}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">MFA enabled</span>
                    <span className="font-medium text-slate-200">
                      {analytics.users.mfaEnabled} / {analytics.users.total}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Disabled accounts</span>
                    <span className="font-medium text-slate-200">{analytics.users.disabled}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Platform super admins</span>
                    <span className="font-medium text-slate-200">{analytics.users.superAdmins}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Traffic footprint</CardTitle>
                  <CardDescription>Event throughput captured by the control API.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Security events (all time)</span>
                    <span className="font-medium text-slate-200">
                      {analytics.securityEvents.total.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Security events (30 days)</span>
                    <span className="font-medium text-slate-200">
                      {analytics.securityEvents.last30Days.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Protected websites</span>
                    <span className="font-medium text-slate-200">{analytics.websites.total}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Open incidents</span>
                    <span className="font-medium text-slate-200">{analytics.incidents.open}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        ) : (
          <Card>
            <EmptyState
              icon={Globe2}
              title="No analytics available"
              description="The control API returned no platform metrics."
            />
          </Card>
        )}
      </DataState>
    </div>
  );
}
