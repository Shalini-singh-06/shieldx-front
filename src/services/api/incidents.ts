import { apiDownload, apiRequest } from './client';
import type { Page } from './websites';

export type ApiIncidentStatus =
  | 'OPEN'
  | 'ACKNOWLEDGED'
  | 'INVESTIGATING'
  | 'CONTAINED'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REOPENED'
  | 'FALSE_POSITIVE';

export type ApiSeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ApiIncidentPriority = 'P1' | 'P2' | 'P3' | 'P4';
export type ApiTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED';
export type ApiEvidenceStatus = 'PENDING_SCAN' | 'AVAILABLE' | 'QUARANTINED' | 'REJECTED';
export type ApiReportStatus = 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'FINALIZED';
export type ApiAssignmentType = 'PRIMARY' | 'COLLABORATOR' | 'TEAM';
export type ApiNotificationChannel = 'EMAIL' | 'SLACK' | 'TEAMS' | 'WEBHOOK';

export interface ApiUserRef {
  id: string;
  email: string;
  displayName: string;
}

export interface ApiSlaView {
  policy: {
    ackMinutes: number;
    resolveMinutes: number;
    enabled: boolean;
    source: 'CONFIGURED' | 'DEFAULT';
  };
  detectedAt: string;
  acknowledgementDueAt: string | null;
  resolutionDueAt: string | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  timeToAcknowledgeMs: number | null;
  timeToResolveMs: number | null;
  elapsedMs: number;
  acknowledgementRemainingMs: number | null;
  resolutionRemainingMs: number | null;
  acknowledgementBreached: boolean;
  resolutionBreached: boolean;
  pausedMs: number;
  state: 'ON_TRACK' | 'AT_RISK' | 'BREACHED' | 'MET' | 'CLOSED';
}

export interface ApiIncident {
  id: string;
  organizationId: string;
  websiteId: string | null;
  incidentNumber: string;
  title: string;
  description: string;
  severity: ApiSeverity;
  priority: ApiIncidentPriority;
  status: ApiIncidentStatus;
  environment: string | null;
  detectionSource: string;
  correlationKey: string | null;
  dedupKey: string | null;
  assignedToId: string | null;
  teamId: string | null;
  mergedIntoId: string | null;
  detectedAt: string;
  acknowledgedAt: string | null;
  containedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  reopenedAt: string | null;
  reopenCount: number;
  resolutionSummary: string;
  rootCause: string;
  actionsTaken: string;
  remainingRisks: string;
  falsePositiveReason: string | null;
  slaAckDueAt: string | null;
  slaResolveDueAt: string | null;
  slaPausedMs: number;
  createdAt: string;
  updatedAt: string;
  sla: ApiSlaView;
  website?: { id: string; name: string; domain: string } | null;
  assignedTo?: ApiUserRef | null;
  team?: { id: string; name: string } | null;
  _count?: { events: number; timeline?: number; evidence?: number; tasks?: number };
}

export interface ApiIncidentEvent {
  id: string;
  incidentId: string;
  organizationId: string;
  actorId: string | null;
  type: string;
  message: string;
  createdAt: string;
  actor?: ApiUserRef | null;
}

export interface ApiTimelineEntry {
  id: string;
  incidentId: string;
  type: string;
  message: string;
  actorId: string | null;
  metadata: Record<string, unknown>;
  previousHash: string;
  hash: string;
  occurredAt: string;
  actor?: ApiUserRef | null;
}

export interface TimelineIntegrity {
  verified: boolean;
  checked: number;
  brokenAtId?: string | null;
}

export interface ApiNote {
  id: string;
  incidentId: string;
  content: string;
  evidenceRefs: string[];
  authorId: string | null;
  editedAt: string | null;
  createdAt: string;
  updatedAt: string;
  author?: ApiUserRef | null;
  editedBy?: ApiUserRef | null;
}

export interface ApiEvidence {
  id: string;
  incidentId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  checksum: string;
  status: ApiEvidenceStatus;
  scanEngine: string;
  scanResult: string;
  metadata: Record<string, unknown>;
  retentionUntil: string | null;
  availableAt: string | null;
  createdAt: string;
  uploadedBy?: ApiUserRef | null;
}

export interface ApiTask {
  id: string;
  incidentId: string;
  title: string;
  description: string;
  ownerId: string | null;
  priority: ApiIncidentPriority;
  dueAt: string | null;
  status: ApiTaskStatus;
  completionEvidence: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  owner?: ApiUserRef | null;
}

