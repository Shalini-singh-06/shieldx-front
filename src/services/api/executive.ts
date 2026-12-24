import { apiDownload, apiRequest } from './client';
import type { ApiEnvironment, Page } from './websites';

// ---------------------------------------------------------------------------
// Shared executive types. Every figure below is computed by the control API
// from stored organization data; the dashboard never invents a metric.
// ---------------------------------------------------------------------------

export type RiskDirection = 'improving' | 'declining' | 'stable' | 'unknown';
export type KpiStatus = 'good' | 'warning' | 'critical' | 'unknown';
export type ExecutiveSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
export type ExecutiveIncidentStatus = 'OPEN' | 'INVESTIGATING' | 'CONTAINED' | 'RESOLVED';
export type ComplianceFramework = 'ISO_27001' | 'SOC_2' | 'GDPR';
export type ComplianceControlStatus =
  | 'NOT_ASSESSED'
  | 'COMPLIANT'
  | 'PARTIALLY_COMPLIANT'
  | 'NON_COMPLIANT'
  | 'NEEDS_REVIEW';
export type ExecutiveReportTemplate =
  | 'WEEKLY_SUMMARY'
  | 'MONTHLY_REPORT'
  | 'QUARTERLY_REVIEW'
  | 'SECURITY_POSTURE'
  | 'COMPLIANCE_SUMMARY'
  | 'CRITICAL_INCIDENT';

export interface ExecutiveEvidence {
  label: string;
  value: string;
  href?: string;
}

export interface ExecutiveKpi {
  key: string;
  label: string;
  display: string;
  value: number | null;
  unit: string;
  available: boolean;
  status: KpiStatus;
  detail: string;
  evidence: ExecutiveEvidence[];
  period: { from: string; to: string };
  lastUpdated: string | null;
  drillDown: string;
}

export interface RiskFactor {
  key: string;
  label: string;
  weight: number;
  score: number | null;
  contribution: number | null;
  status: 'healthy' | 'elevated' | 'critical' | 'no_data';
  explanation: string;
  increasesRisk: boolean | null;
  evidence: ExecutiveEvidence[];
}

export interface ExecutiveRecommendation {
  id: string;
  category: string;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  riskLevel: ExecutiveSeverity;
  title: string;
  businessReason: string;
  action: string;
  assetType: 'website' | 'incident' | 'finding' | 'compliance' | 'certificate' | 'organization';
  assetId: string | null;
  assetName: string;
  owner: string;
  status: 'OPEN';
  evidence: ExecutiveEvidence[];
}

export interface ComplianceFrameworkSummary {
  framework: ComplianceFramework;
  label: string;
  total: number;
  assessed: number;
  compliant: number;
  partiallyCompliant: number;
  nonCompliant: number;
  needsReview: number;
  notAssessed: number;
  missingEvidence: number;
  reviewOverdue: number;
  coveragePercent: number | null;
  evidencePercent: number | null;
  lastUpdatedAt: string | null;
}

export interface ComplianceTotals {
  total: number;
  assessed: number;
  compliant: number;
  partiallyCompliant: number;
  nonCompliant: number;
  needsReview: number;
  notAssessed: number;
  missingEvidence: number;
  reviewOverdue: number;
  coveragePercent: number | null;
  evidencePercent: number | null;
  lastUpdatedAt: string | null;
}

export interface ComplianceGap {
  id: string;
  framework: ComplianceFramework;
  frameworkLabel: string;
  code: string;
  title: string;
  status: ComplianceControlStatus;
  evidenceMissing: boolean;
  reviewOverdue: boolean;
  ownerName: string;
}

export interface ComplianceSummaryResponse {
  generatedAt: string;
  frameworks: ComplianceFrameworkSummary[];
  totals: ComplianceTotals;
  gaps: ComplianceGap[];
  note: string;
  frameworkLabels?: Record<ComplianceFramework, string>;
  statusLabels?: Record<ComplianceControlStatus, string>;
}

export interface ExecutiveOverviewResponse {
  generatedAt: string;
  dataFreshness: string | null;
  scope: {
    organizationId: string;
    websiteId: string | null;
    environment: ApiEnvironment | null;
    from: string;
    to: string;
  };
  securityScore: {
    available: boolean;
    score: number | null;
    grade: string | null;
    riskLevel: string | null;
    previousScore: number | null;
    delta: number | null;
    direction: RiskDirection;
    dataCompleteness: number;
  };
  kpis: ExecutiveKpi[];
  recommendations: { total: number; top: ExecutiveRecommendation[] };
  compliance: { totals: ComplianceTotals; frameworks: ComplianceFrameworkSummary[] };
  note: string;
}

