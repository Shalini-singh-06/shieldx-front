import { useState } from 'react';
import { Briefcase, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import {
  fetchBusinessImpact,
  type BusinessImpactResponse,
  type ExecutiveIncidentStatus,
  type ExecutiveSeverity,
} from '@/services/api/executive';
import {
  ExecutiveFilters,
  executiveFilterKey,
  executiveQueryFromFilters,
  type ExecutiveFilterValue,
} from '@/components/executive/ExecutiveFilters';
import { ExecutiveSeverityBadge, ExecutiveStatusBadge } from '@/components/executive/ExecutiveBadges';
import { IncidentDetailDialog } from '@/components/executive/IncidentDetailDialog';
import { useExecutiveWebsites } from '@/components/executive/useExecutiveWebsites';
import { formatDateTime } from '@/lib/utils';

const PAGE_SIZE = 20;

export function BusinessImpactPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const websites = useExecutiveWebsites(organizationId);
  const [filter, setFilter] = useState<ExecutiveFilterValue>({ range: '30d' });
  const [severity, setSeverity] = useState<ExecutiveSeverity | 'all'>('all');
  const [status, setStatus] = useState<ExecutiveIncidentStatus | 'all'>('all');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const query = {
    ...executiveQueryFromFilters(filter),
    limit: PAGE_SIZE,
    offset,
    ...(severity !== 'all' ? { severity } : {}),
    ...(status !== 'all' ? { status } : {}),
  };

  const impact = useApiResource<BusinessImpactResponse>(
    organizationId
      ? executiveFilterKey(`${organizationId}:executive:business-impact`, filter) +
        `:${severity}:${status}:${offset}`
      : null,
    (signal) => fetchBusinessImpact(organizationId as string, query, signal),
  );

  const data = impact.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Business Impact"
        description="Executive-friendly view of recorded incidents. Financial loss and customer-data exposure are not asserted unless confirmed by evidence."
        actions={<ExecutiveFilters value={filter} onChange={(next) => { setFilter(next); setOffset(0); }} websites={websites} />}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select value={severity} onValueChange={(next) => { setSeverity(next as ExecutiveSeverity | 'all'); setOffset(0); }}>
          <SelectTrigger className="h-9 w-[160px]">
            <SelectValue placeholder="Severity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All severities</SelectItem>
            <SelectItem value="CRITICAL">Critical</SelectItem>
            <SelectItem value="HIGH">High</SelectItem>
            <SelectItem value="MEDIUM">Medium</SelectItem>
            <SelectItem value="LOW">Low</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(next) => { setStatus(next as ExecutiveIncidentStatus | 'all'); setOffset(0); }}>
          <SelectTrigger className="h-9 w-[160px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="OPEN">Open</SelectItem>
            <SelectItem value="INVESTIGATING">Investigating</SelectItem>
            <SelectItem value="CONTAINED">Contained</SelectItem>
            <SelectItem value="RESOLVED">Resolved</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataState loading={impact.loading} error={impact.error} onRetry={impact.refresh}>
        {data ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Briefcase className="h-4 w-4 text-sky-300" />
                Recorded incidents in period
              </CardTitle>
              <CardDescription>
                {data.total} incident{data.total === 1 ? '' : 's'} · {formatDateTime(data.period.from)} to{' '}
                {formatDateTime(data.period.to)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-0">
              {data.items.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={Briefcase}
                    title="No incidents in this period"
                    description="No recorded incidents match the selected period and filters."
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Incident</TableHead>
                      <TableHead>Severity</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden md:table-cell">Detected</TableHead>
                      <TableHead className="hidden lg:table-cell">Business impact</TableHead>
                      <TableHead className="text-right">Detail</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.map((incident) => (
                      <TableRow key={incident.id}>
                        <TableCell>
                          <p className="font-medium text-white">{incident.title}</p>
                          <p className="text-xs text-muted-foreground">{incident.websiteName}</p>
                        </TableCell>
                        <TableCell>
                          <ExecutiveSeverityBadge severity={incident.severity} />
                        </TableCell>
                        <TableCell>
                          <ExecutiveStatusBadge status={incident.status} />
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap text-xs text-muted-foreground md:table-cell">
                          {formatDateTime(incident.detectedAt)}
                        </TableCell>
                        <TableCell className="hidden max-w-xs text-xs text-muted-foreground lg:table-cell">
                          {incident.potentialBusinessImpact}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelected(incident.id);
                              setOpen(true);
                            }}
                          >
                            <Eye className="mr-1 h-3.5 w-3.5" />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              <div className="flex items-center justify-between px-5 pb-4 text-xs text-muted-foreground">
                <span>
                  Showing {data.offset + 1}–{Math.min(data.offset + data.limit, data.total)} of {data.total}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={offset === 0}
                    onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={offset + PAGE_SIZE >= data.total}
                    onClick={() => setOffset(offset + PAGE_SIZE)}
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </DataState>

      <p className="text-[10px] leading-4 text-muted-foreground">
        Business impact text is generated only from recorded incident and asset data. Where the impact
        is unknown it is stated as not confirmed rather than estimated.
      </p>

      {organizationId ? (
        <IncidentDetailDialog
          organizationId={organizationId}
          incidentId={selected}
          open={open}
          onOpenChange={setOpen}
        />
      ) : null}
    </div>
  );
}