export interface ApiAssignment {
  id: string;
  incidentId: string;
  assigneeId: string | null;
  teamId: string | null;
  assignmentType: ApiAssignmentType;
  action: string;
  note: string;
  createdAt: string;
  assignee?: ApiUserRef | null;
  assignedBy?: ApiUserRef | null;
  team?: { id: string; name: string } | null;
}

export interface ApiStatusHistory {
  id: string;
  fromStatus: ApiIncidentStatus | null;
  toStatus: ApiIncidentStatus;
  reason: string;
  createdAt: string;
  actor?: ApiUserRef | null;
}

export interface ApiRelation {
  id: string;
  relationType: 'LINK' | 'MERGE';
  reason: string;
  createdAt: string;
  related?: { id: string; incidentNumber: string; title: string; status: ApiIncidentStatus; severity: ApiSeverity };
  incident?: { id: string; incidentNumber: string; title: string; status: ApiIncidentStatus; severity: ApiSeverity };
}

export interface ApiEventLink {
  id: string;
  securityEventId: string;
  securityEvent: {
    id: string;
    eventId: string;
    occurredAt: string;
    category: string;
    severity: string;
    action: string;
    path: string;
    sourceIp: string | null;
    country: string | null;
  };
}

export interface ApiReport {
  id: string;
  incidentId: string;
  status: ApiReportStatus;
  executiveSummary: string;
  content: Record<string, unknown>;
  reviewedAt: string | null;
  approvedAt: string | null;
  finalizedAt: string | null;
  createdAt: string;
  updatedAt: string;
  incident?: {
    id: string;
    incidentNumber: string;
    title: string;
    severity: ApiSeverity;
    status: ApiIncidentStatus;
  } | null;
  createdBy?: ApiUserRef | null;
  reviewedBy?: ApiUserRef | null;
  approvedBy?: ApiUserRef | null;
}

export interface ApiIncidentDetail extends ApiIncident {
  events: ApiIncidentEvent[];
  timeline: ApiTimelineEntry[];
  timelineIntegrity: TimelineIntegrity;
  assignments: ApiAssignment[];
  notes: ApiNote[];
  evidence: ApiEvidence[];
  tasks: ApiTask[];
  statusHistory: ApiStatusHistory[];
  reports: ApiReport[];
  relationsFrom: ApiRelation[];
  relationsTo: ApiRelation[];
  eventLinks: ApiEventLink[];
  mergedFrom: Array<{ id: string; incidentNumber: string; title: string; status: ApiIncidentStatus }>;
  mergedInto: {
    id: string;
    incidentNumber: string;
    title: string;
    status: ApiIncidentStatus;
  } | null;
}

export interface ApiTeam {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  _count?: { incidents: number };
}

export interface ApiSlaPolicy {
  priority: ApiIncidentPriority;
  ackMinutes: number;
  resolveMinutes: number;
  enabled: boolean;
  source?: 'CONFIGURED' | 'DEFAULT';
}

export interface ApiIncidentNotification {
  id: string;
  incidentId: string | null;
  channel: ApiNotificationChannel;
  event: string;
  recipient: string;
  status: 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
  attempts: number;
  lastError: string;
  dedupeKey: string;
  payload: Record<string, unknown>;
  sentAt: string | null;
  createdAt: string;
}

export interface ApiIncidentAnalytics {
  generatedAt: string;
  totals: {
    all: number;
    active: number;
    unassigned: number;
    reopened: number;
    falsePositive: number;
  };
  byStatus: Record<string, number>;
  bySeverity: Record<string, number>;
  byPriority: Record<string, number>;
  byDetectionSource: Record<string, number>;
  byAssignee: Record<string, number>;
  sla: {
    acknowledgementBreached: number;
    resolutionBreached: number;
    acknowledgementCompliancePercent: number | null;
    resolutionCompliancePercent: number | null;
  };
  mttaMs: number | null;
  mttrMs: number | null;
  trend: Array<{ date: string; detected: number; resolved: number }>;
}