export interface RiskScoreResponse {
  available: boolean;
  score: number | null;
  grade: string | null;
  riskLevel: string | null;
  formula: string;
  weights: Record<string, number>;
  factors: RiskFactor[];
  dataCompleteness: number;
  previous: { score: number | null; from: string; to: string; delta: number | null };
  direction: RiskDirection;
  factorsIncreasingRisk: RiskFactor[];
  factorsReducingRisk: RiskFactor[];
  dataFreshness: string | null;
  generatedAt: string;
  limitations: string[];
  recommendations: ExecutiveRecommendation[];
  period: { from: string; to: string };
  note: string;
}

export interface ExecutiveIncident {
  id: string;
  title: string;
  websiteId: string | null;
  websiteName: string;
  domain: string | null;
  environment: ApiEnvironment | null;
  severity: ExecutiveSeverity;
  severityLabel: string;
  status: ExecutiveIncidentStatus;
  statusLabel: string;
  detectedAt: string;
  containedAt: string | null;
  resolvedAt: string | null;
  durationHours: number | null;
  executiveSummary: string;
  potentialBusinessImpact: string;
  operationalImpact: string;
  customerImpact: string;
  investigationStatus: string;
  resolutionStatus: string;
  recommendedNextSteps: string[];
  recommendedActions: string[];
  evidence: ExecutiveEvidence[];
}

export interface BusinessImpactResponse {
  generatedAt: string;
  period: { from: string; to: string };
  total: number;
  limit: number;
  offset: number;
  items: ExecutiveIncident[];
  note: string;
}

export interface IncidentSummaryResponse {
  generatedAt: string;
  period: { from: string; to: string };
  summary: {
    critical: number;
    high: number;
    open: number;
    investigating: number;
    contained: number;
    resolved: number;
    resolvedInPeriod: number;
    averageResolutionHours: number | null;
    attentionNeeded: number;
  };
  severityCounts: Record<string, number>;
  statusCounts: Record<string, number>;
  attention: ExecutiveIncident[];
  total: number;
  limit: number;
  offset: number;
  items: ExecutiveIncident[];
}

export interface IncidentDetailResponse extends ExecutiveIncident {
  description: string;
  timeline: Array<{
    id: string;
    type: string;
    message: string;
    createdAt: string;
    actor: string;
  }>;
  dataFreshness: string | null;
}

export interface TrendPoint {
  bucket: string;
  bucketEnd: string;
  label: string;
  riskScore: number | null;
  attacks: number;
  blockedRequests: number;
  challengedRequests: number;
  allowedRequests: number;
  totalRequests: number;
  incidents: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    detected: number;
    resolved: number;
    averageResolutionHours: number | null;
  };
  protectionCoverage: number | null;
  highRiskFindings: number;
  averageResolutionHours: number | null;
}

export interface TrendsResponse {
  generatedAt: string;
  period: { from: string; to: string };
  bucket: 'hour' | 'day' | 'week';
  websiteId: string | null;
  series: TrendPoint[];
  totals: {
    attacks: number;
    blockedRequests: number;
    allowedRequests: number;
    incidentsDetected: number;
    incidentsResolved: number;
  };
  note: string;
}

export interface RecommendationsResponse {
  generatedAt: string;
  period: { from: string; to: string };
  total: number;
  countsByPriority: Record<'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW', number>;
  items: ExecutiveRecommendation[];
  note: string;
}

export interface ExecutiveReport {
  id: string;
  name: string;
  format: 'PDF' | 'CSV' | 'JSON';
  status: 'READY' | 'GENERATING' | 'SCHEDULED';
  scope: 'ORGANIZATION' | 'WEBSITE' | 'ENVIRONMENT';
  environment: ApiEnvironment | null;
  websiteId: string | null;
  executiveTemplate: ExecutiveReportTemplate | null;
  rangeStart: string;
  rangeEnd: string;
  rowCount: number;
  generatedAt: string | null;
  createdAt: string;
}

