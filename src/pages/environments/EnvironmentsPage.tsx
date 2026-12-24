import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Globe2, Layers, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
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
import { EnvironmentBadge, ProtectionBadge } from '@/components/common/Badges';
import { DateRangeSelect } from '@/components/common/DateRangeSelect';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import { fetchEnvironmentComparison, fetchEnvironments } from '@/services/api/security';
import { environmentLabel } from '@/services/api/websites';
import type { RangeKey } from '@/services/domain-types';
import { analyticsRangeDays } from '@/services/api/analytics';
import { formatCompact, formatDateTime, formatNumber } from '@/lib/utils';

const ENVIRONMENT_ORDER = ['DEVELOPMENT', 'STAGING', 'PRODUCTION'] as const;

export function EnvironmentsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading } = usePermissions();
  const canPromote = can('policy:write');
  const [range, setRange] = useState<RangeKey>('30d');
  const days = analyticsRangeDays[range] ?? 30;

  const environments = useApiResource(
    organizationId && can('environment:read') ? `${organizationId}:environments:${days}` : null,
    (signal) => fetchEnvironments(organizationId as string, { days }, signal),
  );

  const comparison = useApiResource(
    organizationId && can('environment:read')
      ? `${organizationId}:environment-comparison:${days}`
      : null,
    (signal) => fetchEnvironmentComparison(organizationId as string, { days }, signal),
  );

  const ordered = useMemo(() => {
    const items = environments.data?.items ?? [];
    return [...items].sort(
      (a, b) =>
        ENVIRONMENT_ORDER.indexOf(a.environment) - ENVIRONMENT_ORDER.indexOf(b.environment),
    );
  }, [environments.data]);

  const totals = useMemo(() => {
    const items = environments.data?.items ?? [];
    return items.reduce(
      (sum, item) => ({
        websites: sum.websites + item.websiteCount,
        protected: sum.protected + item.protectedCount,
        policies: sum.policies + item.policyCount,
        assignments: sum.assignments + item.assignmentCount,
        events: sum.events + item.eventCount,
      }),
      { websites: 0, protected: 0, policies: 0, assignments: 0, events: 0 },
    );
  }, [environments.data]);

  const loading =
    (environments.loading && !environments.data) ||
    (comparison.loading && !comparison.data);

  if (!organizationId) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Environments"
          description="Development, staging and production separation for your organization."
        />
        <EmptyState
          icon={Layers}
          title="Sign in to a workspace"
          description="Environments are scoped to an organization."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Environments"
        description="Each website carries an environment. Development and staging changes apply directly; changes that touch production always wait for an approver."
        actions={<DateRangeSelect value={range} onChange={setRange} />}
        meta={<Badge variant="muted">{environmentLabel('PRODUCTION')} approval required</Badge>}
      />

      {!permissionsLoading && !can('environment:read') ? (
        <EmptyState
          icon={ShieldQuestion}
          title="Environment access required"
          description="Your role needs the environment:read permission to view this page."
        />
      ) : (
        <DataState
          loading={loading}
          error={environments.error ?? comparison.error}
          onRetry={() => {
            environments.refresh();
            comparison.refresh();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Websites"
              value={formatNumber(totals.websites)}
              icon={Globe2}
              tone="sky"
              hint={`Across ${ordered.length} environments`}
            />
            <StatCard
              label="Protected"
              value={formatNumber(totals.protected)}
              icon={ShieldCheck}
              tone="emerald"
              hint="Gateway-verified live traffic only"
            />
            <StatCard
              label="Policy assignments"
              value={formatNumber(totals.assignments)}
              icon={Layers}
              tone="violet"
              hint={`${formatNumber(totals.policies)} reusable policies`}
            />
            <StatCard
              label="Recorded events"
              value={formatCompact(totals.events)}
              icon={Activity}
              tone="amber"
              hint={`${range} window`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {ordered.map((environment) => {
              const coverage =
                environment.websiteCount === 0
                  ? 0
                  : (environment.protectedCount / environment.websiteCount) * 100;
              return (
                <Card key={environment.environment} className="flex flex-col">
                  <CardHeader className="flex-row items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <EnvironmentBadge environment={environment.environment} />
                      </CardTitle>
                      <CardDescription>
                        {environment.websiteCount} website
                        {environment.websiteCount === 1 ? '' : 's'} ·{' '}
                        {environment.policyCount} policies ·{' '}
                        {environment.assignmentCount} assignments
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-muted-foreground">Protected coverage</span>
                        <span className="font-mono text-slate-300">
                          {environment.protectedCount}/{environment.websiteCount}
                        </span>
                      </div>
                      <Progress value={coverage} indicatorClassName="bg-emerald-400" />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-lg border border-border/60 bg-muted/20 py-2">
                        <p className="text-lg font-semibold text-sky-300">
                          {formatNumber(environment.eventCount)}
                        </p>
                        <p className="text-[10px] text-muted-foreground">events</p>
                      </div>
                      <div className="rounded-lg border border-border/60 bg-muted/20 py-2">
                        <p className="text-lg font-semibold text-emerald-300">
                          {environment.assignmentCount}
                        </p>
                        <p className="text-[10px] text-muted-foreground">assignments</p>
                      </div>
                    </div>

                    {environment.websites.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-border/60 px-3 py-4 text-center text-[11px] text-muted-foreground">
                        No websites in this environment yet.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {environment.websites.slice(0, 5).map((website) => (
                          <li
                            key={website.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border/50 px-2.5 py-2"
                          >
                            <div className="min-w-0">
                              <Link
                                to={`/websites/${website.id}/security`}
                                className="block truncate text-xs font-medium text-slate-200 hover:text-primary"
                              >
                                {website.domain}
                              </Link>
                              <p className="text-[10px] text-muted-foreground">
                                {formatNumber(website.eventCount)} events ·{' '}
                                {formatDateTime(website.lastTrafficAt)}
                              </p>
                            </div>
                            <ProtectionBadge protection={website.protection} />
                          </li>
                        ))}
                      </ul>
                    )}

                    {canPromote ? (
                      <Button asChild variant="outline" size="sm" className="w-full">
                        <Link to={`/policies?promoteFrom=${environment.environment}`}>
                          Promote a policy to production
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Environment comparison</CardTitle>
              <CardDescription>
                Stored website and event data for the selected window. Counts are never estimated.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">Environment</TableHead>
                    <TableHead>Websites</TableHead>
                    <TableHead>Protected</TableHead>
                    <TableHead>Pending</TableHead>
                    <TableHead>Events</TableHead>
                    <TableHead>Blocked</TableHead>
                    <TableHead>Coverage</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(comparison.data?.items ?? [])
                    .slice()
                    .sort(
                      (a, b) =>
                        ENVIRONMENT_ORDER.indexOf(a.environment) -
                        ENVIRONMENT_ORDER.indexOf(b.environment),
                    )
                    .map((item) => (
                      <TableRow key={item.environment}>
                        <TableCell className="pl-5">
                          <EnvironmentBadge environment={item.environment} />
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {item.websiteCount}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-emerald-300">
                          {item.protectedCount}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-amber-300">
                          {item.pendingCount}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {formatNumber(item.totalEvents)}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-rose-300">
                          {formatNumber(item.blockedEvents)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item.websiteCount === 0
                            ? '—'
                            : `${Math.round((item.protectedCount / item.websiteCount) * 100)}%`}
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
              <p className="px-5 py-3 text-[10px] leading-4 text-muted-foreground">
                Production changes requested from this page are staged as approval requests. Only a
                member with the policy:approve permission can apply them.
              </p>
            </CardContent>
          </Card>
        </DataState>
      )}
    </div>
  );
}