export interface IncidentQuery {
  status?: ApiIncidentStatus;
  severity?: ApiSeverity;
  priority?: ApiIncidentPriority;
  websiteId?: string;
  assignedToId?: string;
  teamId?: string;
  unassigned?: boolean;
  slaBreached?: boolean;
  search?: string;
  sortBy?: 'detectedAt' | 'updatedAt' | 'severity' | 'priority' | 'status' | 'incidentNumber';
  sortDir?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface CreateIncidentInput {
  title: string;
  description?: string;
  severity?: ApiSeverity;
  priority?: ApiIncidentPriority;
  websiteId?: string | null;
  environment?: string | null;
  detectionSource?: string;
  correlationKey?: string | null;
  dedupKey?: string | null;
  assignedToId?: string | null;
  teamId?: string | null;
  detectedAt?: string;
  relatedEventIds?: string[];
}

export interface UpdateIncidentInput {
  title?: string;
  description?: string;
  websiteId?: string | null;
  environment?: string | null;
  correlationKey?: string | null;
  assignedToId?: string | null;
  teamId?: string | null;
}

export interface ChangeStatusInput {
  status: ApiIncidentStatus;
  reason?: string;
  resolutionSummary?: string;
  rootCause?: string;
  actionsTaken?: string;
  remainingRisks?: string;
  responsibleAnalystId?: string;
  falsePositiveReason?: string;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  ownerId?: string | null;
  priority?: ApiIncidentPriority;
  dueAt?: string | null;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  ownerId?: string | null;
  priority?: ApiIncidentPriority;
  dueAt?: string | null;
  status?: ApiTaskStatus;
  completionEvidence?: string;
}

export interface UploadEvidenceInput {
  fileName: string;
  contentType: string;
  sizeBytes: number;
  contentBase64: string;
  description?: string;
  retentionDays?: number;
}

function queryString(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const rendered = search.toString();
  return rendered ? `?${rendered}` : '';
}

function base(organizationId: string, suffix = ''): string {
  return `/organizations/${organizationId}/incidents${suffix}`;
}

export function fetchIncidents(
  organizationId: string,
  params: IncidentQuery = {},
  signal?: AbortSignal,
): Promise<Page<ApiIncident>> {
  return apiRequest<Page<ApiIncident>>(`${base(organizationId)}${queryString(params)}`, { signal });
}

export function fetchIncident(
  organizationId: string,
  incidentId: string,
  signal?: AbortSignal,
): Promise<ApiIncidentDetail> {
  return apiRequest<ApiIncidentDetail>(base(organizationId, `/${incidentId}`), { signal });
}

export function createIncident(
  organizationId: string,
  input: CreateIncidentInput,
): Promise<ApiIncident> {
  return apiRequest<ApiIncident>(base(organizationId), { method: 'POST', body: input });
}

export function updateIncident(
  organizationId: string,
  incidentId: string,
  input: UpdateIncidentInput,
): Promise<ApiIncident> {
  return apiRequest<ApiIncident>(base(organizationId, `/${incidentId}`), {
    method: 'PATCH',
    body: input,
  });
}

export function changeIncidentStatus(
  organizationId: string,
  incidentId: string,
  input: ChangeStatusInput,
): Promise<ApiIncident> {
  return apiRequest<ApiIncident>(base(organizationId, `/${incidentId}/status`), {
    method: 'PATCH',
    body: input,
  });
}

export function updateIncidentSeverity(
  organizationId: string,
  incidentId: string,
  severity: ApiSeverity,
  reason: string,
): Promise<ApiIncident> {
  return apiRequest<ApiIncident>(base(organizationId, `/${incidentId}/severity`), {
    method: 'PATCH',
    body: { severity, reason },
  });
}

export function updateIncidentPriority(
  organizationId: string,
  incidentId: string,
  priority: ApiIncidentPriority,
  reason: string,
): Promise<ApiIncident> {
  return apiRequest<ApiIncident>(base(organizationId, `/${incidentId}/priority`), {
    method: 'PATCH',
    body: { priority, reason },
  });
}

export function assignIncident(
  organizationId: string,
  incidentId: string,
  input: {
    assigneeId?: string | null;
    teamId?: string | null;
    assignmentType?: ApiAssignmentType;
    note?: string;
  },
): Promise<ApiIncident> {
  return apiRequest<ApiIncident>(base(organizationId, `/${incidentId}/assign`), {
    method: 'POST',
    body: input,
  });
}

export function fetchAssignments(
  organizationId: string,
  incidentId: string,
  signal?: AbortSignal,
): Promise<ApiAssignment[]> {
  return apiRequest<ApiAssignment[]>(base(organizationId, `/${incidentId}/assignments`), { signal });
}

export function relateIncident(
  organizationId: string,
  incidentId: string,
  input: { relatedIncidentId: string; relationType?: 'LINK' | 'MERGE'; reason?: string },
): Promise<ApiRelation[]> {
  return apiRequest<ApiRelation[]>(base(organizationId, `/${incidentId}/relations`), {
    method: 'POST',
    body: input,
  });
}

export function fetchNotes(
  organizationId: string,
  incidentId: string,
  signal?: AbortSignal,
): Promise<ApiNote[]> {
  return apiRequest<ApiNote[]>(base(organizationId, `/${incidentId}/notes`), { signal });
}

export function addNote(
  organizationId: string,
  incidentId: string,
  input: { content: string; evidenceRefs?: string[] },
): Promise<ApiNote> {
  return apiRequest<ApiNote>(base(organizationId, `/${incidentId}/notes`), {
    method: 'POST',
    body: input,
  });
}

export function updateNote(
  organizationId: string,
  incidentId: string,
  noteId: string,
  input: { content: string; evidenceRefs?: string[]; reason?: string },
): Promise<ApiNote> {
  return apiRequest<ApiNote>(base(organizationId, `/${incidentId}/notes/${noteId}`), {
    method: 'PATCH',
    body: input,
  });
}

export function fetchEvidence(
  organizationId: string,
  incidentId: string,
  params: { search?: string; limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<Page<ApiEvidence>> {
  return apiRequest<Page<ApiEvidence>>(
    base(organizationId, `/${incidentId}/evidence${queryString(params)}`),
    { signal },
  );
}

export function uploadEvidence(
  organizationId: string,
  incidentId: string,
  input: UploadEvidenceInput,
): Promise<ApiEvidence> {
  return apiRequest<ApiEvidence>(base(organizationId, `/${incidentId}/evidence`), {
    method: 'POST',
    body: input,
  });
}

export function requestEvidenceLink(
  organizationId: string,
  incidentId: string,
  evidenceId: string,
): Promise<{ url: string; expiresAt: string }> {
  return apiRequest<{ url: string; expiresAt: string }>(
    base(organizationId, `/${incidentId}/evidence/${evidenceId}/link`),
    { method: 'POST' },
  );
}

export function deleteEvidence(
  organizationId: string,
  incidentId: string,
  evidenceId: string,
): Promise<{ deleted: true }> {
  return apiRequest<{ deleted: true }>(base(organizationId, `/${incidentId}/evidence/${evidenceId}`), {
    method: 'DELETE',
  });
}

export function linkSecurityEvents(
  organizationId: string,
  incidentId: string,
  securityEventIds: string[],
): Promise<ApiEventLink[]> {
  return apiRequest<ApiEventLink[]>(base(organizationId, `/${incidentId}/events/link`), {
    method: 'POST',
    body: { securityEventIds },
  });
}

export function unlinkSecurityEvent(
  organizationId: string,
  incidentId: string,
  linkId: string,
): Promise<{ deleted: true }> {
  return apiRequest<{ deleted: true }>(
    base(organizationId, `/${incidentId}/events/link/${linkId}`),
    { method: 'DELETE' },
  );
}

export function fetchTasks(
  organizationId: string,
  incidentId: string,
  signal?: AbortSignal,
): Promise<ApiTask[]> {
  return apiRequest<ApiTask[]>(base(organizationId, `/${incidentId}/tasks`), { signal });
}

export function createTask(
  organizationId: string,
  incidentId: string,
  input: CreateTaskInput,
): Promise<ApiTask> {
  return apiRequest<ApiTask>(base(organizationId, `/${incidentId}/tasks`), {
    method: 'POST',
    body: input,
  });
}

export function updateTask(
  organizationId: string,
  incidentId: string,
  taskId: string,
  input: UpdateTaskInput,
): Promise<ApiTask> {
  return apiRequest<ApiTask>(base(organizationId, `/${incidentId}/tasks/${taskId}`), {
    method: 'PATCH',
    body: input,
  });
}

export function deleteTask(
  organizationId: string,
  incidentId: string,
  taskId: string,
): Promise<{ deleted: true }> {
  return apiRequest<{ deleted: true }>(base(organizationId, `/${incidentId}/tasks/${taskId}`), {
    method: 'DELETE',
  });
}

export function fetchTimeline(
  organizationId: string,
  incidentId: string,
  params: { limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<Page<ApiTimelineEntry> & { integrity: TimelineIntegrity }> {
  return apiRequest<Page<ApiTimelineEntry> & { integrity: TimelineIntegrity }>(
    base(organizationId, `/${incidentId}/timeline${queryString(params)}`),
    { signal },
  );
}

export function addIncidentEvent(
  organizationId: string,
  incidentId: string,
  input: { type?: string; message: string },
): Promise<ApiIncidentEvent> {
  return apiRequest<ApiIncidentEvent>(base(organizationId, `/${incidentId}/events`), {
    method: 'POST',
    body: input,
  });
}

export function fetchReports(
  organizationId: string,
  params: {
    status?: ApiReportStatus;
    incidentId?: string;
    search?: string;
    limit?: number;
    offset?: number;
  } = {},
  signal?: AbortSignal,
): Promise<Page<ApiReport>> {
  return apiRequest<Page<ApiReport>>(`${base(organizationId, '/reports')}${queryString(params)}`, {
    signal,
  });
}

export function fetchReport(
  organizationId: string,
  reportId: string,
  signal?: AbortSignal,
): Promise<ApiReport> {
  return apiRequest<ApiReport>(base(organizationId, `/reports/${reportId}`), { signal });
}

export function generateReport(
  organizationId: string,
  incidentId: string,
  input: {
    executiveSummary?: string;
    lessonsLearned?: string;
    preventiveRecommendations?: string;
    followUpTasks?: string[];
  },
): Promise<ApiReport> {
  return apiRequest<ApiReport>(base(organizationId, `/${incidentId}/reports`), {
    method: 'POST',
    body: input,
  });
}

export function decideReport(
  organizationId: string,
  reportId: string,
  decision: 'IN_REVIEW' | 'APPROVED' | 'FINALIZED',
  note?: string,
): Promise<ApiReport> {
  return apiRequest<ApiReport>(base(organizationId, `/reports/${reportId}/decision`), {
    method: 'PATCH',
    body: { decision, note },
  });
}

export function downloadReport(
  organizationId: string,
  reportId: string,
  format: 'csv' | 'pdf',
): Promise<{ blob: Blob; filename: string | null }> {
  return apiDownload(
    `${base(organizationId, `/reports/${reportId}/export`)}?${queryString({ format })}`,
  );
}

export function fetchNotifications(
  organizationId: string,
  params: { channel?: ApiNotificationChannel; search?: string; limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<Page<ApiIncidentNotification>> {
  return apiRequest<Page<ApiIncidentNotification>>(
    `${base(organizationId, '/notifications')}${queryString(params)}`,
    { signal },
  );
}

export function retryNotifications(
  organizationId: string,
  ids: string[],
): Promise<{ retried: number; sent: number }> {
  return apiRequest<{ retried: number; sent: number }>(
    base(organizationId, '/notifications/retry'),
    { method: 'POST', body: { ids } },
  );
}

export function fetchSlaPolicies(
  organizationId: string,
  signal?: AbortSignal,
): Promise<ApiSlaPolicy[]> {
  return apiRequest<ApiSlaPolicy[]>(base(organizationId, '/sla-policies'), { signal });
}

export function updateSlaPolicies(
  organizationId: string,
  policies: Array<{ priority: ApiIncidentPriority; ackMinutes: number; resolveMinutes: number; enabled: boolean }>,
): Promise<ApiSlaPolicy[]> {
  return apiRequest<ApiSlaPolicy[]>(base(organizationId, '/sla-policies'), {
    method: 'PATCH',
    body: { policies },
  });
}

export function fetchTeams(organizationId: string, signal?: AbortSignal): Promise<ApiTeam[]> {
  return apiRequest<ApiTeam[]>(base(organizationId, '/teams'), { signal });
}

export function createTeam(
  organizationId: string,
  input: { name: string; description?: string },
): Promise<ApiTeam> {
  return apiRequest<ApiTeam>(base(organizationId, '/teams'), { method: 'POST', body: input });
}

export function fetchIncidentAnalytics(
  organizationId: string,
  params: { websiteId?: string; environment?: string; from?: string; to?: string } = {},
  signal?: AbortSignal,
): Promise<ApiIncidentAnalytics> {
  return apiRequest<ApiIncidentAnalytics>(
    `${base(organizationId, '/analytics')}${queryString(params)}`,
    { signal },
  );
}
