import { useDeferredValue, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  CircleAlert,
  Clock,
  FileBarChart,
  Plus,
  RefreshCw,
  ShieldQuestion,
  SlidersHorizontal,
  Timer,
  UserRound,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { Pagination } from '@/components/common/Pagination';
import { IncidentStatusBadge, PriorityBadge, SeverityBadge, SlaBadge } from '@/components/common/Badges';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import { useExecutiveWebsites } from '@/components/executive/useExecutiveWebsites';
import {
  fetchIncidentAnalytics,
  fetchIncidents,
  fetchTeams,
  type ApiIncidentAnalytics,
  type ApiIncidentPriority,
  type ApiIncidentStatus,
  type ApiSeverity,
} from '@/services/api/incidents';
import { fetchMembers } from '@/services/api/members';
import { CreateIncidentDialog } from './IncidentDialogs';
import { INCIDENT_PRIORITY_OPTIONS, SEVERITY_OPTIONS, formatDuration, memberOptions, toDomainSeverity, toDomainStatus } from '@/lib/incidents';
import { formatDateTime, formatNumber } from '@/lib/utils';

const PAGE_SIZE = 20;

const STATUS_TABS: Array<{ value: ApiIncidentStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'OPEN', label: 'New' },
  { value: 'ACKNOWLEDGED', label: 'Acknowledged' },
  { value: 'INVESTIGATING', label: 'Investigating' },
  { value: 'CONTAINED', label: 'Contained' },
  { value: 'REOPENED', label: 'Reopened' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'FALSE_POSITIVE', label: 'False positive' },
];

