import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { messageFromError } from '@/hooks/useApiResource';
import {
  assignIncident,
  changeIncidentStatus,
  createIncident,
  updateIncidentPriority,
  updateIncidentSeverity,
  type ApiAssignmentType,
  type ApiIncident,
  type ApiIncidentPriority,
  type ApiIncidentStatus,
  type ApiSeverity,
  type ApiTeam,
} from '@/services/api/incidents';
import type { ApiWebsite } from '@/services/api/websites';
import {
  INCIDENT_PRIORITY_OPTIONS,
  INCIDENT_STATUS_OPTIONS,
  SEVERITY_OPTIONS,
  nextStatuses,
  statusLabel,
  type MemberOption,
} from '@/lib/incidents';

export function Field({
  label,
  hint,
  children,
  required,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required ? <span className="ml-1 text-rose-300">*</span> : null}
      </Label>
      {children}
      {hint ? <p className="text-[11px] leading-4 text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function MemberSelect({
  value,
  onChange,
  members,
  placeholder = 'Unassigned',
  emptyLabel = 'Unassigned',
}: {
  value: string;
  onChange: (value: string) => void;
  members: MemberOption[];
  placeholder?: string;
  emptyLabel?: string | null;
}) {
  return (
    <Select value={value || 'none'} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {emptyLabel !== null ? <SelectItem value="none">{emptyLabel}</SelectItem> : null}
        {members.map((member) => (
          <SelectItem key={member.id} value={member.id}>
            {member.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function TeamSelect({
  value,
  onChange,
  teams,
  emptyLabel = 'No team',
}: {
  value: string;
  onChange: (value: string) => void;
  teams: ApiTeam[];
  emptyLabel?: string | null;
}) {
  return (
    <Select value={value || 'none'} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder="Select team" />
      </SelectTrigger>
      <SelectContent>
        {emptyLabel !== null ? <SelectItem value="none">{emptyLabel}</SelectItem> : null}
        {teams.map((team) => (
          <SelectItem key={team.id} value={team.id}>
            {team.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function optionalId(value: string): string | null {
  return value && value !== 'none' ? value : null;
}

export function CreateIncidentDialog({
  open,
  onOpenChange,
  organizationId,
  members,
  teams,
  websites,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  members: MemberOption[];
  teams: ApiTeam[];
  websites: ApiWebsite[];
  onCreated: (incident: ApiIncident) => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<ApiSeverity>('MEDIUM');
  const [priority, setPriority] = useState<ApiIncidentPriority>('P3');
  const [websiteId, setWebsiteId] = useState('none');
  const [teamId, setTeamId] = useState('none');
  const [assignedToId, setAssignedToId] = useState('none');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setDescription('');
    setSeverity('MEDIUM');
    setPriority('P3');
    setWebsiteId('none');
    setTeamId('none');
    setAssignedToId('none');
  }, [open]);

  const submit = async () => {
    if (title.trim().length < 3) {
      toast.error('A title of at least 3 characters is required');
      return;
    }
    setSaving(true);
    try {
      const incident = await createIncident(organizationId, {
        title: title.trim(),
        description: description.trim(),
        severity,
        priority,
        websiteId: optionalId(websiteId),
        teamId: optionalId(teamId),
        assignedToId: optionalId(assignedToId),
        detectionSource: 'MANUAL',
      });
      toast.success(`Incident ${incident.incidentNumber} created`, { description: incident.title });
      onOpenChange(false);
      onCreated(incident);
    } catch (failure) {
      toast.error('Incident could not be created', {
        description: messageFromError(failure),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create incident</DialogTitle>
          <DialogDescription>
            Incidents are scoped to this organization and receive a sequential INC- number. SLA
            targets are derived from the priority at detection time.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Title" required>
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Short incident summary"
                maxLength={240}
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Description">
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={4}
                placeholder="What was detected and where?"
              />
            </Field>
          </div>
          <Field label="Severity">
            <Select value={severity} onValueChange={(value) => setSeverity(value as ApiSeverity)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SEVERITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Priority" hint="Drives the acknowledgement and resolution SLA targets.">
            <Select
              value={priority}
              onValueChange={(value) => setPriority(value as ApiIncidentPriority)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INCIDENT_PRIORITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Website">
            <Select value={websiteId} onValueChange={setWebsiteId}>
              <SelectTrigger>
                <SelectValue placeholder="No website" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No website</SelectItem>
                {websites.map((website) => (
                  <SelectItem key={website.id} value={website.id}>
                    {website.name} · {website.domain}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Team">
            <TeamSelect value={teamId} onChange={setTeamId} teams={teams} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Primary owner">
              <MemberSelect value={assignedToId} onChange={setAssignedToId} members={members} />
            </Field>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : null}
            Create incident
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function StatusDialog({
  open,
  onOpenChange,
  organizationId,
  incident,
  members,
  canClose,
  canReopen,
  canResolve,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  incident: ApiIncident;
  members: MemberOption[];
  canClose: boolean;
  canReopen: boolean;
  canResolve: boolean;
  onUpdated: () => void;
}) {
  const permittedTargets = (status: ApiIncidentStatus) =>
    nextStatuses(status).filter((target) => {
      if (target === 'CLOSED') return canClose;
      if (target === 'REOPENED') return canReopen;
      if (target === 'RESOLVED' || target === 'FALSE_POSITIVE') return canResolve;
      return true;
    });
  const targets = permittedTargets(incident.status);
  const [status, setStatus] = useState<ApiIncidentStatus>(targets[0] ?? 'INVESTIGATING');
  const [reason, setReason] = useState('');
  const [resolutionSummary, setResolutionSummary] = useState(incident.resolutionSummary ?? '');
  const [rootCause, setRootCause] = useState(incident.rootCause ?? '');
  const [actionsTaken, setActionsTaken] = useState(incident.actionsTaken ?? '');
  const [remainingRisks, setRemainingRisks] = useState(incident.remainingRisks ?? '');
  const [responsibleAnalystId, setResponsibleAnalystId] = useState(incident.assignedToId ?? 'none');
  const [falsePositiveReason, setFalsePositiveReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const available = permittedTargets(incident.status);
    setStatus((current) =>
      available.includes(current) ? current : (available[0] ?? 'INVESTIGATING'),
    );
    setReason('');
    setResolutionSummary(incident.resolutionSummary ?? '');
    setRootCause(incident.rootCause ?? '');
    setActionsTaken(incident.actionsTaken ?? '');
    setRemainingRisks(incident.remainingRisks ?? '');
    setResponsibleAnalystId(incident.assignedToId ?? 'none');
    setFalsePositiveReason('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, incident]);

  const submit = async () => {
    if (!targets.includes(status)) {
      toast.error('Select a permitted status transition');
      return;
    }
    if (
      status === 'RESOLVED' &&
      (resolutionSummary.trim().length < 3 || actionsTaken.trim().length < 3)
    ) {
      toast.error('Resolution summary and actions taken are required');
      return;
    }
    if (status === 'FALSE_POSITIVE' && falsePositiveReason.trim().length < 3) {
      toast.error('A false-positive reason is required');
      return;
    }
    if (status === 'REOPENED' && reason.trim().length < 3) {
      toast.error('A reason is required to reopen an incident');
      return;
    }
    setSaving(true);
    try {
      await changeIncidentStatus(organizationId, incident.id, {
        status,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(status === 'RESOLVED'
          ? {
              resolutionSummary: resolutionSummary.trim(),
              rootCause: rootCause.trim(),
              actionsTaken: actionsTaken.trim(),
              remainingRisks: remainingRisks.trim(),
              ...(responsibleAnalystId !== 'none'
                ? { responsibleAnalystId }
                : {}),
            }
          : {}),
        ...(status === 'FALSE_POSITIVE'
          ? { falsePositiveReason: falsePositiveReason.trim() }
          : {}),
      });
      toast.success(`Incident moved to ${statusLabel(status)}`);
      onOpenChange(false);
      onUpdated();
    } catch (failure) {
      toast.error('Status change rejected', { description: messageFromError(failure) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Change status</DialogTitle>
          <DialogDescription>
            {incident.incidentNumber} · currently {statusLabel(incident.status)}. Only permitted
            transitions are offered and the control API re-validates each move.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Target status" required>
            <Select value={status} onValueChange={(value) => setStatus(value as ApiIncidentStatus)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {targets.map((target) => (
                  <SelectItem key={target} value={target}>
                    {INCIDENT_STATUS_OPTIONS.find((option) => option.value === target)?.label ??
                      target}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          {status === 'RESOLVED' ? (
            <>
              <Field label="Resolution summary" required>
                <Textarea
                  value={resolutionSummary}
                  onChange={(event) => setResolutionSummary(event.target.value)}
                  rows={3}
                  placeholder="What was the outcome?"
                />
              </Field>
              <Field label="Root cause" hint="Leave blank if the root cause is not yet known.">
                <Textarea
                  value={rootCause}
                  onChange={(event) => setRootCause(event.target.value)}
                  rows={2}
                  placeholder="Known or suspected root cause"
                />
              </Field>
              <Field label="Actions taken" required>
                <Textarea
                  value={actionsTaken}
                  onChange={(event) => setActionsTaken(event.target.value)}
                  rows={3}
                  placeholder="Containment, eradication and recovery steps"
                />
              </Field>
              <Field label="Remaining risks">
                <Textarea
                  value={remainingRisks}
                  onChange={(event) => setRemainingRisks(event.target.value)}
                  rows={2}
                  placeholder="Residual risk or monitoring required"
                />
              </Field>
              <Field label="Responsible analyst">
                <MemberSelect
                  value={responsibleAnalystId}
                  onChange={setResponsibleAnalystId}
                  members={members}
                  emptyLabel="Current user"
                />
              </Field>
            </>
          ) : null}

          {status === 'FALSE_POSITIVE' ? (
            <Field label="False-positive reason" required>
              <Textarea
                value={falsePositiveReason}
                onChange={(event) => setFalsePositiveReason(event.target.value)}
                rows={3}
                placeholder="Why is this detection not a real incident?"
              />
            </Field>
          ) : null}

          <Field
            label="Reason / note"
            hint={
              status === 'REOPENED'
                ? 'A reason is required to reopen an incident.'
                : 'Recorded in the timeline, status history and audit log.'
            }
            required={status === 'REOPENED'}
          >
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={2}
              placeholder="Context for this status change"
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving || targets.length === 0}>
            {saving ? <Loader2 className="animate-spin" /> : null}
            Confirm transition
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SeverityPriorityDialog({
  open,
  onOpenChange,
  organizationId,
  incident,
  mode,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  incident: ApiIncident;
  mode: 'severity' | 'priority';
  onUpdated: () => void;
}) {
  const [severity, setSeverity] = useState<ApiSeverity>(incident.severity);
  const [priority, setPriority] = useState<ApiIncidentPriority>(incident.priority);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSeverity(incident.severity);
    setPriority(incident.priority);
    setReason('');
  }, [open, incident]);

  const submit = async () => {
    if (reason.trim().length < 3) {
      toast.error('A reason of at least 3 characters is required');
      return;
    }
    setSaving(true);
    try {
      if (mode === 'severity') {
        await updateIncidentSeverity(organizationId, incident.id, severity, reason.trim());
        toast.success('Severity updated');
      } else {
        await updateIncidentPriority(organizationId, incident.id, priority, reason.trim());
        toast.success('Priority updated');
      }
      onOpenChange(false);
      onUpdated();
    } catch (failure) {
      toast.error('Change rejected', { description: messageFromError(failure) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === 'severity' ? 'Change severity' : 'Change priority'}</DialogTitle>
          <DialogDescription>
            Severity and priority changes require a reason and are written to the audit log.
            Priority changes recalculate the SLA targets.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {mode === 'severity' ? (
            <Field label="Severity">
              <Select
                value={severity}
                onValueChange={(value) => setSeverity(value as ApiSeverity)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEVERITY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : (
            <Field label="Priority">
              <Select
                value={priority}
                onValueChange={(value) => setPriority(value as ApiIncidentPriority)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INCIDENT_PRIORITY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          <Field label="Reason" required>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              placeholder="Why is this change needed?"
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : null}
            Save change
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AssignDialog({
  open,
  onOpenChange,
  organizationId,
  incident,
  members,
  teams,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  incident: ApiIncident;
  members: MemberOption[];
  teams: ApiTeam[];
  onUpdated: () => void;
}) {
  const [assigneeId, setAssigneeId] = useState(incident.assignedToId ?? 'none');
  const [teamId, setTeamId] = useState(incident.teamId ?? 'none');
  const [assignmentType, setAssignmentType] = useState<ApiAssignmentType>('PRIMARY');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAssigneeId(incident.assignedToId ?? 'none');
    setTeamId(incident.teamId ?? 'none');
    setAssignmentType('PRIMARY');
    setNote('');
  }, [open, incident]);

  const submit = async () => {
    if (assigneeId === 'none' && teamId === 'none') {
      toast.error('Choose an assignee or a team');
      return;
    }
    setSaving(true);
    try {
      await assignIncident(organizationId, incident.id, {
        ...(assigneeId !== 'none' ? { assigneeId } : {}),
        ...(teamId !== 'none' ? { teamId } : {}),
        assignmentType,
        note: note.trim(),
      });
      toast.success('Assignment updated');
      onOpenChange(false);
      onUpdated();
    } catch (failure) {
      toast.error('Assignment rejected', { description: messageFromError(failure) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Assign incident</DialogTitle>
          <DialogDescription>
            Every assignment change is recorded in assignment history. Reassignment does not reset
            the SLA clock.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Assignment type">
            <Select
              value={assignmentType}
              onValueChange={(value) => setAssignmentType(value as ApiAssignmentType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PRIMARY">Primary owner</SelectItem>
                <SelectItem value="COLLABORATOR">Collaborator</SelectItem>
                <SelectItem value="TEAM">Team</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Assignee">
            <MemberSelect value={assigneeId} onChange={setAssigneeId} members={members} />
          </Field>
          <Field label="Team">
            <TeamSelect value={teamId} onChange={setTeamId} teams={teams} />
          </Field>
          <Field label="Note">
            <Textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={2}
              placeholder="Why is this being assigned or reassigned?"
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : null}
            Save assignment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
