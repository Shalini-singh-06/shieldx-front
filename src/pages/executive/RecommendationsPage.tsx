import { useState } from 'react';
import { Lightbulb, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import {
  fetchExecutiveRecommendations,
  type ExecutiveRecommendation,
  type RecommendationsResponse,
} from '@/services/api/executive';
import {
  ExecutiveFilters,
  executiveFilterKey,
  executiveQueryFromFilters,
  type ExecutiveFilterValue,
} from '@/components/executive/ExecutiveFilters';
import { useExecutiveWebsites } from '@/components/executive/useExecutiveWebsites';
import { formatDateTime } from '@/lib/utils';

const PRIORITIES: Array<'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'> = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export function RecommendationsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const websites = useExecutiveWebsites(organizationId);
  const [filter, setFilter] = useState<ExecutiveFilterValue>({ range: '30d' });
  const query = executiveQueryFromFilters(filter);

  const recommendations = useApiResource<RecommendationsResponse>(
    organizationId ? executiveFilterKey(`${organizationId}:executive:recommendations`, filter) : null,
    (signal) => fetchExecutiveRecommendations(organizationId as string, query, signal),
  );

  const data = recommendations.data;
  const grouped = PRIORITIES.map((priority) => ({
    priority,
    items: (data?.items ?? []).filter((item) => item.priority === priority),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Recommendations"
        description="Prioritized actions derived from recorded gaps. These are advisory only — ShieldX does not change production configuration automatically."
        actions={<ExecutiveFilters value={filter} onChange={setFilter} websites={websites} />}
      />

      <DataState loading={recommendations.loading} error={recommendations.error} onRetry={recommendations.refresh}>
        {data ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {PRIORITIES.map((priority) => (
                <div key={priority} className="rounded-xl border border-border/80 bg-card/70 p-4">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {priority}
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">{data.countsByPriority[priority] ?? 0}</p>
                </div>
              ))}
            </div>

            {data.items.length === 0 ? (
              <EmptyState
                icon={Lightbulb}
                title="No recommendations"
                description="No stored gaps currently require action in this period. This is an honest empty state, not a guarantee that no risk exists."
              />
            ) : (
              grouped.map((group) => (
                <Card key={group.priority}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Lightbulb className="h-4 w-4 text-amber-300" />
                      {group.priority} priority
                      <Badge variant="muted">{group.items.length}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 md:grid-cols-2">
                    {group.items.map((item) => (
                      <RecommendationCard key={item.id} item={item} />
                    ))}
                  </CardContent>
                </Card>
              ))
            )}

            <p className="text-[10px] leading-4 text-muted-foreground">
              {data.note} Generated {formatDateTime(data.generatedAt)}.
            </p>
          </div>
        ) : null}
      </DataState>
    </div>
  );
}

function RecommendationCard({ item }: { item: ExecutiveRecommendation }) {
  return (
    <div className="space-y-2 rounded-lg border border-border/70 bg-card/40 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant={
            item.riskLevel === 'CRITICAL'
              ? 'destructive'
              : item.riskLevel === 'HIGH'
                ? 'warning'
                : 'muted'
          }
        >
          {item.riskLevel} risk
        </Badge>
        <span className="text-sm font-medium text-white">{item.title}</span>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">{item.businessReason}</p>
      <p className="rounded-md border border-border/60 bg-muted/20 p-2 text-xs leading-5 text-slate-300">
        <span className="font-medium text-white">Action: </span>
        {item.action}
      </p>
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <ShieldAlert className="h-3 w-3" />
          {item.assetName}
        </span>
        <span>Owner: {item.owner}</span>
        <Badge variant="muted">{item.status}</Badge>
      </div>
      {item.evidence.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {item.evidence.map((evidence) => (
            <span
              key={evidence.label}
              className="rounded border border-border/60 px-1.5 py-0.5 text-[10px] text-muted-foreground"
            >
              {evidence.label}: {evidence.value}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