export function SecurityIncidentsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const navigate = useNavigate();
  const { can } = usePermissions();
  const websites = useExecutiveWebsites(organizationId);

  const [status, setStatus] = useState<ApiIncidentStatus | 'all'>('all');
  const [severity, setSeverity] = useState<ApiSeverity | 'all'>('all');
  const [priority, setPriority] = useState<ApiIncidentPriority | 'all'>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [slaBreached, setSlaBreached] = useState(false);
  const [unassigned, setUnassigned] = useState(false);
  const [sortBy, setSortBy] = useState<'detectedAt' | 'updatedAt' | 'severity' | 'priority'>(
    'detectedAt',
  );
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const query = useMemo(
    () => ({
      ...(status !== 'all' ? { status } : {}),
      ...(severity !== 'all' ? { severity } : {}),
      ...(priority !== 'all' ? { priority } : {}),
      ...(deferredSearch.trim() ? { search: deferredSearch.trim() } : {}),
      ...(slaBreached ? { slaBreached: true } : {}),
      ...(unassigned ? { unassigned: true } : {}),
      sortBy,
      sortDir: 'desc' as const,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
    [status, severity, priority, deferredSearch, slaBreached, unassigned, sortBy, page],
  );

  const resource = useApiResource(
    organizationId ? `${organizationId}:incidents:${JSON.stringify(query)}` : null,
    (signal) => fetchIncidents(organizationId as string, query, signal),
  );

  const analytics = useApiResource<ApiIncidentAnalytics>(
    organizationId ? `${organizationId}:incident-analytics` : null,
    (signal) => fetchIncidentAnalytics(organizationId as string, {}, signal),
  );

  const directory = useApiResource(
    organizationId ? `${organizationId}:incident-directory` : null,
    async (signal) => {
      const [members, teams] = await Promise.all([
        fetchMembers(organizationId as string, { limit: 200 }, signal),
        fetchTeams(organizationId as string, signal),
      ]);
      return { members: memberOptions(members.members), teams };
    },
  );

  const incidents = resource.data?.items ?? [];
  const total = resource.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const stats = analytics.data;

  const resetFilters = () => {
    setStatus('all');
    setSeverity('all');
    setPriority('all');
    setSearch('');
    setSlaBreached(false);
    setUnassigned(false);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Security Incidents"
        description="Enterprise incident queue: triage, assignment, investigation, evidence, remediation and post-incident reporting. All data is organization-scoped."
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link to="/incidents/reports">
                <FileBarChart className="h-4 w-4" />
                Post-incident reports
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to="/incidents/sla">
                <SlidersHorizontal className="h-4 w-4" />
                SLA settings
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => {
              resource.refresh();
              analytics.refresh();
            }}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            {can('incident:write') ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                New incident
              </Button>
            ) : null}
          </>
        }
      />

      <DataState
        loading={analytics.loading && !analytics.data}
        error={analytics.error}
        onRetry={analytics.refresh}
        skeleton={<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" />}
      >
        {stats ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Active incidents"
              value={formatNumber(stats.totals.active)}
              icon={CircleAlert}
              tone="rose"
              hint={`${formatNumber(stats.totals.all)} total recorded`}
            />
            <StatCard
              label="Unassigned"
              value={formatNumber(stats.totals.unassigned)}
              icon={UserRound}
              tone="amber"
              hint="Awaiting an owner"
            />
            <StatCard
              label="SLA breaches"
              value={formatNumber(stats.sla.resolutionBreached)}
              icon={Timer}
              tone="violet"
              hint={`${formatNumber(stats.sla.acknowledgementBreached)} acknowledgement breaches`}
            />
            <StatCard
              label="Mean time to resolve"
              value={formatDuration(stats.mttrMs)}
              icon={Clock}
              tone="sky"
              hint={`MTTA ${formatDuration(stats.mttaMs)}`}
            />
          </div>
        ) : null}
      </DataState>

      <Card>
        <div className="flex flex-col gap-3 border-b border-border/60 p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="-mx-1 overflow-x-auto pb-1">
              <Tabs
                value={status}
                onValueChange={(value) => {
                  setStatus(value as ApiIncidentStatus | 'all');
                  setPage(1);
                }}
              >
                <TabsList className="w-max">
                  {STATUS_TABS.map((tab) => (
                    <TabsTrigger key={tab.value} value={tab.value}>
                      {tab.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Search number, title or assignee…"
              className="w-full xl:w-80"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={severity}
              onValueChange={(value) => {
                setSeverity(value as ApiSeverity | 'all');
                setPage(1);
              }}
            >
              <SelectTrigger className="h-8 w-40 text-xs">
                <SelectValue placeholder="Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All severities</SelectItem>
                {SEVERITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={priority}
              onValueChange={(value) => {
                setPriority(value as ApiIncidentPriority | 'all');
                setPage(1);
              }}
            >
              <SelectTrigger className="h-8 w-40 text-xs">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                {INCIDENT_PRIORITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.value} — {option.label.split('— ')[1]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={sortBy}
              onValueChange={(value) => {
                setSortBy(value as typeof sortBy);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-8 w-44 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="detectedAt">Newest detected</SelectItem>
                <SelectItem value="updatedAt">Recently updated</SelectItem>
                <SelectItem value="severity">Highest severity</SelectItem>
                <SelectItem value="priority">Highest priority</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant={slaBreached ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => {
                setSlaBreached((value) => !value);
                setPage(1);
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              SLA breached
            </Button>
            <Button
              variant={unassigned ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => {
                setUnassigned((value) => !value);
                setPage(1);
              }}
            >
              <Users className="h-3.5 w-3.5" />
              Unassigned
            </Button>
          </div>
        </div>

        <DataState
          loading={resource.loading && !resource.data}
          error={resource.error}
          onRetry={resource.refresh}
        >
          {incidents.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={ShieldQuestion}
                title={total === 0 ? 'No incidents recorded' : 'No incidents match these filters'}
                description={
                  total === 0
                    ? 'Create an incident manually or let detections correlate into the queue.'
                    : 'Adjust the status, severity, priority or search filters.'
                }
                action={
                  total === 0 && can('incident:write') ? (
                    <Button size="sm" onClick={() => setCreateOpen(true)}>
                      <Plus className="h-4 w-4" />
                      New incident
                    </Button>
                  ) : total > 0 ? (
                    <Button size="sm" variant="outline" onClick={resetFilters}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {incidents.map((incident) => (
                <li key={incident.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/incidents/${incident.id}`)}
                    className="flex w-full flex-col gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <SeverityBadge severity={toDomainSeverity(incident.severity)} />
                        <PriorityBadge priority={incident.priority} />
                        <IncidentStatusBadge status={toDomainStatus(incident.status)} />
                        {incident.status === 'RESOLVED' || incident.status === 'CLOSED' ? null : (
                          <SlaBadge
                            breached={
                              incident.sla.resolutionBreached ||
                              incident.sla.acknowledgementBreached
                            }
                            state={incident.sla.state}
                          />
                        )}
                        {incident.mergedIntoId ? <Badge variant="muted">Merged</Badge> : null}
                      </div>
                      <p className="flex flex-wrap items-baseline gap-2 text-sm font-medium text-slate-200">
                        <span className="font-mono text-xs text-muted-foreground">
                          {incident.incidentNumber}
                        </span>
                        {incident.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
                        <span>{incident.website?.domain ?? 'Unlinked website'}</span>
                        <span className="flex items-center gap-1">
                          <UserRound className="h-3 w-3" />
                          {incident.assignedTo?.email ?? incident.team?.name ?? 'Unassigned'}
                        </span>
                        <span>Detected {formatDateTime(incident.detectedAt)}</span>
                        <span>
                          {incident.sla.resolutionBreached
                            ? 'Resolution SLA breached'
                            : `Resolve due ${formatDateTime(incident.sla.resolutionDueAt)}`}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DataState>

        {total > 0 ? (
          <Pagination
            page={page}
            pageCount={pageCount}
            from={total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
            to={Math.min(page * PAGE_SIZE, total)}
            total={total}
            onPageChange={setPage}
            label="incidents"
          />
        ) : null}
      </Card>

      {organizationId && can('incident:write') ? (
        <CreateIncidentDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          organizationId={organizationId}
          members={directory.data?.members ?? []}
          teams={directory.data?.teams ?? []}
          websites={websites}
          onCreated={(incident) => {
            resource.refresh();
            analytics.refresh();
            navigate(`/incidents/${incident.id}`);
          }}
        />
      ) : null}
    </div>
  );
}