export interface ComplianceControl {
  id: string;
  organizationId: string;
  framework: ComplianceFramework;
  code: string;
  title: string;
  description: string;
  status: ComplianceControlStatus;
  ownerId: string | null;
  ownerName: string;
  evidenceUrl: string | null;
  evidenceNotes: string;
  evidenceUpdatedAt: string | null;
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutiveQuery {
  days?: number;
  from?: string;
  to?: string;
  websiteId?: string;
  environment?: ApiEnvironment;
}

function rangeParams(query: ExecutiveQuery): URLSearchParams {
  const params = new URLSearchParams({ days: String(query.days ?? 30) });
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  if (query.websiteId) params.set('websiteId', query.websiteId);
  if (query.environment) params.set('environment', query.environment);
  return params;
}

export function fetchExecutiveOverview(
  organizationId: string,
  query: ExecutiveQuery,
  signal?: AbortSignal,
) {
  return apiRequest<ExecutiveOverviewResponse>(
    `/organizations/${organizationId}/executive/overview?${rangeParams(query).toString()}`,
    { signal },
  );
}

export function fetchRiskScore(
  organizationId: string,
  query: ExecutiveQuery,
  signal?: AbortSignal,
) {
  return apiRequest<RiskScoreResponse>(
    `/organizations/${organizationId}/executive/risk-score?${rangeParams(query).toString()}`,
    { signal },
  );
}

export function fetchBusinessImpact(
  organizationId: string,
  query: ExecutiveQuery & {
    limit?: number;
    offset?: number;
    severity?: ExecutiveSeverity;
    status?: ExecutiveIncidentStatus;
  },
  signal?: AbortSignal,
) {
  const params = rangeParams(query);
  if (query.limit) params.set('limit', String(query.limit));
  if (query.offset) params.set('offset', String(query.offset));
  if (query.severity) params.set('severity', query.severity);
  if (query.status) params.set('status', query.status);
  return apiRequest<BusinessImpactResponse>(
    `/organizations/${organizationId}/executive/business-impact?${params.toString()}`,
    { signal },
  );
}

export function fetchExecutiveIncidents(
  organizationId: string,
  query: ExecutiveQuery & {
    limit?: number;
    offset?: number;
    severity?: ExecutiveSeverity;
    status?: ExecutiveIncidentStatus;
  },
  signal?: AbortSignal,
) {
  const params = rangeParams(query);
  if (query.limit) params.set('limit', String(query.limit));
  if (query.offset) params.set('offset', String(query.offset));
  if (query.severity) params.set('severity', query.severity);
  if (query.status) params.set('status', query.status);
  return apiRequest<IncidentSummaryResponse>(
    `/organizations/${organizationId}/executive/incidents?${params.toString()}`,
    { signal },
  );
}

export function fetchExecutiveIncident(
  organizationId: string,
  incidentId: string,
  signal?: AbortSignal,
) {
  return apiRequest<IncidentDetailResponse>(
    `/organizations/${organizationId}/executive/incidents/${incidentId}`,
    { signal },
  );
}

export function fetchExecutiveTrends(
  organizationId: string,
  query: ExecutiveQuery,
  signal?: AbortSignal,
) {
  return apiRequest<TrendsResponse>(
    `/organizations/${organizationId}/executive/security-trends?${rangeParams(query).toString()}`,
    { signal },
  );
}

export function fetchExecutiveCompliance(
  organizationId: string,
  framework?: ComplianceFramework,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  if (framework) params.set('framework', framework);
  const suffix = params.toString();
  return apiRequest<ComplianceSummaryResponse>(
    `/organizations/${organizationId}/executive/compliance${suffix ? `?${suffix}` : ''}`,
    { signal },
  );
}

export function fetchExecutiveRecommendations(
  organizationId: string,
  query: ExecutiveQuery,
  signal?: AbortSignal,
) {
  return apiRequest<RecommendationsResponse>(
    `/organizations/${organizationId}/executive/recommendations?${rangeParams(query).toString()}`,
    { signal },
  );
}

// ---------------------------------------------------------------- compliance

export function fetchComplianceControls(
  organizationId: string,
  options: {
    framework?: ComplianceFramework;
    status?: ComplianceControlStatus;
    search?: string;
    limit?: number;
    offset?: number;
  } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    limit: String(options.limit ?? 100),
    offset: String(options.offset ?? 0),
  });
  if (options.framework) params.set('framework', options.framework);
  if (options.status) params.set('status', options.status);
  if (options.search) params.set('search', options.search);
  return apiRequest<Page<ComplianceControl>>(
    `/organizations/${organizationId}/compliance/controls?${params.toString()}`,
    { signal },
  );
}

export function fetchComplianceSummary(
  organizationId: string,
  framework?: ComplianceFramework,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  if (framework) params.set('framework', framework);
  const suffix = params.toString();
  return apiRequest<ComplianceSummaryResponse>(
    `/organizations/${organizationId}/compliance/summary${suffix ? `?${suffix}` : ''}`,
    { signal },
  );
}

