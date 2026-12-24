import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShieldQuestion,
  Trash2,
  Upload,
  UserRound,
  Users,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { IncidentStatusBadge, PriorityBadge, SeverityBadge, SlaBadge } from '@/components/common/Badges';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import { analyzeIncident, type AiAnalysis } from '@/services/api/ai';
import { downloadReport as downloadIncidentReport, decideReport } from '@/services/api/incidents';
import {
  addIncidentEvent,
  addNote,
  createTask,
  deleteEvidence,
  deleteTask,
  fetchIncident,
  fetchReports,
  fetchTeams,
  generateReport,
  linkSecurityEvents,
  relateIncident,
  requestEvidenceLink,
  unlinkSecurityEvent,
  updateTask,
  uploadEvidence,
  type ApiEvidence,
  type ApiIncidentDetail,
  type ApiIncidentPriority,
  type ApiReport,
  type ApiTask,
  type ApiTaskStatus,
} from '@/services/api/incidents';
import { fetchMembers } from '@/services/api/members';
import { AssignDialog, Field, MemberSelect, SeverityPriorityDialog, StatusDialog } from './IncidentDialogs';
import {
  INCIDENT_PRIORITY_OPTIONS,
  formatBytes,
  formatDuration,
  memberOptions,
  statusLabel,
  toDomainSeverity,
  toDomainStatus,
  type MemberOption,
} from '@/lib/incidents';
import { formatDateTime } from '@/lib/utils';

function property(label: string, value: React.ReactNode) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className="text-xs text-slate-200">{value}</span>
    </div>
  );
}

function textValue(value: string | null | undefined): string {
  return value && value.trim() ? value : '—';
}

