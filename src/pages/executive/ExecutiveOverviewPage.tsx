import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Crown, Gauge, Lightbulb, Scale, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import {
  fetchExecutiveOverview,
  type ExecutiveOverviewResponse,
  type ExecutiveRecommendation,
} from '@/services/api/executive';
import {
  ExecutiveFilters,
  executiveFilterKey,
  executiveQueryFromFilters,
  type ExecutiveFilterValue,
} from '@/components/executive/ExecutiveFilters';
import { KpiCard } from '@/components/executive/KpiCard';
import { useExecutiveWebsites } from '@/components/executive/useExecutiveWebsites';
import { fetchSecurityHealthOverview, type SecurityHealthOverview } from '@/services/api/securityHealth';
import { formatDateTime, formatNumber, formatPercent } from '@/lib/utils';

const DRILL_DOWN: Record<string, string> = {
  security_score: '/executive/risk',
  critical_risks: '/executive/risk',
  active_incidents: '/executive/incidents',
  protected_websites: '/websites',
  api_protection: '/api-security',
  compliance_posture: '/executive/compliance',
  high_risk_findings: '/executive/recommendations',
  policy_compliance: '/executive/risk',
};

export function ExecutiveOverviewPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const websites = useExecutiveWebsites(organizationId);
  const [filter, setFilter] = useState<ExecutiveFilterValue>({ range: '30d' });
  const query = executiveQueryFromFilters(filter);

  const overview = useApiResource<ExecutiveOverviewResponse>(
    organizationId ? executiveFilterKey(`${organizationId}:executive:overview`, filter) : null,
    (signal) => fetchExecutiveOverview(organizationId as string, query, signal),
  );

  const healthScope = filter.websiteId
    ? { websiteId: filter.websiteId }
    : filter.environment
      ? { environment: filter.environment }
      : {};
  const securityHealth = useApiResource<SecurityHealthOverview>(
    organizationId
      ? `${organizationId}:executive:security-health:${filter.websiteId ?? 'all'}:${filter.environment ?? 'all'}`
      : null,
    (signal) => fetchSecurityHealthOverview(organizationId as string, healthScope, signal),
  );

  const data = overview.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Executive Security Overview"
        description="Board-level view of security posture, business risk and priorities. Every figure is calculated from stored organization data within the selected period."
        meta={<Badge variant="outline">Executive</Badge>}
        actions={
          <ExecutiveFilters value={filter} onChange={setFilter} websites={websites} />
        }
      />

      <DataState loading={overview.loading} error={overview.error} onRetry={overview.refresh}>
        {data ? (
          <div className="space-y-5">
            <ScoreBanner data={data} />

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {data.kpis.map((kpi) => (
                <KpiCard key={kpi.key} kpi={kpi} drillDownHref={DRILL_DOWN[kpi.key]} />
              ))}
            </div>

            <SecurityHealthSummary health={securityHealth.data} loading={securityHealth.loading} />

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader className="flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Lightbulb className="h-4 w-4 text-amber-300" />
                      Top recommendations
                    </CardTitle>
                    <CardDescription>
                      Prioritized actions derived from recorded gaps. Advisory only — nothing is changed
                      automatically.
                    </CardDescription>
                  </div>
                  <Link
                    to="/executive/recommendations"
                    className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:underline"
                  >
                    View all
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.recommendations.top.length === 0 ? (
                    <EmptyState
                      compact
                      icon={Lightbulb}
                      title="No outstanding recommendations"
                      description="No stored gaps currently require an executive action in this period."
                    />
                  ) : (
                    <ul className="space-y-2.5">
                      {data.recommendations.top.map((item) => (
                        <RecommendationRow key={item.id} item={item} />
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Scale className="h-4 w-4 text-sky-300" />
                    Compliance snapshot
                  </CardTitle>
                  <CardDescription>Recorded control status, not a certification.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {data.compliance.totals.total === 0 ? (
                    <p className="text-xs leading-5 text-muted-foreground">
                      No compliance controls have been initialized yet. Open Compliance Overview to add a
                      framework and record control status.
                    </p>
                  ) : (
                    <>
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Controls assessed</span>
                          <span className="font-medium text-white">
                            {formatPercent(data.compliance.totals.coveragePercent ?? 0)}
                          </span>
                        </div>
                        <Progress value={data.compliance.totals.coveragePercent ?? 0} />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <SnapshotStat label="Compliant" value={data.compliance.totals.compliant} tone="text-emerald-300" />
                        <SnapshotStat label="Partial" value={data.compliance.totals.partiallyCompliant} tone="text-amber-300" />
                        <SnapshotStat label="Non-compliant" value={data.compliance.totals.nonCompliant} tone="text-rose-300" />
                        <SnapshotStat label="Not assessed" value={data.compliance.totals.notAssessed} tone="text-slate-300" />
                      </div>
                      <Link
                        to="/executive/compliance"
                        className="inline-flex items-center gap-1 text-xs text-sky-300 hover:underline"
                      >
                        Open compliance overview
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            <p className="text-[10px] leading-4 text-muted-foreground">
              {data.note} Generated {formatDateTime(data.generatedAt)}
              {data.dataFreshness ? ` · latest stored data ${formatDateTime(data.dataFreshness)}` : ''}.
            </p>
          </div>
        ) : null}
      </DataState>
    </div>
  );
}

function ScoreBanner({ data }: { data: ExecutiveOverviewResponse }) {
  const score = data.securityScore;
  const tone =
    !score.available || score.score === null
      ? 'border-border/70 bg-muted/20'
      : score.score >= 80
        ? 'border-emerald-400/25 bg-emerald-400/10'
        : score.score >= 60
          ? 'border-amber-400/25 bg-amber-400/10'
          : 'border-rose-400/25 bg-rose-400/10';

  return (
    <div className={`flex flex-col gap-4 rounded-xl border p-5 md:flex-row md:items-center md:justify-between ${tone}`}>
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-border/70 bg-card/60">
          <Crown className="h-6 w-6 text-amber-300" />
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Overall security score
          </p>
          <p className="text-3xl font-semibold tracking-tight text-white">
            {score.available && score.score !== null ? `${score.score}/100` : 'Insufficient Data'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {score.available && score.riskLevel
              ? `${score.riskLevel} risk${score.grade ? ` · Grade ${score.grade}` : ''}`
              : 'Not enough stored security data to calculate a score.'}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 text-xs md:text-right">
        <div>
          <p className="text-muted-foreground">Previous period</p>
          <p className="mt-1 font-medium text-white">
            {score.previousScore !== null ? `${score.previousScore}/100` : '—'}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Change</p>
          <p className="mt-1 font-medium text-white">
            {score.delta !== null ? `${score.delta > 0 ? '+' : ''}${score.delta}` : '—'}
            {score.direction !== 'unknown' ? (
              <span className="ml-1 capitalize text-muted-foreground">({score.direction})</span>
            ) : null}
          </p>
        </div>
      </div>
    </div>
  );
}

function RecommendationRow({ item }: { item: ExecutiveRecommendation }) {
  return (
    <li className="flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={item.priority === 'CRITICAL' ? 'destructive' : item.priority === 'HIGH' ? 'warning' : 'muted'}>
            {item.priority}
          </Badge>
          <span className="text-sm font-medium text-white">{item.title}</span>
        </div>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.businessReason}</p>
        <p className="mt-1 text-[11px] text-slate-400">
          <ShieldAlert className="mr-1 inline h-3 w-3" />
          {item.assetName} · Owner: {item.owner}
        </p>
      </div>
    </li>
  );
}

function SnapshotStat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-lg border border-border/60 p-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-0.5 text-base font-semibold ${tone}`}>{formatNumber(value)}</p>
    </div>
  );
}

function SecurityHealthSummary({
  health,
  loading,
}: {
  health: SecurityHealthOverview | null;
  loading: boolean;
}) {
  if (loading && !health) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 py-5 text-xs text-muted-foreground">
          <Gauge className="h-4 w-4" />
          Loading security health score…
        </CardContent>
      </Card>
    );
  }
  if (!health) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Gauge className="h-4 w-4 text-emerald-300" />
            Security Health Score
          </CardTitle>
          <CardDescription>
            Evidence-based score (methodology v{health.scoringVersion}). Coverage is reported
            separately from health; missing evidence is never treated as passing.
          </CardDescription>
        </div>
        <Link
          to="/security-health"
          className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:underline"
        >
          Open breakdown
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <div>
            <p className="text-3xl font-semibold tracking-tight text-white">
              {health.available && health.score !== null ? `${Math.round(health.score)}/100` : 'Insufficient Data'}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {health.available && health.postureLabel ? health.postureLabel : 'Score withheld'}
              {health.previous?.delta !== null && health.previous?.delta !== undefined
                ? ` · ${health.previous.delta > 0 ? '+' : ''}${health.previous.delta} vs previous snapshot`
                : ''}
            </p>
          </div>
          <div className="text-xs text-muted-foreground">
            <p>
              Evidence coverage{' '}
              <span className="font-medium text-slate-300">
                {formatPercent(health.coveragePercent, 0)}
              </span>{' '}
              (minimum {health.minimumCoverage}%)
            </p>
            <p className="mt-0.5">
              Connected weight {health.connectedWeight}% of {health.totalWeight}% · calculated{' '}
              {formatDateTime(health.calculatedAt)}
            </p>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {health.categories.map((category) => (
            <div key={category.key} className="rounded-lg border border-border/60 p-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-slate-300">{category.label}</span>
                <span className="font-medium text-white">
                  {!category.connected
                    ? 'N/C'
                    : category.score === null
                      ? '—'
                      : Math.round(category.score)}
                </span>
              </div>
              <div className="mt-2">
                <Progress value={category.connected ? (category.score ?? 0) : 0} />
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Weight {category.weight}% · coverage {formatPercent(category.coveragePercent, 0)}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
