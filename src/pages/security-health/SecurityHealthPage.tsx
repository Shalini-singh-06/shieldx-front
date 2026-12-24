import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Database,
  Gauge,
  Lightbulb,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import {
  fetchSecurityHealthHistory,
  fetchSecurityHealthOverview,
  recalculateSecurityHealth,
  type SecurityHealthHistoryResponse,
  type SecurityHealthOverview,
  type SecurityHealthRecommendation,
  type SecuritySeverity,
} from '@/services/api/securityHealth';
import {
  SecurityHealthFilters,
  type SecurityHealthFilterValue,
} from '@/components/security-health/SecurityHealthFilters';
import { SecurityScoreGauge } from '@/components/security-health/SecurityScoreGauge';
import { SecurityCategoryList } from '@/components/security-health/SecurityCategoryList';
import { SecurityHealthHistoryChart } from '@/components/security-health/SecurityHealthHistoryChart';
import { useExecutiveWebsites } from '@/components/executive/useExecutiveWebsites';
import { formatDateTime, formatPercent } from '@/lib/utils';

const severityVariant: Record<SecuritySeverity, 'destructive' | 'warning' | 'info' | 'muted'> = {
  CRITICAL: 'destructive',
  HIGH: 'warning',
  MEDIUM: 'info',
  LOW: 'muted',
  INFO: 'muted',
};

function scopeLabel(overview: SecurityHealthOverview, websiteName: string | undefined): string {
  if (overview.websiteId) return websiteName ? `Website: ${websiteName}` : 'Single website';
  if (overview.environment) return `Environment: ${overview.environment.toLowerCase()}`;
  return 'Organization-wide';
}