export function IncidentDetailPage() {
  const { incidentId } = useParams<{ incidentId: string }>();
  const navigate = useNavigate();
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can } = usePermissions();

  const [tab, setTab] = useState('overview');
  const [dialog, setDialog] = useState<'status' | 'severity' | 'priority' | 'assign' | 'relate' | null>(
    null,
  );

  const resource = useApiResource<ApiIncidentDetail>(
    organizationId && incidentId ? `${organizationId}:incident:${incidentId}` : null,
    (signal) => fetchIncident(organizationId as string, incidentId as string, signal),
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

  const incident = resource.data;
  const members = directory.data?.members ?? [];
  const teams = directory.data?.teams ?? [];

  const refresh = () => {
    resource.refresh();
  };

  if (!organizationId || !incidentId) {
    return (
      <EmptyState
        icon={ShieldQuestion}
        title="Incident unavailable"
        description="Select an incident from the queue."
      />
    );
  }

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" className="-ml-2 w-fit" onClick={() => navigate('/incidents')}>
        <ArrowLeft className="h-4 w-4" />
        All incidents
      </Button>

      <DataState loading={resource.loading && !incident} error={resource.error} onRetry={resource.refresh}>
        {incident ? (
          <>
            <PageHeader
              title={incident.title}
              meta={
                <>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {incident.incidentNumber}
                  </Badge>
                  <IncidentStatusBadge status={toDomainStatus(incident.status)} />
                  <SeverityBadge severity={toDomainSeverity(incident.severity)} />
                  <PriorityBadge priority={incident.priority} />
                  <SlaBadge
                    breached={
                      incident.sla.resolutionBreached || incident.sla.acknowledgementBreached
                    }
                    state={incident.sla.state}
                  />
                </>
              }
              description={`Detected ${formatDateTime(incident.detectedAt)} · Source ${incident.detectionSource} · ${
                incident.website?.domain ?? 'No linked website'
              }`}
              actions={
                <>
                  <Button variant="outline" size="sm" onClick={refresh}>
                    <RefreshCw className="h-4 w-4" />
                    Refresh
                  </Button>
                  {can('incident:write') ? (
                    <Button variant="outline" size="sm" onClick={() => setDialog('status')}>
                      <ShieldCheck className="h-4 w-4" />
                      Change status
                    </Button>
                  ) : null}
                  {can('incident:write') ? (
                    <Button variant="outline" size="sm" onClick={() => setDialog('severity')}>
                      Severity
                    </Button>
                  ) : null}
                  {can('incident:write') ? (
                    <Button variant="outline" size="sm" onClick={() => setDialog('priority')}>
                      Priority
                    </Button>
                  ) : null}
                  {can('incident:assign') ? (
                    <Button variant="outline" size="sm" onClick={() => setDialog('assign')}>
                      <UserRound className="h-4 w-4" />
                      Assign
                    </Button>
                  ) : null}
                  {can('incident:write') ? (
                    <Button variant="outline" size="sm" onClick={() => setDialog('relate')}>
                      <Link2 className="h-4 w-4" />
                      Link / merge
                    </Button>
                  ) : null}
                </>
              }
            />

            {incident.mergedInto ? (
              <div className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                <AlertTriangle className="h-4 w-4" />
                This incident was merged into{' '}
                <Link className="underline" to={`/incidents/${incident.mergedInto.id}`}>
                  {incident.mergedInto.incidentNumber}
                </Link>
                . History is preserved on both records.
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Time elapsed"
                value={formatDuration(incident.sla.elapsedMs)}
                icon={Clock}
                tone="sky"
                hint={`Detected ${formatDateTime(incident.detectedAt)}`}
              />
              <StatCard
                label="Time to acknowledge"
                value={formatDuration(incident.sla.timeToAcknowledgeMs)}
                icon={CheckCircle2}
                tone={incident.sla.acknowledgementBreached ? 'rose' : 'emerald'}
                hint={
                  incident.sla.acknowledgementDueAt
                    ? `Target ${formatDateTime(incident.sla.acknowledgementDueAt)} · ${
                        incident.sla.policy.ackMinutes
                      }m`
                    : 'No target'
                }
              />
              <StatCard
                label="Time to resolve"
                value={formatDuration(incident.sla.timeToResolveMs)}
                icon={Clock}
                tone={incident.sla.resolutionBreached ? 'rose' : 'emerald'}
                hint={
                  incident.sla.resolutionDueAt
                    ? `Target ${formatDateTime(incident.sla.resolutionDueAt)} · ${
                        incident.sla.policy.resolveMinutes
                      }m`
                    : 'No target'
                }
              />
              <StatCard
                label="SLA remaining"
                value={
                  incident.sla.resolutionBreached
                    ? 'Breached'
                    : formatDuration(incident.sla.resolutionRemainingMs)
                }
                icon={AlertTriangle}
                tone={incident.sla.resolutionBreached ? 'rose' : 'amber'}
                hint={`${formatDuration(incident.sla.pausedMs)} paused (reopened/resolved time)`}
              />
            </div>

            <Tabs value={tab} onValueChange={setTab}>
              <div className="-mx-1 overflow-x-auto pb-1">
                <TabsList className="w-max">
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="investigation">Investigation</TabsTrigger>
                  <TabsTrigger value="evidence">
                    Evidence ({incident.evidence.length})
                  </TabsTrigger>
                  <TabsTrigger value="timeline">Timeline</TabsTrigger>
                  <TabsTrigger value="tasks">Tasks ({incident.tasks.length})</TabsTrigger>
                  <TabsTrigger value="report">Post-incident report</TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="overview">
                <OverviewTab incident={incident} />
              </TabsContent>
              <TabsContent value="investigation">
                <InvestigationTab
                  incident={incident}
                  organizationId={organizationId}
                  canWrite={can('incident:write')}
                  onRefresh={refresh}
                />
              </TabsContent>
              <TabsContent value="evidence">
                <EvidenceTab
                  incident={incident}
                  organizationId={organizationId}
                  canManage={can('incident:evidence')}
                  onRefresh={refresh}
                />
              </TabsContent>
              <TabsContent value="timeline">
                <TimelineTab
                  incident={incident}
                  organizationId={organizationId}
                  canWrite={can('incident:write')}
                  onRefresh={refresh}
                />
              </TabsContent>
              <TabsContent value="tasks">
                <TasksTab
                  incident={incident}
                  organizationId={organizationId}
                  members={members}
                  canWrite={can('incident:write')}
                  onRefresh={refresh}
                />
              </TabsContent>
              <TabsContent value="report">
                <ReportTab
                  incident={incident}
                  organizationId={organizationId}
                  canReport={can('incident:report')}
                  canFinalize={can('incident:close')}
                  onRefresh={refresh}
                />
              </TabsContent>
            </Tabs>

            <StatusDialog
              open={dialog === 'status'}
              onOpenChange={(open) => setDialog(open ? 'status' : null)}
              organizationId={organizationId}
              incident={incident}
              members={members}
              canClose={can('incident:close')}
              canReopen={can('incident:reopen')}
              canResolve={can('incident:resolve')}
              onUpdated={refresh}
            />
            <SeverityPriorityDialog
              open={dialog === 'severity'}
              onOpenChange={(open) => setDialog(open ? 'severity' : null)}
              organizationId={organizationId}
              incident={incident}
              mode="severity"
              onUpdated={refresh}
            />
            <SeverityPriorityDialog
              open={dialog === 'priority'}
              onOpenChange={(open) => setDialog(open ? 'priority' : null)}
              organizationId={organizationId}
              incident={incident}
              mode="priority"
              onUpdated={refresh}
            />
            <AssignDialog
              open={dialog === 'assign'}
              onOpenChange={(open) => setDialog(open ? 'assign' : null)}
              organizationId={organizationId}
              incident={incident}
              members={members}
              teams={teams}
              onUpdated={refresh}
            />
            <RelateDialog
              open={dialog === 'relate'}
              onOpenChange={(open) => setDialog(open ? 'relate' : null)}
              organizationId={organizationId}
              incident={incident}
              canMerge={can('incident:merge')}
              onUpdated={refresh}
            />
          </>
        ) : null}
      </DataState>
    </div>
  );
}

function OverviewTab({ incident }: { incident: ApiIncidentDetail }) {
  const related = [
    ...incident.relationsFrom.map((relation) => ({
      id: relation.id,
      type: relation.relationType,
      incident: relation.related,
      reason: relation.reason,
    })),
    ...incident.relationsTo.map((relation) => ({
      id: relation.id,
      type: relation.relationType,
      incident: relation.incident,
      reason: relation.reason,
    })),
  ];
  const collaborators = incident.assignments.filter(
    (assignment) => assignment.assignmentType === 'COLLABORATOR',
  );

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
            <CardDescription>Description as recorded at detection.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-300">
              {textValue(incident.description)}
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {property('Detection source', incident.detectionSource)}
              {property('Environment', incident.environment ?? '—')}
              {property('Website', incident.website?.domain ?? 'No linked website')}
              {property('Primary owner', incident.assignedTo?.email ?? 'Unassigned')}
              {property('Team', incident.team?.name ?? 'No team')}
              {property('Correlation key', incident.correlationKey ?? '—')}
              {property('Reopen count', String(incident.reopenCount))}
              {property('Created', formatDateTime(incident.createdAt))}
              {property('Last updated', formatDateTime(incident.updatedAt))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Resolution record</CardTitle>
            <CardDescription>
              Captured when the incident was resolved or marked false positive.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-300">
            {incident.status === 'FALSE_POSITIVE' ? (
              <div>
                <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  False-positive reason
                </p>
                <p className="whitespace-pre-wrap">{textValue(incident.falsePositiveReason)}</p>
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  Resolution summary
                </p>
                <p className="whitespace-pre-wrap">{textValue(incident.resolutionSummary)}</p>
              </div>
              <div>
                <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  Root cause
                </p>
                <p className="whitespace-pre-wrap">{textValue(incident.rootCause)}</p>
              </div>
              <div>
                <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  Actions taken
                </p>
                <p className="whitespace-pre-wrap">{textValue(incident.actionsTaken)}</p>
              </div>
              <div>
                <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  Remaining risks
                </p>
                <p className="whitespace-pre-wrap">{textValue(incident.remainingRisks)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status history</CardTitle>
            <CardDescription>Append-only record of every state transition.</CardDescription>
          </CardHeader>
          <CardContent>
            {incident.statusHistory.length === 0 ? (
              <p className="text-xs text-muted-foreground">No status history recorded.</p>
            ) : (
              <ol className="space-y-3 border-l border-border/70 pl-4">
                {incident.statusHistory.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full border border-primary bg-primary" />
                    <p className="text-xs text-slate-300">
                      {entry.fromStatus ? `${statusLabel(entry.fromStatus)} → ` : ''}
                      {statusLabel(entry.toStatus)}
                    </p>
                    {entry.reason ? (
                      <p className="text-[11px] text-muted-foreground">{entry.reason}</p>
                    ) : null}
                    <p className="text-[10px] text-muted-foreground">
                      {entry.actor?.email ?? 'system'} · {formatDateTime(entry.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Team</CardTitle>
            <CardDescription>Primary owner, team and collaborators.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Primary</span>
              <span className="text-slate-200">{incident.assignedTo?.email ?? 'Unassigned'}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Team</span>
              <span className="text-slate-200">{incident.team?.name ?? 'No team'}</span>
            </div>
            <div className="space-y-1">
              <span className="text-muted-foreground">Collaborators</span>
              {collaborators.length === 0 ? (
                <p className="text-slate-300">None recorded</p>
              ) : (
                <ul className="space-y-1">
                  {collaborators.map((assignment) => (
                    <li key={assignment.id} className="flex items-center gap-1 text-slate-200">
                      <Users className="h-3 w-3" />
                      {assignment.assignee?.email ?? assignment.team?.name ?? 'Unknown'}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Related incidents</CardTitle>
            <CardDescription>Links and merge relationships.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {related.length === 0 && incident.mergedFrom.length === 0 ? (
              <p className="text-xs text-muted-foreground">No related incidents.</p>
            ) : (
              <>
                {incident.mergedFrom.map((source) => (
                  <Link
                    key={source.id}
                    to={`/incidents/${source.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/10 px-2.5 py-2 text-xs hover:bg-muted/20"
                  >
                    <span className="truncate">
                      <Badge variant="warning" className="mr-2">Merged from</Badge>
                      {source.incidentNumber} · {source.title}
                    </span>
                  </Link>
                ))}
                {related.map((relation) => (
                  <Link
                    key={relation.id}
                    to={`/incidents/${relation.incident?.id ?? ''}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/10 px-2.5 py-2 text-xs hover:bg-muted/20"
                  >
                    <span className="truncate">
                      <Badge variant={relation.type === 'MERGE' ? 'violet' : 'info'} className="mr-2">
                        {relation.type}
                      </Badge>
                      {relation.incident?.incidentNumber} · {relation.incident?.title}
                    </span>
                  </Link>
                ))}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Affected assets</CardTitle>
            <CardDescription>Assets linked through this incident.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-slate-300">
            <p>{incident.website ? `${incident.website.name} · ${incident.website.domain}` : 'No website linked'}</p>
            <p className="text-muted-foreground">
              {incident.eventLinks.length} related security event
              {incident.eventLinks.length === 1 ? '' : 's'}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function InvestigationTab({
  incident,
  organizationId,
  canWrite,
  onRefresh,
}: {
  incident: ApiIncidentDetail;
  organizationId: string;
  canWrite: boolean;
  onRefresh: () => void;
}) {
  const [note, setNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [eventIds, setEventIds] = useState('');
  const [linking, setLinking] = useState(false);
  const [analysis, setAnalysis] = useState<AiAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const { can } = usePermissions();

  const submitNote = async () => {
    if (note.trim().length === 0) return;
    setSavingNote(true);
    try {
      await addNote(organizationId, incident.id, { content: note.trim() });
      toast.success('Investigation note added');
      setNote('');
      onRefresh();
    } catch (failure) {
      toast.error('Note could not be saved', { description: messageFromError(failure) });
    } finally {
      setSavingNote(false);
    }
  };

  const linkEvents = async () => {
    const ids = eventIds
      .split(/[\s,]+/)
      .map((value) => value.trim())
      .filter(Boolean);
    if (ids.length === 0) {
      toast.error('Enter at least one security event id');
      return;
    }
    setLinking(true);
    try {
      await linkSecurityEvents(organizationId, incident.id, ids);
      toast.success('Security events linked');
      setEventIds('');
      onRefresh();
    } catch (failure) {
      toast.error('Events could not be linked', { description: messageFromError(failure) });
    } finally {
      setLinking(false);
    }
  };

  const runAnalysis = async () => {
    setAnalyzing(true);
    try {
      const result = await analyzeIncident(organizationId, {
        incidentId: incident.id,
        windowMinutes: 1440,
      });
      setAnalysis(result);
      if (result.status === 'INSUFFICIENT_EVIDENCE') {
        toast.warning('AI analysis returned insufficient evidence');
      } else {
        toast.success('AI analysis completed');
      }
    } catch (failure) {
      toast.error('AI analysis failed', { description: messageFromError(failure) });
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Investigation notes</CardTitle>
            <CardDescription>Notes are recorded against this incident only.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {canWrite ? (
              <div className="space-y-2">
                <Textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={3}
                  placeholder="Findings, hypotheses, confirmations…"
                />
                <div className="flex justify-end">
                  <Button size="sm" onClick={() => void submitNote()} disabled={savingNote || !note.trim()}>
                    {savingNote ? <Loader2 className="animate-spin" /> : <Plus className="h-4 w-4" />}
                    Add note
                  </Button>
                </div>
              </div>
            ) : null}
            {incident.notes.length === 0 ? (
              <p className="text-xs text-muted-foreground">No investigation notes yet.</p>
            ) : (
              <ul className="space-y-3">
                {incident.notes.map((entry) => (
                  <li key={entry.id} className="rounded-lg border border-border/60 bg-muted/10 p-3">
                    <p className="whitespace-pre-wrap text-xs leading-5 text-slate-300">
                      {entry.content}
                    </p>
                    <p className="mt-2 text-[10px] text-muted-foreground">
                      {entry.author?.email ?? 'system'} · {formatDateTime(entry.createdAt)}
                      {entry.editedAt ? ` · edited ${formatDateTime(entry.editedAt)}` : ''}
                    </p>
                    {entry.evidenceRefs.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {entry.evidenceRefs.map((ref) => (
                          <Badge key={ref} variant="outline" className="font-mono text-[9px]">
                            {ref}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Related security events</CardTitle>
            <CardDescription>
              {incident.eventLinks.length} events linked from Security Events and detections.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {canWrite ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={eventIds}
                  onChange={(event) => setEventIds(event.target.value)}
                  placeholder="Security event UUIDs (comma separated)"
                />
                <Button
                  variant="outline"
                  onClick={() => void linkEvents()}
                  disabled={linking || !eventIds.trim()}
                >
                  {linking ? <Loader2 className="animate-spin" /> : <Link2 className="h-4 w-4" />}
                  Link events
                </Button>
              </div>
            ) : null}
            {incident.eventLinks.length === 0 ? (
              <p className="text-xs text-muted-foreground">No related events linked.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {incident.eventLinks.map((link) => (
                  <li key={link.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate text-xs text-slate-200">
                        {link.securityEvent.category} · {link.securityEvent.action} ·{' '}
                        {link.securityEvent.path}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatDateTime(link.securityEvent.occurredAt)} ·{' '}
                        {link.securityEvent.sourceIp ?? 'unknown IP'} ·{' '}
                        {link.securityEvent.country ?? '—'} · {link.securityEvent.severity}
                      </p>
                    </div>
                    <Button variant="ghost" size="icon-sm" asChild>
                      <Link to={`/investigation/${link.securityEvent.id}`} aria-label="Open event">
                        <ShieldQuestion className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    {canWrite ? (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Unlink event"
                        onClick={async () => {
                          try {
                            await unlinkSecurityEvent(organizationId, incident.id, link.id);
                            toast.success('Event unlinked');
                            onRefresh();
                          } catch (failure) {
                            toast.error('Event could not be unlinked', {
                              description: messageFromError(failure),
                            });
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BrainCircuit className="h-4 w-4" />
              AI Analyst
            </CardTitle>
            <CardDescription>
              Advisory only. Analysis never changes status, closes incidents or executes remediation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {can('ai:write') ? (
              <Button size="sm" onClick={() => void runAnalysis()} disabled={analyzing}>
                {analyzing ? <Loader2 className="animate-spin" /> : <BrainCircuit className="h-4 w-4" />}
                Analyze incident
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">
                Running analysis requires the ai:write permission.
              </p>
            )}

            {analysis ? (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={analysis.status === 'COMPLETED' ? 'default' : 'warning'}>
                    {analysis.status.replace('_', ' ')}
                  </Badge>
                  {analysis.simulated ? <Badge variant="muted">Simulated provider</Badge> : null}
                  <span className="text-[10px] text-muted-foreground">
                    Confidence {(analysis.confidence * 100).toFixed(0)}%
                  </span>
                </div>
                <p className="whitespace-pre-wrap leading-5 text-slate-300">
                  {analysis.answer ?? analysis.summary}
                </p>
                {analysis.rootCauses.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Root-cause hypotheses
                    </p>
                    {analysis.rootCauses.map((cause, index) => (
                      <div key={index} className="rounded-lg border border-border/60 bg-muted/10 p-2">
                        <p className="text-slate-200">{cause.hypothesis}</p>
                        <p className="text-[10px] text-muted-foreground">
                          Hypothesis · confidence {(cause.confidence * 100).toFixed(0)}%
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
                {analysis.evidence.length > 0 ? (
                  <div>
                    <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      Evidence references
                    </p>
                    <ul className="space-y-1 text-[10px] text-muted-foreground">
                      {analysis.evidence.map((ref) => (
                        <li key={ref.id}>
                          {ref.kind}: {ref.description}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {analysis.missingEvidence.length > 0 ? (
                  <div>
                    <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      Missing evidence
                    </p>
                    <ul className="list-disc pl-4 text-[10px] text-muted-foreground">
                      {analysis.missingEvidence.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {analysis.caveats.length > 0 ? (
                  <ul className="list-disc pl-4 text-[10px] text-muted-foreground">
                    {analysis.caveats.map((caveat) => (
                      <li key={caveat}>{caveat}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assignment history</CardTitle>
            <CardDescription>Most recent assignments and reassignments.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {incident.assignments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No assignments recorded.</p>
            ) : (
              incident.assignments.slice(0, 8).map((assignment) => (
                <div key={assignment.id} className="text-[11px] text-slate-300">
                  <p>
                    {assignment.action} · {assignment.assignmentType.toLowerCase()} ·{' '}
                    {assignment.assignee?.email ?? assignment.team?.name ?? 'unknown'}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {assignment.assignedBy?.email ?? 'system'} · {formatDateTime(assignment.createdAt)}
                    {assignment.note ? ` · ${assignment.note}` : ''}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function EvidenceTab({
  incident,
  organizationId,
  canManage,
  onRefresh,
}: {
  incident: ApiIncidentDetail;
  organizationId: string;
  canManage: boolean;
  onRefresh: () => void;
}) {
  const [description, setDescription] = useState('');
  const [retentionDays, setRetentionDays] = useState('365');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ApiEvidence | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = async () => {
    if (!file) {
      toast.error('Choose a file to upload');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Evidence files must be 10 MB or smaller');
      return;
    }
    setUploading(true);
    try {
      const contentBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? '');
          resolve(result.includes(',') ? result.split(',')[1] : result);
        };
        reader.onerror = () => reject(reader.error ?? new Error('File could not be read'));
        reader.readAsDataURL(file);
      });
      const evidence = await uploadEvidence(organizationId, incident.id, {
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        contentBase64,
        description: description.trim() || undefined,
        retentionDays: Number(retentionDays) || undefined,
      });
      toast.success('Evidence uploaded', {
        description:
          evidence.status === 'AVAILABLE'
            ? 'Scan passed; file is available through short-lived signed links.'
            : `Scan status: ${evidence.status}`,
      });
      setFile(null);
      setDescription('');
      if (inputRef.current) inputRef.current.value = '';
      onRefresh();
    } catch (failure) {
      toast.error('Evidence upload failed', { description: messageFromError(failure) });
    } finally {
      setUploading(false);
    }
  };

  const openEvidence = async (evidence: ApiEvidence) => {
    try {
      const link = await requestEvidenceLink(organizationId, incident.id, evidence.id);
      window.open(link.url, '_blank', 'noopener,noreferrer');
    } catch (failure) {
      toast.error('Evidence link could not be created', {
        description: messageFromError(failure),
      });
    }
  };

  return (
    <div className="space-y-4">
      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Upload evidence</CardTitle>
            <CardDescription>
              Private storage, per-incident permissions, scan before availability and short-lived
              signed links. Scanning is a local simulated engine in this environment.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="File" hint="Maximum 10 MB. Type and size are validated by the API.">
                <Input
                  ref={inputRef}
                  type="file"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
              </Field>
              <Field label="Retention (days)">
                <Input
                  type="number"
                  min={1}
                  max={3650}
                  value={retentionDays}
                  onChange={(event) => setRetentionDays(event.target.value)}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Description">
                  <Input
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="What does this evidence show?"
                  />
                </Field>
              </div>
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => void upload()} disabled={uploading || !file}>
                {uploading ? <Loader2 className="animate-spin" /> : <Upload className="h-4 w-4" />}
                Upload evidence
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Evidence repository</CardTitle>
          <CardDescription>
            Files remain unavailable until their scan passes. Downloads always use short-lived
            signed links.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {incident.evidence.length === 0 ? (
            <EmptyState
              compact
              icon={FileText}
              title="No evidence uploaded"
              description="Upload logs, screenshots or artifacts to support the investigation."
            />
          ) : (
            <ul className="divide-y divide-border/60">
              {incident.evidence.map((evidence) => (
                <li key={evidence.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-xs font-medium text-slate-200">
                        {evidence.fileName}
                      </span>
                      <Badge
                        variant={
                          evidence.status === 'AVAILABLE'
                            ? 'default'
                            : evidence.status === 'QUARANTINED' || evidence.status === 'REJECTED'
                              ? 'destructive'
                              : 'warning'
                        }
                      >
                        {evidence.status.replace('_', ' ')}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">
                        {formatBytes(evidence.sizeBytes)}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {evidence.uploadedBy?.email ?? 'system'} · {formatDateTime(evidence.createdAt)} ·{' '}
                      scan {evidence.scanEngine}
                      {evidence.scanResult ? ` · ${evidence.scanResult}` : ''}
                    </p>
                    <p className="break-all font-mono text-[9px] text-muted-foreground">
                      sha256 {evidence.checksum}
                    </p>
                    {evidence.retentionUntil ? (
                      <p className="text-[10px] text-muted-foreground">
                        Retain until {formatDateTime(evidence.retentionUntil)}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={evidence.status !== 'AVAILABLE' || !canManage}
                      onClick={() => void openEvidence(evidence)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </Button>
                    {canManage ? (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Delete evidence"
                        onClick={() => setPendingDelete(evidence)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete evidence"
        description={`Delete ${pendingDelete?.fileName ?? 'this file'}? The action is audited and cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (!pendingDelete) return;
          void deleteEvidence(organizationId, incident.id, pendingDelete.id)
            .then(() => {
              toast.success('Evidence deleted');
              setPendingDelete(null);
              onRefresh();
            })
            .catch((failure: unknown) => {
              toast.error('Evidence could not be deleted', {
                description: messageFromError(failure),
              });
            });
        }}
      />
    </div>
  );
}

function TimelineTab({
  incident,
  organizationId,
  canWrite,
  onRefresh,
}: {
  incident: ApiIncidentDetail;
  organizationId: string;
  canWrite: boolean;
  onRefresh: () => void;
}) {
  const [message, setMessage] = useState('');
  const [type, setType] = useState('note');
  const [saving, setSaving] = useState(false);

  const addEntry = async () => {
    if (message.trim().length === 0) return;
    setSaving(true);
    try {
      await addIncidentEvent(organizationId, incident.id, {
        type: type.trim() || 'note',
        message: message.trim(),
      });
      toast.success('Timeline entry added');
      setMessage('');
      onRefresh();
    } catch (failure) {
      toast.error('Timeline entry could not be added', {
        description: messageFromError(failure),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            Integrity
          </CardTitle>
          <CardDescription>
            The timeline is append-only and hash-chained. The API verifies the chain on every read.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant={incident.timelineIntegrity.verified ? 'default' : 'destructive'}>
              {incident.timelineIntegrity.verified ? 'Chain verified' : 'Chain broken'}
            </Badge>
            <span className="text-muted-foreground">
              {incident.timelineIntegrity.checked} entries checked
              {incident.timelineIntegrity.brokenAtId
                ? ` · broken at ${incident.timelineIntegrity.brokenAtId}`
                : ''}
            </span>
          </div>
        </CardContent>
      </Card>

      {canWrite ? (
        <Card>
          <CardHeader>
            <CardTitle>Add manual entry</CardTitle>
            <CardDescription>
              Automatic events are also written by the API for status, assignment, evidence, task and
              report actions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
              <Input
                value={type}
                onChange={(event) => setType(event.target.value)}
                placeholder="type"
                maxLength={64}
              />
              <Textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={2}
                placeholder="What happened?"
              />
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => void addEntry()} disabled={saving || !message.trim()}>
                {saving ? <Loader2 className="animate-spin" /> : <Plus className="h-4 w-4" />}
                Add entry
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Timeline</CardTitle>
          <CardDescription>{incident.timeline.length} append-only entries.</CardDescription>
        </CardHeader>
        <CardContent>
          {incident.timeline.length === 0 ? (
            <p className="text-xs text-muted-foreground">No timeline entries recorded.</p>
          ) : (
            <ol className="space-y-3 border-l border-border/70 pl-4">
              {incident.timeline.map((entry, index) => (
                <li key={entry.id} className="relative">
                  <span
                    className={
                      index === incident.timeline.length - 1
                        ? 'absolute -left-[21px] top-1 h-2 w-2 rounded-full border border-primary bg-primary'
                        : 'absolute -left-[21px] top-1 h-2 w-2 rounded-full border border-border bg-muted'
                    }
                  />
                  <p className="text-xs text-slate-300">{entry.message}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {entry.type} · {entry.actor?.email ?? 'system'} · {formatDateTime(entry.occurredAt)}
                  </p>
                  <p className="font-mono text-[9px] text-muted-foreground/70">
                    hash {entry.hash.slice(0, 16)}…
                  </p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TasksTab({
  incident,
  organizationId,
  members,
  canWrite,
  onRefresh,
}: {
  incident: ApiIncidentDetail;
  organizationId: string;
  members: MemberOption[];
  canWrite: boolean;
  onRefresh: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ownerId, setOwnerId] = useState('none');
  const [priority, setPriority] = useState<ApiIncidentPriority>('P3');
  const [dueAt, setDueAt] = useState('');
  const [saving, setSaving] = useState(false);

  const create = async () => {
    if (title.trim().length < 3) {
      toast.error('A task title of at least 3 characters is required');
      return;
    }
    setSaving(true);
    try {
      await createTask(organizationId, incident.id, {
        title: title.trim(),
        description: description.trim(),
        ownerId: ownerId !== 'none' ? ownerId : null,
        priority,
        dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      });
      toast.success('Remediation task created');
      setTitle('');
      setDescription('');
      setOwnerId('none');
      setPriority('P3');
      setDueAt('');
      onRefresh();
    } catch (failure) {
      toast.error('Task could not be created', { description: messageFromError(failure) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {canWrite ? (
        <Card>
          <CardHeader>
            <CardTitle>New remediation task</CardTitle>
            <CardDescription>
              Tasks track follow-up work. Nothing here executes production changes automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Title" required>
                  <Input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="e.g. Rotate exposed API key"
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Description">
                  <Textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    rows={2}
                  />
                </Field>
              </div>
              <Field label="Owner">
                <MemberSelect value={ownerId} onChange={setOwnerId} members={members} />
              </Field>
              <Field label="Priority">
                <select
                  className="h-9 w-full rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground"
                  value={priority}
                  onChange={(event) => setPriority(event.target.value as ApiIncidentPriority)}
                >
                  {INCIDENT_PRIORITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.value} — {option.label.split('— ')[1]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Due date">
                <Input
                  type="datetime-local"
                  value={dueAt}
                  onChange={(event) => setDueAt(event.target.value)}
                />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => void create()} disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <Plus className="h-4 w-4" />}
                Create task
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        {incident.tasks.length === 0 ? (
          <div className="md:col-span-2">
            <EmptyState
              compact
              icon={CheckCircle2}
              title="No remediation tasks"
              description="Add follow-up actions such as credential rotation or rule tuning."
            />
          </div>
        ) : (
          incident.tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              organizationId={organizationId}
              incidentId={incident.id}
              members={members}
              canWrite={canWrite}
              onRefresh={onRefresh}
            />
          ))
        )}
      </div>
    </div>
  );
}

const TASK_STATUSES: ApiTaskStatus[] = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED'];

function TaskCard({
  task,
  organizationId,
  incidentId,
  members,
  canWrite,
  onRefresh,
}: {
  task: ApiTask;
  organizationId: string;
  incidentId: string;
  members: MemberOption[];
  canWrite: boolean;
  onRefresh: () => void;
}) {
  const [status, setStatus] = useState<ApiTaskStatus>(task.status);
  const [evidence, setEvidence] = useState(task.completionEvidence ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStatus(task.status);
    setEvidence(task.completionEvidence ?? '');
  }, [task]);

  const save = async (next: ApiTaskStatus, completionEvidence?: string) => {
    setSaving(true);
    try {
      await updateTask(organizationId, incidentId, task.id, {
        status: next,
        ...(next === 'COMPLETED'
          ? { completionEvidence: (completionEvidence ?? evidence).trim() }
          : {}),
      });
      toast.success(`Task marked ${next.replace('_', ' ').toLowerCase()}`);
      onRefresh();
    } catch (failure) {
      toast.error('Task could not be updated', { description: messageFromError(failure) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-200">{task.title}</p>
            <p className="mt-1 whitespace-pre-wrap text-[11px] leading-4 text-muted-foreground">
              {task.description || 'No description'}
            </p>
          </div>
          <Badge
            variant={
              task.status === 'COMPLETED'
                ? 'default'
                : task.status === 'BLOCKED'
                  ? 'destructive'
                  : task.status === 'IN_PROGRESS'
                    ? 'warning'
                    : 'muted'
            }
          >
            {task.status.replace('_', ' ')}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
          <PriorityBadge priority={task.priority} />
          <span className="flex items-center gap-1">
            <UserRound className="h-3 w-3" />
            {task.owner?.email ?? 'Unassigned'}
          </span>
          <span>Due {formatDateTime(task.dueAt)}</span>
        </div>
        {task.completionEvidence ? (
          <p className="rounded-lg border border-border/60 bg-muted/10 p-2 text-[10px] text-slate-300">
            Completion evidence: {task.completionEvidence}
          </p>
        ) : null}
        {canWrite ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <select
                className="h-8 flex-1 rounded-lg border border-input bg-background/60 px-2 text-xs text-foreground"
                value={status}
                onChange={(event) => setStatus(event.target.value as ApiTaskStatus)}
              >
                {TASK_STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {option.replace('_', ' ')}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="outline"
                disabled={saving || status === task.status}
                onClick={() => void save(status)}
              >
                {saving ? <Loader2 className="animate-spin" /> : null}
                Update
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Delete task"
                onClick={() => {
                  void deleteTask(organizationId, incidentId, task.id)
                    .then(() => {
                      toast.success('Task deleted');
                      onRefresh();
                    })
                    .catch((failure: unknown) => {
                      toast.error('Task could not be deleted', {
                        description: messageFromError(failure),
                      });
                    });
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
            {status === 'COMPLETED' || task.status === 'COMPLETED' ? (
              <Textarea
                value={evidence}
                onChange={(event) => setEvidence(event.target.value)}
                rows={2}
                placeholder="Completion evidence (required to complete)"
              />
            ) : null}
          </div>
        ) : null}
        <p className="text-[10px] text-muted-foreground">
          Owner options: {members.length} members · Updated {formatDateTime(task.updatedAt)}
        </p>
      </CardContent>
    </Card>
  );
}

function ReportTab({
  incident,
  organizationId,
  canReport,
  canFinalize,
  onRefresh,
}: {
  incident: ApiIncidentDetail;
  organizationId: string;
  canReport: boolean;
  canFinalize: boolean;
  onRefresh: () => void;
}) {
  const resource = useApiResource<{ reports: ApiReport[] }>(
    organizationId ? `${organizationId}:incident-reports:${incident.id}` : null,
    async (signal) => {
      const page = await fetchReports(
        organizationId,
        { incidentId: incident.id, limit: 50 },
        signal,
      );
      return { reports: page.items };
    },
  );
  const [executiveSummary, setExecutiveSummary] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [generating, setGenerating] = useState(false);

  const generate = async () => {
    setGenerating(true);
    try {
      await generateReport(organizationId, incident.id, {
        executiveSummary: executiveSummary.trim() || undefined,
        lessonsLearned: lessonsLearned.trim() || undefined,
        preventiveRecommendations: recommendations.trim() || undefined,
      });
      toast.success('Post-incident report drafted');
      setExecutiveSummary('');
      setLessonsLearned('');
      setRecommendations('');
      resource.refresh();
      onRefresh();
    } catch (failure) {
      toast.error('Report could not be generated', { description: messageFromError(failure) });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Post-incident report</CardTitle>
          <CardDescription>
            Reports can be generated after resolution. Drafts require review and approval before
            finalization.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!canReport ? (
            <p className="text-xs text-muted-foreground">
              Generating reports requires the incident:report permission.
            </p>
          ) : incident.status === 'RESOLVED' ||
            incident.status === 'CLOSED' ||
            incident.status === 'FALSE_POSITIVE' ? (
            <div className="space-y-3">
              <Field label="Executive summary">
                <Textarea
                  value={executiveSummary}
                  onChange={(event) => setExecutiveSummary(event.target.value)}
                  rows={1}
                  placeholder="Optional: override the auto-generated summary"
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Lessons learned">
                  <Textarea
                    value={lessonsLearned}
                    onChange={(event) => setLessonsLearned(event.target.value)}
                    rows={2}
                  />
                </Field>
                <Field label="Preventive recommendations">
                  <Textarea
                    value={recommendations}
                    onChange={(event) => setRecommendations(event.target.value)}
                    rows={2}
                  />
                </Field>
              </div>
              <div className="flex justify-end">
                <Button size="sm" onClick={() => void generate()} disabled={generating}>
                  {generating ? <Loader2 className="animate-spin" /> : <FileText className="h-4 w-4" />}
                  Generate report
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Generate a report after the incident is resolved or marked false positive.
            </p>
          )}
        </CardContent>
      </Card>

      <DataState loading={resource.loading && !resource.data} error={resource.error} onRetry={resource.refresh}>
        <Card>
          <CardHeader>
            <CardTitle>Reports</CardTitle>
            <CardDescription>
              Review status, approval and export availability for this incident.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(resource.data?.reports ?? []).length === 0 ? (
              <EmptyState
                compact
                icon={FileText}
                title="No reports yet"
                description="Generate the first post-incident report once the incident is resolved."
              />
            ) : (
              <ul className="divide-y divide-border/60">
                {(resource.data?.reports ?? []).map((report) => (
                  <ReportRow
                    key={report.id}
                    report={report}
                    organizationId={organizationId}
                    canReport={canReport}
                    canFinalize={canFinalize}
                    onRefresh={resource.refresh}
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </DataState>
    </div>
  );
}

function ReportRow({
  report,
  organizationId,
  canReport,
  canFinalize,
  onRefresh,
}: {
  report: ApiReport;
  organizationId: string;
  canReport: boolean;
  canFinalize: boolean;
  onRefresh: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const decide = async (decision: 'IN_REVIEW' | 'APPROVED' | 'FINALIZED') => {
    setBusy(true);
    try {
      await decideReport(organizationId, report.id, decision);
      toast.success(`Report marked ${decision.replace('_', ' ').toLowerCase()}`);
      onRefresh();
    } catch (failure) {
      toast.error('Report decision rejected', { description: messageFromError(failure) });
    } finally {
      setBusy(false);
    }
  };

  const exportReport = async (format: 'pdf' | 'csv') => {
    setBusy(true);
    try {
      const result = await downloadIncidentReport(organizationId, report.id, format);
      const url = URL.createObjectURL(result.blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = result.filename ?? `incident-report.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (failure) {
      toast.error('Report export failed', { description: messageFromError(failure) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={
              report.status === 'FINALIZED'
                ? 'default'
                : report.status === 'APPROVED'
                  ? 'info'
                  : report.status === 'IN_REVIEW'
                    ? 'warning'
                    : 'muted'
            }
          >
            {report.status.replace('_', ' ')}
          </Badge>
          <span className="text-[10px] text-muted-foreground">
            Created {formatDateTime(report.createdAt)}
            {report.approvedBy ? ` · approved by ${report.approvedBy.email}` : ''}
          </span>
        </div>
        <p className="line-clamp-2 text-xs text-slate-300">
          {report.executiveSummary || 'No executive summary'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {canReport && report.status === 'DRAFT' ? (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void decide('IN_REVIEW')}>
            Submit for review
          </Button>
        ) : null}
        {canReport && report.status === 'IN_REVIEW' ? (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void decide('APPROVED')}>
            Approve
          </Button>
        ) : null}
        {canFinalize && report.status === 'APPROVED' ? (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void decide('FINALIZED')}>
            Finalize
          </Button>
        ) : null}
        {canReport ? (
          <>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void exportReport('pdf')}>
              <Download className="h-3.5 w-3.5" />
              PDF
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void exportReport('csv')}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </>
        ) : null}
      </div>
    </li>
  );
}

function RelateDialog({
  open,
  onOpenChange,
  organizationId,
  incident,
  canMerge,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  incident: ApiIncidentDetail;
  canMerge: boolean;
  onUpdated: () => void;
}) {
  const [relatedIncidentId, setRelatedIncidentId] = useState('');
  const [relationType, setRelationType] = useState<'LINK' | 'MERGE'>('LINK');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRelatedIncidentId('');
    setReason('');
    setRelationType('LINK');
  }, [open, incident.id]);

  const submit = async () => {
    if (!relatedIncidentId.trim()) {
      toast.error('Enter the related incident id');
      return;
    }
    setSaving(true);
    try {
      await relateIncident(organizationId, incident.id, {
        relatedIncidentId: relatedIncidentId.trim(),
        relationType,
        reason: reason.trim(),
      });
      toast.success(relationType === 'MERGE' ? 'Incident merged' : 'Incidents linked');
      setRelatedIncidentId('');
      setReason('');
      onOpenChange(false);
      onUpdated();
    } catch (failure) {
      toast.error('Relation could not be created', { description: messageFromError(failure) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Link or merge incident</DialogTitle>
          <DialogDescription>
            Linking preserves both records. Merging closes the source incident and preserves all
            history on both.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Related incident id" hint="Paste the UUID from the other incident's URL." required>
            <Input
              value={relatedIncidentId}
              onChange={(event) => setRelatedIncidentId(event.target.value)}
              placeholder="00000000-0000-0000-0000-000000000000"
            />
          </Field>
          <Field label="Relation type">
            <select
              className="h-9 w-full rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground"
              value={relationType}
              onChange={(event) => setRelationType(event.target.value as 'LINK' | 'MERGE')}
            >
              <option value="LINK">Link</option>
              {canMerge ? <option value="MERGE">Merge into this incident</option> : null}
            </select>
          </Field>
          <Field label="Reason">
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={2}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : null}
            Save relation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
