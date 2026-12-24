import { useState } from 'react';
import { Gauge, Lightbulb, TrendingDown, TrendingUp } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import { fetchRiskScore, type RiskFactor, type RiskScoreResponse } from '@/services/api/executive';
import {
  ExecutiveFilters,
  executiveFilterKey,
  executiveQueryFromFilters,
  type ExecutiveFilterValue,
} from '@/components/executive/ExecutiveFilters';
import { useExecutiveWebsites } from '@/components/executive/useExecutiveWebsites';
import { formatDateTime, formatPercent } from '@/lib/utils';

const factorStatusTone: Record<string, string> = {
  healthy: 'text-emerald-300',
  elevated: 'text-amber-300',
  critical: 'text-rose-300',
  no_data: 'text-muted-foreground',
};

export function RiskPosturePage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const websites = useExecutiveWebsites(organizationId);
  const [filter, setFilter] = useState<ExecutiveFilterValue>({ range: '30d' });
  const query = executiveQueryFromFilters(filter);

  const risk = useApiResource<RiskScoreResponse>(
    organizationId ? executiveFilterKey(`${organizationId}:executive:risk`, filter) : null,
    (signal) => fetchRiskScore(organizationId as string, query, signal),
  );

  const data = risk.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Risk & Security Posture"
        description="How the overall security score is calculated, which factors raise or reduce risk, and what to do next. No score is shown unless there is enough stored evidence."
        actions={<ExecutiveFilters value={filter} onChange={setFilter} websites={websites} />}
      />

      <DataState loading={risk.loading} error={risk.error} onRetry={risk.refresh}>
        {data ? (
          <div className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Gauge className="h-4 w-4 text-emerald-300" />
                    Overall security score
                  </CardTitle>
                  <CardDescription>{data.formula}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-end gap-4">
                    <p className="text-5xl font-semibold tracking-tight text-white">
                      {data.available && data.score !== null ? data.score : '—'}
                    </p>
                    <div className="pb-1 text-sm text-muted-foreground">
                      <p>
                        {data.available
                          ? `${data.riskLevel ?? 'Unknown'} risk${data.grade ? ` · Grade ${data.grade}` : ''}`
                          : 'Insufficient Data'}
                      </p>
                      <p className="text-xs">
                        Data completeness {formatPercent(data.dataCompleteness)} of factor weight
                      </p>
                    </div>
                  </div>
                  <Progress value={data.available ? (data.score ?? 0) : 0} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-border/60 bg-muted/20 p-3 text-xs">
                      <p className="text-muted-foreground">Previous period</p>
                      <p className="mt-1 text-lg font-semibold text-white">
                        {data.previous.score !== null ? `${data.previous.score}/100` : '—'}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {data.previous.delta !== null
                          ? `${data.previous.delta > 0 ? '+' : ''}${data.previous.delta} (${data.direction})`
                          : 'No comparable prior period'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-muted/20 p-3 text-xs">
                      <p className="text-muted-foreground">Period</p>
                      <p className="mt-1 text-[11px] text-white">{formatDateTime(data.period.from)}</p>
                      <p className="text-[11px] text-white">to {formatDateTime(data.period.to)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Factor weights</CardTitle>
                  <CardDescription>
                    Unavailable factors have their weight redistributed to the remaining factors.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {Object.entries(data.weights).map(([key, weight]) => (
                    <div key={key} className="flex items-center justify-between">
                      <span className="capitalize text-muted-foreground">
                        {key.replace(/([A-Z])/g, ' $1')}
                      </span>
                      <span className="font-medium text-white">{formatPercent(weight)}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Score factors</CardTitle>
                <CardDescription>
                  Each factor is derived from stored data. A factor with no data is excluded rather than
                  guessed.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Factor</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Score</TableHead>
                      <TableHead className="text-right">Weight</TableHead>
                      <TableHead className="text-right">Contribution</TableHead>
                      <TableHead className="hidden md:table-cell">Explanation</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.factors.map((factor) => (
                      <TableRow key={factor.key}>
                        <TableCell className="font-medium text-white">{factor.label}</TableCell>
                        <TableCell>
                          <span className={factorStatusTone[factor.status] ?? ''}>
                            {factor.status.replace('_', ' ')}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          {factor.score !== null ? factor.score : 'Insufficient Data'}
                        </TableCell>
                        <TableCell className="text-right">{formatPercent(factor.weight)}</TableCell>
                        <TableCell className="text-right">
                          {factor.contribution !== null ? factor.contribution : '—'}
                        </TableCell>
                        <TableCell className="hidden max-w-md text-xs text-muted-foreground md:table-cell">
                          {factor.explanation}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <FactorList
                title="Factors increasing risk"
                icon={<TrendingUp className="h-4 w-4 text-rose-300" />}
                factors={data.factorsIncreasingRisk}
                empty="No factors currently increase risk."
              />
              <FactorList
                title="Factors reducing risk"
                icon={<TrendingDown className="h-4 w-4 text-emerald-300" />}
                factors={data.factorsReducingRisk}
                empty="No factors currently reduce risk."
              />
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Lightbulb className="h-4 w-4 text-amber-300" />
                  Recommendations to improve the score
                </CardTitle>
                <CardDescription>Advisory only. No production configuration is changed automatically.</CardDescription>
              </CardHeader>
              <CardContent>
                {data.recommendations.length === 0 ? (
                  <EmptyState
                    compact
                    icon={Lightbulb}
                    title="No recommendations"
                    description="No stored gaps currently require action to improve the score."
                  />
                ) : (
                  <ul className="space-y-2.5">
                    {data.recommendations.map((item) => (
                      <li key={item.id} className="rounded-lg border border-border/60 bg-card/40 p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              item.priority === 'CRITICAL'
                                ? 'destructive'
                                : item.priority === 'HIGH'
                                  ? 'warning'
                                  : 'muted'
                            }
                          >
                            {item.priority}
                          </Badge>
                          <span className="text-sm font-medium text-white">{item.title}</span>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.businessReason}</p>
                        <p className="mt-1 text-xs leading-5 text-slate-300">{item.action}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {data.limitations.length > 0 ? (
              <div className="rounded-xl border border-border/60 bg-muted/10 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Known limitations
                </p>
                <ul className="mt-2 space-y-1 text-xs leading-5 text-muted-foreground">
                  {data.limitations.map((limitation) => (
                    <li key={limitation}>• {limitation}</li>
                  ))}
                </ul>
              </div>
            ) : null}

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

function FactorList({
  title,
  icon,
  factors,
  empty,
}: {
  title: string;
  icon: React.ReactNode;
  factors: RiskFactor[];
  empty: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {factors.length === 0 ? (
          <p className="text-xs text-muted-foreground">{empty}</p>
        ) : (
          <ul className="space-y-2">
            {factors.map((factor) => (
              <li key={factor.key} className="flex items-start justify-between gap-2 text-xs">
                <span className="text-slate-300">{factor.label}</span>
                <span className="font-medium text-white">
                  {factor.score !== null ? factor.score : '—'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
