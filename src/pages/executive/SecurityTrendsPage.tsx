import { useMemo, useState } from 'react';
import { LineChart } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import { fetchExecutiveTrends, type TrendsResponse } from '@/services/api/executive';
import {
  ExecutiveFilters,
  executiveFilterKey,
  executiveQueryFromFilters,
  type ExecutiveFilterValue,
} from '@/components/executive/ExecutiveFilters';
import { useExecutiveWebsites } from '@/components/executive/useExecutiveWebsites';
import { ExecutiveTrendChart } from '@/components/executive/ExecutiveTrendChart';
import { formatDateTime, formatNumber } from '@/lib/utils';

interface Row {
  [key: string]: string | number | null;
  label: string;
  riskScore: number | null;
  attacks: number;
  blocked: number;
  challenged: number;
  allowed: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  detected: number;
  resolved: number;
  coverage: number | null;
  findings: number;
  resolutionHours: number | null;
}

export function SecurityTrendsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const websites = useExecutiveWebsites(organizationId);
  const [filter, setFilter] = useState<ExecutiveFilterValue>({ range: '30d' });
  const query = executiveQueryFromFilters(filter);

  const trends = useApiResource<TrendsResponse>(
    organizationId ? executiveFilterKey(`${organizationId}:executive:trends`, filter) : null,
    (signal) => fetchExecutiveTrends(organizationId as string, query, signal),
  );

  const rows: Row[] = useMemo(() => {
    return (trends.data?.series ?? []).map((point) => ({
      label: point.label,
      riskScore: point.riskScore,
      attacks: point.attacks,
      blocked: point.blockedRequests,
      challenged: point.challengedRequests,
      allowed: point.allowedRequests,
      critical: point.incidents.critical,
      high: point.incidents.high,
      medium: point.incidents.medium,
      low: point.incidents.low,
      detected: point.incidents.detected,
      resolved: point.incidents.resolved,
      coverage: point.protectionCoverage,
      findings: point.highRiskFindings,
      resolutionHours: point.averageResolutionHours,
    }));
  }, [trends.data]);

  const data = trends.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Security Trends"
        description="Risk, attack volume, incidents and coverage over time. Risk score is recalculated for each bucket using data as of that point."
        meta={data ? <Badge variant="outline">{data.bucket} buckets</Badge> : undefined}
        actions={<ExecutiveFilters value={filter} onChange={setFilter} websites={websites} />}
      />

      <DataState loading={trends.loading} error={trends.error} onRetry={trends.refresh}>
        {data ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryCard label="Attacks detected" value={formatNumber(data.totals.attacks)} />
              <SummaryCard label="Requests blocked" value={formatNumber(data.totals.blockedRequests)} />
              <SummaryCard label="Requests allowed" value={formatNumber(data.totals.allowedRequests)} />
              <SummaryCard label="Incidents resolved" value={formatNumber(data.totals.incidentsResolved)} />
            </div>

            <ChartCard title="Risk score over time" description="Overall security score per bucket. Gaps mean insufficient data for that bucket.">
              <ExecutiveTrendChart
                data={rows}
                series={[{ key: 'riskScore', label: 'Risk score' }]}
                yFormatter={(value) => String(Math.round(value))}
              />
            </ChartCard>

            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard title="Attacks and traffic" description="Recorded attack volume against blocked, challenged and allowed requests.">
                <ExecutiveTrendChart
                  data={rows}
                  series={[
                    { key: 'attacks', label: 'Attacks', color: '#f87171' },
                    { key: 'blocked', label: 'Blocked', color: '#fb923c' },
                    { key: 'challenged', label: 'Challenged', color: '#fbbf24' },
                    { key: 'allowed', label: 'Allowed', color: '#34d399' },
                  ]}
                />
              </ChartCard>

              <ChartCard title="Incidents by severity" description="Incidents detected per bucket by severity.">
                <ExecutiveTrendChart
                  data={rows}
                  series={[
                    { key: 'critical', label: 'Critical', color: '#f87171' },
                    { key: 'high', label: 'High', color: '#fb923c' },
                    { key: 'medium', label: 'Medium', color: '#fbbf24' },
                    { key: 'low', label: 'Low', color: '#60a5fa' },
                  ]}
                />
              </ChartCard>

              <ChartCard title="Protection coverage" description="Share of endpoints/websites with verified protection per bucket.">
                <ExecutiveTrendChart
                  data={rows}
                  series={[{ key: 'coverage', label: 'Coverage %', color: '#34d399' }]}
                  yFormatter={(value) => `${Math.round(value)}%`}
                />
              </ChartCard>

              <ChartCard title="Resolution trend" description="Average hours to resolve incidents per bucket.">
                <ExecutiveTrendChart
                  data={rows}
                  series={[{ key: 'resolutionHours', label: 'Avg resolution (h)', color: '#a78bfa' }]}
                  yFormatter={(value) => `${Math.round(value)}h`}
                />
              </ChartCard>
            </div>

            <ChartCard title="High-risk findings" description="Open high and critical findings recorded per bucket.">
              <ExecutiveTrendChart
                data={rows}
                series={[{ key: 'findings', label: 'High-risk findings', color: '#f472b6' }]}
              />
            </ChartCard>

            <p className="text-[10px] leading-4 text-muted-foreground">
              {data.note} Generated {formatDateTime(data.generatedAt)}. Per-bucket scores use incidents
              and findings as of the bucket end, protection as of verification time, and the current
              compliance/configuration snapshot; historical compliance states are not retained.
            </p>
          </div>
        ) : null}
      </DataState>
    </div>
  );
}

function ChartCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <LineChart className="h-4 w-4 text-emerald-300" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/80 bg-card/70 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}