export function initializeComplianceFramework(
  organizationId: string,
  framework: ComplianceFramework,
) {
  return apiRequest<{
    framework: ComplianceFramework;
    created: number;
    summary: ComplianceFrameworkSummary | null;
  }>(`/organizations/${organizationId}/compliance/frameworks/initialize`, {
    method: 'POST',
    body: { framework },
  });
}

export function updateComplianceControl(
  organizationId: string,
  controlId: string,
  input: {
    status?: ComplianceControlStatus;
    ownerName?: string;
    evidenceUrl?: string | null;
    evidenceNotes?: string;
    nextReviewAt?: string | null;
    lastReviewedAt?: string | null;
  },
) {
  return apiRequest<ComplianceControl>(
    `/organizations/${organizationId}/compliance/controls/${controlId}`,
    { method: 'PATCH', body: input },
  );
}

// -------------------------------------------------------------------- reports

export function fetchExecutiveReports(
  organizationId: string,
  options: { limit?: number; offset?: number; template?: ExecutiveReportTemplate; search?: string } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    limit: String(options.limit ?? 100),
    offset: String(options.offset ?? 0),
  });
  if (options.template) params.set('template', options.template);
  if (options.search) params.set('search', options.search);
  return apiRequest<Page<ExecutiveReport>>(
    `/organizations/${organizationId}/executive/reports?${params.toString()}`,
    { signal },
  );
}

export function createExecutiveReport(
  organizationId: string,
  input: {
    template: ExecutiveReportTemplate;
    name?: string;
    format?: 'PDF' | 'CSV';
    websiteId?: string | null;
    environment?: ApiEnvironment | null;
    rangeStart?: string;
    rangeEnd?: string;
    days?: number;
  },
) {
  return apiRequest<ExecutiveReport>(`/organizations/${organizationId}/executive/reports`, {
    method: 'POST',
    body: { format: 'PDF', days: 30, ...input },
  });
}

export function deleteExecutiveReport(organizationId: string, reportId: string) {
  return apiRequest<{ id: string; deleted: boolean }>(
    `/organizations/${organizationId}/executive/reports/${reportId}`,
    { method: 'DELETE' },
  );
}

export function downloadExecutiveReport(
  organizationId: string,
  reportId: string,
  format: 'csv' | 'pdf',
): Promise<{ blob: Blob; filename: string | null }> {
  return apiDownload(
    `/organizations/${organizationId}/executive/reports/${reportId}/download?format=${format}`,
  );
}

export const EXECUTIVE_TEMPLATE_OPTIONS: Array<{
  value: ExecutiveReportTemplate;
  label: string;
  description: string;
}> = [
  {
    value: 'WEEKLY_SUMMARY',
    label: 'Weekly Security Summary',
    description: 'Seven-day posture, incidents and priorities.',
  },
  {
    value: 'MONTHLY_REPORT',
    label: 'Monthly Security Report',
    description: 'Thirty-day trend, compliance and business impact.',
  },
  {
    value: 'QUARTERLY_REVIEW',
    label: 'Quarterly Security Review',
    description: 'Ninety-day posture review for leadership.',
  },
  {
    value: 'SECURITY_POSTURE',
    label: 'Security Posture Report',
    description: 'Current risk score, factor evidence and coverage.',
  },
  {
    value: 'COMPLIANCE_SUMMARY',
    label: 'Compliance Summary',
    description: 'Recorded control status and evidence gaps.',
  },
  {
    value: 'CRITICAL_INCIDENT',
    label: 'Critical Incident Report',
    description: 'Executive incident narrative and next steps.',
  },
];

export function templateLabel(template: ExecutiveReportTemplate | null): string {
  return (
    EXECUTIVE_TEMPLATE_OPTIONS.find((option) => option.value === template)?.label ??
    'Executive report'
  );
}

export const FRAMEWORK_LABELS: Record<ComplianceFramework, string> = {
  ISO_27001: 'ISO/IEC 27001',
  SOC_2: 'SOC 2',
  GDPR: 'GDPR',
};

export const CONTROL_STATUS_LABELS: Record<ComplianceControlStatus, string> = {
  NOT_ASSESSED: 'Not assessed',
  COMPLIANT: 'Compliant',
  PARTIALLY_COMPLIANT: 'Partially compliant',
  NON_COMPLIANT: 'Non-compliant',
  NEEDS_REVIEW: 'Needs review',
};