export function SecurityHealthPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const websites = useExecutiveWebsites(organizationId);
  const { can } = usePermissions();

  const [filter, setFilter] = useState<SecurityHealthFilterValue>({ days: 30 });
  const [recalculating, setRecalculating] = useState(false);
  const [recalcMessage, setRecalcMessage] = useState<string | null>(null);

  const scopeQuery = useMemo(
    () => ({ websiteId: filter.websiteId, environment: filter.environment }),
    [filter.websiteId, filter.environment],
  );

  const overview = useApiResource<SecurityHealthOverview>(
    organizationId
      ? `${organizationId}:security-health:overview:${filter.websiteId ?? 'all'}:${filter.environment ?? 'all'}`
      : null,
    (signal) => fetchSecurityHealthOverview(organizationId as string, scopeQuery, signal),
  );

  const history = useApiResource<SecurityHealthHistoryResponse>(
    organizationId
      ? `${organizationId}:security-health:history:${filter.websiteId ?? 'all'}:${filter.environment ?? 'all'}:${filter.days}`
      : null,
    (signal) =>
      fetchSecurityHealthHistory(
        organizationId as string,
        { ...scopeQuery, days: filter.days },
        signal,
      ),
  );

  const data = overview.data;
  const websiteName = websites.find((website) => website.id === filter.websiteId)?.name;

  async function handleRecalculate() {
    if (!organizationId) return;
    setRecalculating(true);
    setRecalcMessage(null);
    try {
      await recalculateSecurityHealth(organizationId, scopeQuery);
      overview.refresh();
      history.refresh();
      setRecalcMessage('Score recalculated from current stored evidence.');
    } catch {
      setRecalcMessage('Recalculation failed. The control API returned an error.');
    } finally {
      setRecalculating(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Security Health Score"
        description="Evidence-based posture score across website protection, API security, cloud compliance and incident management. Missing evidence is never treated as passing."
        meta={
          <div className="flex items-center gap-2">
            <Badge variant="outline">Security Health</Badge>
            {data ? <Badge variant="muted">Methodology v{data.scoringVersion}</Badge> : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SecurityHealthFilters value={filter} onChange={setFilter} websites={websites} />
            {can('security_health:evidence') ? (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRecalculate}
                disabled={recalculating}
              >
                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${recalculating ? 'animate-spin' : ''}`} />
                {recalculating ? 'Recalculating' : 'Recalculate'}
              </Button>
            ) : null}
          </div>
        }
      />

      {recalcMessage ? (
        <p className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
          {recalcMessage}
        </p>
      ) : null}

      <DataState loading={overview.loading} error={overview.error} onRetry={overview.refresh}>
        {data ? (
          <div className="space-y-5">
            {!data.available ? (
              <div className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-400/10 p-4">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                <div>
                  <p className="text-sm font-medium text-amber-200">Insufficient Data</p>
                  <p className="mt-1 text-xs leading-5 text-amber-100/80">
                    The overall score is withheld because evidence coverage is {formatPercent(data.coveragePercent, 0)},
                    below the {data.minimumCoverage}% minimum, or no category has connected evidence.
                  </p>
                  {data.reasons.length > 0 ? (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] leading-4 text-amber-100/70">
                      {data.reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="flex flex-col items-center justify-center py-6 lg:col-span-1">
                <SecurityScoreGauge
                  score={data.score}
                  posture={data.posture}
                  postureLabel={data.postureLabel}
                  available={data.available}
                  coveragePercent={data.coveragePercent}
                  minimumCoverage={data.minimumCoverage}
                  delta={data.previous?.delta ?? null}
                />
                <p className="mt-4 px-6 text-center text-[11px] leading-4 text-muted-foreground">
                  {scopeLabel(data, websiteName)} · calculated {formatDateTime(data.calculatedAt)}
                </p>
              </Card>

              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
                <StatCard
                  label="Evidence coverage"
                  value={formatPercent(data.coveragePercent, 0)}
                  icon={Gauge}
                  tone={data.coveragePercent >= data.minimumCoverage ? 'emerald' : 'amber'}
                  hint={`Minimum ${data.minimumCoverage}% required to publish a score. Coverage is reported separately from health.`}
                />
                <StatCard
                  label="Connected weight"
                  value={`${data.connectedWeight}%`}
                  icon={ShieldAlert}
                  tone={data.connectedWeight === data.totalWeight ? 'emerald' : 'sky'}
                  hint={
                    data.connectedWeight === data.totalWeight
                      ? 'All four categories have connected evidence.'
                      : 'Disconnected categories are excluded and their weight is redistributed, never scored as passing.'
                  }
                />
                <StatCard
                  label="Last calculated"
                  value={formatDateTime(data.calculatedAt)}
                  icon={CalendarClock}
                  tone="slate"
                  hint={`Snapshot ${formatDateTime(data.lastCalculatedAt)} · source data ${data.sourceUpdatedAt ? formatDateTime(data.sourceUpdatedAt) : 'not recorded'}.`}
                />
                <StatCard
                  label="Previous snapshot"
                  value={
                    data.previous?.score !== null && data.previous?.score !== undefined
                      ? `${Math.round(data.previous.score)}/100`
                      : '—'
                  }
                  icon={Database}
                  tone="violet"
                  hint={
                    data.previous
                      ? `${data.previous.postureLabel ?? 'Insufficient data'} · ${formatDateTime(data.previous.calculatedAt)}`
                      : 'No earlier snapshot is stored for this scope yet.'
                  }
                />
              </div>
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                  Category breakdown
                </CardTitle>
                <CardDescription>
                  Weighted categories. Open a category to inspect controls, evidence and every point deducted.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <SecurityCategoryList categories={data.categories} />
              </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CalendarClock className="h-4 w-4 text-sky-300" />
                    Score history
                  </CardTitle>
                  <CardDescription>Stored snapshots over the last {filter.days} days.</CardDescription>
                </CardHeader>
                <CardContent>
                  <DataState
                    loading={history.loading}
                    error={history.error}
                    onRetry={history.refresh}
                  >
                    <SecurityHealthHistoryChart points={history.data?.points ?? []} />
                  </DataState>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Lightbulb className="h-4 w-4 text-amber-300" />
                    Recommendations
                  </CardTitle>
                  <CardDescription>Advisory only — nothing is changed automatically.</CardDescription>
                </CardHeader>
                <CardContent>
                  {data.recommendations.length === 0 ? (
                    <EmptyState
                      compact
                      icon={Lightbulb}
                      title="No outstanding recommendations"
                      description="No scored gaps currently require action for this scope."
                    />
                  ) : (
                    <ul className="space-y-2">
                      {data.recommendations.map((item) => (
                        <RecommendationRow key={item.id} item={item} />
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>

            <MethodologyCard data={data} />

            <p className="text-[10px] leading-4 text-muted-foreground">
              {data.note} Scoring methodology v{data.scoringVersion}.
            </p>
          </div>
        ) : null}
      </DataState>
    </div>
  );
}

function RecommendationRow({ item }: { item: SecurityHealthRecommendation }) {
  return (
    <li className="rounded-lg border border-border/60 bg-card/40 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={severityVariant[item.severity]}>{item.severity}</Badge>
        <span className="text-xs font-medium text-white">{item.title}</span>
      </div>
      <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{item.reason}</p>
      <p className="mt-1 text-[10px] text-slate-500">
        {item.assetName} · Owner: {item.owner}
        {item.estimatedImprovement !== null
          ? ` · est. +${item.estimatedImprovement} pts`
          : ' · improvement not calculable'}
      </p>
      {item.href ? (
        <Link
          to={item.href}
          className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:underline"
        >
          Open asset
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      ) : null}
    </li>
  );
}

function MethodologyCard({ data }: { data: SecurityHealthOverview }) {
  const { methodology } = data;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">How this score is calculated</CardTitle>
        <CardDescription>{methodology.formula}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs leading-5 text-muted-foreground">
        <div className="grid gap-2 sm:grid-cols-2">
          <p>
            <span className="font-medium text-slate-300">Coverage:</span> {methodology.coverageDefinition}
          </p>
          <p>
            <span className="font-medium text-slate-300">Freshness window:</span>{' '}
            {methodology.freshnessDays} days before evidence is treated as stale.
          </p>
        </div>
        <div>
          <p className="mb-1 font-medium text-slate-300">Posture thresholds</p>
          <div className="flex flex-wrap gap-1.5">
            {methodology.thresholds.map((threshold) => (
              <Badge key={threshold.posture} variant="muted">
                {threshold.posture.replaceAll('_', ' ').toLowerCase()} ≥ {threshold.minimumScore}
              </Badge>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1 font-medium text-slate-300">Known limitations</p>
          <ul className="list-disc space-y-1 pl-4">
            {methodology.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
