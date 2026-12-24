import { useState } from 'react';
import { ChevronLeft, ChevronRight, Clock3, Eye, Siren } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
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
  fetchExecutiveIncidents,
  type ExecutiveIncidentStatus,
  type ExecutiveSeverity,
  type IncidentSummaryResponse,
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
import { formatDateTime, formatNumber } from '@/lib/utils';

const PAGE_SIZE = 20;

export function IncidentSummaryPage() {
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

  const incidents = useApiResource<IncidentSummaryResponse>(
    organizationId
      ? executiveFilterKey(`${organizationId}:executive:incidents`, filter) +
        `:${severity}:${status}:${offset}`
      : null,
    (signal) => fetchExecutiveIncidents(organizationId as string, query, signal),
  );

  const data = incidents.data;
  const summary = data?.summary;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Incident Summary"
        description="Executive view of recorded incidents: severity, open items, resolution time and what needs attention."
        actions={<ExecutiveFilters value={filter} onChange={(next) => { setFilter(next); setOffset(0); }} websites={websites} />}
      />

      <DataState loading={incidents.loading} error={incidents.error} onRetry={incidents.refresh}>
        {data && summary ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Critical incidents" value={formatNumber(summary.critical)} icon={Siren} tone="rose" />
              <StatCard label="High incidents" value={formatNumber(summary.high)} icon={Siren} tone="amber" />
              <StatCard label="Open incidents" value={formatNumber(summary.open)} icon={Siren} tone="sky" />
              <StatCard label="Resolved" value={formatNumber(summary.resolvedInPeriod)} icon={Siren} tone="emerald" />
              <StatCard
                label="Avg resolution"
                value={summary.averageResolutionHours !== null ? `${summary.averageResolutionHours}h` : 'Insufficient Data'}
                icon={Clock3}
                tone="violet"
              />
              <StatCard
                label="Attention needed"
                value={formatNumber(summary.attentionNeeded)}
                icon={Siren}
                tone={summary.attentionNeeded > 0 ? 'rose' : 'slate'}
              />
              <StatCard label="Investigating" value={formatNumber(summary.investigating)} icon={Siren} tone="amber" />
              <StatCard label="Contained" value={formatNumber(summary.contained)} icon={Siren} tone="sky" />
            </div>

            {data.attention.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Needs executive attention</CardTitle>
                  <CardDescription>Open critical and high incidents, or incidents open beyond target.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-2 md:grid-cols-2">
                  {data.attention.map((incident) => (
                    <button
                      key={incident.id}
                      type="button"
                      onClick={() => {
                        setSelected(incident.id);
                        setOpen(true);
                      }}
                      className="flex items-start justify-between gap-3 rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-left hover:border-rose-400/40"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <ExecutiveSeverityBadge severity={incident.severity} />
                          <span className="text-sm font-medium text-white">{incident.title}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {incident.potentialBusinessImpact}
                        </p>
                      </div>
                      <Eye className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">All incidents</CardTitle>
                  <CardDescription>{data.total} recorded in this period</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Select value={severity} onValueChange={(next) => { setSeverity(next as ExecutiveSeverity | 'all'); setOffset(0); }}>
                    <SelectTrigger className="h-9 w-[150px]">
                      <SelectValue />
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
                    <SelectTrigger className="h-9 w-[150px]">
                      <SelectValue />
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
              </CardHeader>
              <CardContent className="space-y-4 p-0">
                {data.items.length === 0 ? (
                  <div className="p-5">
                    <EmptyState
                      icon={Siren}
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
                        <TableHead className="hidden lg:table-cell">Duration</TableHead>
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
                          <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                            {incident.durationHours !== null ? `${incident.durationHours}h` : '—'}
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
                    Showing {data.total === 0 ? 0 : data.offset + 1}–
                    {Math.min(data.offset + data.limit, data.total)} of {data.total}
                  </span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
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

            <p className="text-[10px] leading-4 text-muted-foreground">
              Generated {formatDateTime(data.generatedAt)}. Average resolution time is shown only when
              resolved incidents with recorded resolution timestamps exist.
            </p>
          </div>
        ) : null}
      </DataState>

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
