import { apiDownload, apiRequest } from './client';
import type { WebsiteTelemetry } from './gateways';
import type { ApiEnvironment, Page } from './websites';

export type ApiWafAction = 'BLOCK' | 'CHALLENGE' | 'LOG';
export type ApiWafSeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ApiWafCategory =
  | 'sqli'
  | 'xss'
  | 'path_traversal'
  | 'command_injection'
  | 'lfi'
  | 'rfi'
  | 'protocol_anomaly'
  | 'suspicious'
  | 'custom';

export interface ApiWafCondition {
  variable: string;
  operator: string;
  pattern: string;
}

export interface ApiWafRule {
  id: string;
  organizationId: string;
  websiteId: string | null;
  ruleKey: string;
  name: string;
  description: string;
  category: string;
  pattern: string;
  severity: string;
  version: number;
  conditions: ApiWafCondition[] | unknown;
  managed: boolean;
  action: ApiWafAction;
  priority: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWafRuleInput {
  name: string;
  description?: string;
  category?: ApiWafCategory;
  severity?: ApiWafSeverity;
  pattern?: string;
  conditions?: ApiWafCondition[];
  action?: ApiWafAction;
  priority?: number;
  enabled?: boolean;
  websiteId?: string | null;
}

export type UpdateWafRuleInput = Partial<CreateWafRuleInput>;

export interface WafTestResult {
  action?: string;
  blocked?: boolean;
  wouldBlock?: boolean;
  mode?: string;
  matchedRules?: unknown[];
  [key: string]: unknown;
}

export type ApiIpAction = 'ALLOW' | 'LOG' | 'CHALLENGE' | 'BLOCK' | 'TEMPORARY_BLOCK';

export interface ApiIpListEntry {
  id: string;
  organizationId: string;
  websiteId: string | null;
  value: string;
  type: 'ALLOW' | 'MONITOR' | 'BLOCK';
  action: ApiIpAction;
  reason: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIpListInput {
  value: string;
  action?: ApiIpAction;
  reason?: string;
  expiresAt?: string | null;
  websiteId?: string | null;
}

export type PolicyMode = 'MONITOR' | 'SIMULATE' | 'ENFORCE';

export interface ApiPolicy {
  id: string;
  organizationId: string;
  websiteId: string | null;
  name: string;
  description: string;
  mode: PolicyMode;
  enabled: boolean;
  environment: ApiEnvironment | null;
  wafEnabled: boolean;
  wafParanoiaLevel: number;
  trafficProtectionEnabled: boolean;
  updatedAt: string;
  createdAt: string;
  _count?: { rules?: number; versions?: number; assignments?: number };
}

export function fetchWafRules(
  organizationId: string,
  options: { limit?: number; search?: string } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ limit: String(options.limit ?? 200) });
  if (options.search) params.set('search', options.search);
  return apiRequest<Page<ApiWafRule>>(
    `/organizations/${organizationId}/waf-rules?${params.toString()}`,
    { signal },
  );
}

export function fetchWafRule(organizationId: string, ruleId: string, signal?: AbortSignal) {
  return apiRequest<ApiWafRule>(`/organizations/${organizationId}/waf-rules/${ruleId}`, {
    signal,
  });
}

export function createWafRule(organizationId: string, input: CreateWafRuleInput) {
  return apiRequest<ApiWafRule>(`/organizations/${organizationId}/waf-rules`, {
    method: 'POST',
    body: input,
  });
}

export function updateWafRule(
  organizationId: string,
  ruleId: string,
  input: UpdateWafRuleInput,
) {
  return apiRequest<ApiWafRule>(`/organizations/${organizationId}/waf-rules/${ruleId}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteWafRule(organizationId: string, ruleId: string) {
  return apiRequest<{ deleted: boolean }>(
    `/organizations/${organizationId}/waf-rules/${ruleId}`,
    { method: 'DELETE' },
  );
}

/** Runs a draft or saved rule against the gateway evaluator (no traffic is blocked). */
export function testWafRule(
  organizationId: string,
  input: {
    mode?: 'MONITOR' | 'SIMULATE' | 'ENFORCE';
    ruleId?: string;
    rule?: CreateWafRuleInput;
    request?: { method?: string; uri?: string; clientIp?: string };
  },
) {
  return apiRequest<WafTestResult>(`/organizations/${organizationId}/waf-rules/test`, {
    method: 'POST',
    body: { mode: 'SIMULATE', ...input },
  });
}

export function fetchIpLists(
  organizationId: string,
  options: { limit?: number; search?: string; action?: ApiIpAction } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ limit: String(options.limit ?? 200) });
  if (options.search) params.set('search', options.search);
  if (options.action) params.set('action', options.action);
  return apiRequest<Page<ApiIpListEntry>>(
    `/organizations/${organizationId}/ip-lists?${params.toString()}`,
    { signal },
  );
}

export function createIpList(organizationId: string, input: CreateIpListInput) {
  return apiRequest<ApiIpListEntry>(`/organizations/${organizationId}/ip-lists`, {
    method: 'POST',
    body: input,
  });
}

export function updateIpList(
  organizationId: string,
  entryId: string,
  input: { action?: ApiIpAction; reason?: string; expiresAt?: string | null },
) {
  return apiRequest<ApiIpListEntry>(`/organizations/${organizationId}/ip-lists/${entryId}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteIpList(organizationId: string, entryId: string) {
  return apiRequest<{ deleted: boolean }>(
    `/organizations/${organizationId}/ip-lists/${entryId}`,
    { method: 'DELETE' },
  );
}

export function fetchPolicies(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<ApiPolicy>>(
    `/organizations/${organizationId}/policies?limit=200`,
    { signal },
  );
}

export function createPolicy(
  organizationId: string,
  input: { name: string; mode?: PolicyMode; description?: string; wafEnabled?: boolean },
) {
  return apiRequest<ApiPolicy>(`/organizations/${organizationId}/policies`, {
    method: 'POST',
    body: input,
  });
}

export function updatePolicy(
  organizationId: string,
  policyId: string,
  input: { mode?: PolicyMode; enabled?: boolean; wafEnabled?: boolean },
) {
  return apiRequest<ApiPolicy>(`/organizations/${organizationId}/policies/${policyId}`, {
    method: 'PATCH',
    body: input,
  });
}

// ---------------------------------------------------------------- Phase 13
// Centralized security management: derived protection state, environment
// rollups, reusable policy assignments/approvals and stored reports.

export type ProtectionStateKey =
  | 'pending_verification'
  | 'verified'
  | 'ssl_pending'
  | 'configuration_pending'
  | 'protected'
  | 'failed'
  | 'suspended';

export interface ApiProtectionState {
  key: ProtectionStateKey;
  label: string;
  tone: 'amber' | 'sky' | 'emerald' | 'rose' | 'slate';
  gatewayVerified: boolean;
}

export interface ApiSecurityOverview {
  range: { from: string; to: string };
  generatedAt: string;
  source: string;
  note: string;
  kpis: {
    totalOrganizations: number;
    totalWebsites: number;
    protectedWebsites: number;
    pendingVerification: number;
    configurationPending: number;
    sslPending: number;
    failedWebsites: number;
    suspendedWebsites: number;
    activeIncidents: number;
    totalBlockedRequests: number;
    totalAllowedRequests: number;
    totalChallengedRequests: number;
    totalEvents: number;
    simulatedEvents: number;
    observedEvents: number;
  };
  attackCategories: Array<{ category: string; count: number }>;
  traffic: {
    total: number;
    blocked: number;
    allowed: number;
    challenged: number;
    logged: number;
    simulated: number;
  };
  incidents: Record<string, number>;
  ssl: {
    byStatus: { active: number; pending: number; expired: number };
    expiringSoon: number;
    total: number;
  };
  environments: Array<{
    environment: ApiEnvironment;
    websites: number;
    protectedWebsites: number;
    pending: number;
    failed: number;
    suspended: number;
  }>;
  websites: Array<{
    id: string;
    name: string;
    domain: string;
    environment: ApiEnvironment;
    health: string;
    lastTrafficAt: string | null;
    protection: ApiProtectionState;
  }>;
}

export interface ApiWebsiteSecurityStatus {
  range: { from: string; to: string };
  website: {
    id: string;
    name: string;
    domain: string;
    status: string;
    environment: ApiEnvironment;
    protectionMode: string;
    onboardingState: string;
    proxyStatus: string;
    proxyStatusDetail: string | null;
    health: string;
    healthMessage: string | null;
    lastHealthCheckAt: string | null;
    lastTrafficAt: string | null;
    trafficVerifiedAt: string | null;
    protectionActivatedAt: string | null;
  };
  protection: ApiProtectionState;
  /** Verified gateway telemetry for this website. Never a health guess. */
  telemetry: WebsiteTelemetry;
  domains: Array<{
    id: string;
    domain: string;
    method: string;
    status: string;
    isPrimary: boolean;
    verifiedAt: string | null;
    lastCheckedAt: string | null;
    failureReason: string | null;
  }>;
  ssl: Array<{
    id: string;
    issuer: string;
    status: string;
    issuedAt: string | null;
    expiresAt: string | null;
    autoRenew: boolean;
    simulated: boolean;
  }>;
  traffic: { total: number; blocked: number; allowed: number; challenged: number };
  attackCategories: Array<{ category: string; count: number }>;
  incidents: Record<string, number>;
  policies: Array<{
    assignmentId: string;
    policyId: string;
    name: string;
    mode: PolicyMode;
    enabled: boolean;
    overrides: unknown;
  }>;
}

export interface ApiSecurityEvent {
  id: string;
  eventId: string;
  websiteId: string | null;
  occurredAt: string;
  sourceIp: string;
  country: string | null;
  method: string;
  path: string;
  statusCode: number;
  action: string;
  severity: string;
  category: string | null;
  ruleId: string | null;
  simulated: boolean;
}

export interface ApiEnvironmentSummary {
  environment: ApiEnvironment;
  websites: Array<{
    id: string;
    name: string;
    domain: string;
    eventCount: number;
    lastTrafficAt: string | null;
    protection: ApiProtectionState;
  }>;
  websiteCount: number;
  protectedCount: number;
  policyCount: number;
  assignmentCount: number;
  eventCount: number;
}

export interface ApiEnvironmentComparisonItem {
  environment: ApiEnvironment;
  websiteCount: number;
  protectedCount: number;
  pendingCount: number;
  totalEvents: number;
  blockedEvents: number;
  websites: Array<{
    id: string;
    name: string;
    protection: ApiProtectionState;
    eventCount: number;
  }>;
}

export interface ApiPolicyAssignment {
  id: string;
  organizationId: string;
  policyId: string;
  websiteId: string;
  environment: ApiEnvironment;
  mode: PolicyMode | null;
  enabled: boolean;
  overrides: unknown;
  assignedById: string | null;
  createdAt: string;
  updatedAt: string;
  policy: { id: string; name: string; mode: PolicyMode; enabled: boolean; environment: ApiEnvironment | null };
  website: { id: string; name: string; domain: string; environment: ApiEnvironment };
}

export type PolicyApprovalType = 'ASSIGN' | 'UPDATE' | 'PROMOTE';
export type PolicyApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface ApiPolicyApproval {
  id: string;
  organizationId: string;
  policyId: string;
  websiteId: string | null;
  environment: ApiEnvironment;
  type: PolicyApprovalType;
  status: PolicyApprovalStatus;
  payload: unknown;
  validation: unknown;
  note: string;
  requestedById: string | null;
  decidedById: string | null;
  decidedAt: string | null;
  createdAt: string;
  policy: { id: string; name: string; mode: PolicyMode };
  website: { id: string; name: string; domain: string } | null;
}

export interface ApiPolicyMutationResult {
  applied: boolean;
  requiresApproval: boolean;
  environment?: ApiEnvironment;
  assignment?: ApiPolicyAssignment;
  approval?: ApiPolicyApproval;
  deleted?: boolean;
  validation?: unknown;
}

export interface PolicyOverrides {
  rateLimit?: { enabled: boolean; requestsPerMinute?: number };
  botProtection?: { enabled: boolean };
  apiProtection?: { enabled: boolean };
  ipAllowlist?: string[];
  ipBlocklist?: string[];
}

export type ReportScope = 'ORGANIZATION' | 'WEBSITE' | 'ENVIRONMENT';
export type ReportFormat = 'PDF' | 'CSV' | 'JSON';

export interface ApiSecurityReport {
  id: string;
  name: string;
  format: ReportFormat;
  status: 'READY' | 'GENERATING' | 'SCHEDULED';
  scope: ReportScope;
  environment: ApiEnvironment | null;
  websiteId: string | null;
  rangeStart: string;
  rangeEnd: string;
  rowCount: number;
  generatedAt: string | null;
  createdAt: string;
}

export function fetchSecurityOverview(
  organizationId: string,
  options: { days?: number; environment?: ApiEnvironment; websiteId?: string } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ days: String(options.days ?? 30) });
  if (options.environment) params.set('environment', options.environment);
  if (options.websiteId) params.set('websiteId', options.websiteId);
  return apiRequest<ApiSecurityOverview>(
    `/organizations/${organizationId}/security-overview?${params.toString()}`,
    { signal },
  );
}

export function fetchWebsiteSecurityStatus(
  organizationId: string,
  websiteId: string,
  options: { days?: number } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ days: String(options.days ?? 30) });
  return apiRequest<ApiWebsiteSecurityStatus>(
    `/organizations/${organizationId}/websites/${websiteId}/security-status?${params.toString()}`,
    { signal },
  );
}

export function fetchWebsiteSecurityEvents(
  organizationId: string,
  websiteId: string,
  options: { limit?: number; offset?: number; severity?: string; action?: string; days?: number } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    limit: String(options.limit ?? 50),
    offset: String(options.offset ?? 0),
    days: String(options.days ?? 30),
  });
  if (options.severity) params.set('severity', options.severity);
  if (options.action) params.set('action', options.action);
  return apiRequest<Page<ApiSecurityEvent>>(
    `/organizations/${organizationId}/websites/${websiteId}/security-events?${params.toString()}`,
    { signal },
  );
}

export function fetchEnvironments(
  organizationId: string,
  options: { days?: number } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ days: String(options.days ?? 30) });
  return apiRequest<{ range: { from: string; to: string }; items: ApiEnvironmentSummary[] }>(
    `/organizations/${organizationId}/environments?${params.toString()}`,
    { signal },
  );
}

export function fetchEnvironmentComparison(
  organizationId: string,
  options: { days?: number } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ days: String(options.days ?? 30) });
  return apiRequest<{ range: { from: string; to: string }; items: ApiEnvironmentComparisonItem[] }>(
    `/organizations/${organizationId}/environments/comparison?${params.toString()}`,
    { signal },
  );
}

export function fetchPolicyAssignments(
  organizationId: string,
  options: { limit?: number; websiteId?: string; environment?: ApiEnvironment } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ limit: String(options.limit ?? 200) });
  if (options.websiteId) params.set('websiteId', options.websiteId);
  if (options.environment) params.set('environment', options.environment);
  return apiRequest<Page<ApiPolicyAssignment>>(
    `/organizations/${organizationId}/policies/assignments?${params.toString()}`,
    { signal },
  );
}

export function assignPolicy(
  organizationId: string,
  policyId: string,
  input: {
    websiteId: string;
    mode?: PolicyMode | null;
    enabled?: boolean;
    overrides?: PolicyOverrides;
    note?: string;
  },
) {
  return apiRequest<ApiPolicyMutationResult>(
    `/organizations/${organizationId}/policies/${policyId}/assign`,
    { method: 'POST', body: { enabled: true, overrides: {}, note: '', ...input } },
  );
}

export function updatePolicyAssignment(
  organizationId: string,
  assignmentId: string,
  input: { mode?: PolicyMode | null; enabled?: boolean; overrides?: PolicyOverrides; note?: string },
) {
  return apiRequest<ApiPolicyMutationResult>(
    `/organizations/${organizationId}/policies/assignments/${assignmentId}`,
    { method: 'PATCH', body: { note: '', ...input } },
  );
}

export function removePolicyAssignment(
  organizationId: string,
  assignmentId: string,
  note = '',
) {
  const params = new URLSearchParams({ note });
  return apiRequest<ApiPolicyMutationResult>(
    `/organizations/${organizationId}/policies/assignments/${assignmentId}?${params.toString()}`,
    { method: 'DELETE' },
  );
}

export function promotePolicy(
  organizationId: string,
  policyId: string,
  input: {
    fromEnvironment: ApiEnvironment;
    toEnvironment: 'PRODUCTION';
    targetWebsiteIds: string[];
    note?: string;
  },
) {
  return apiRequest<ApiPolicyMutationResult>(
    `/organizations/${organizationId}/policies/${policyId}/promote`,
    { method: 'POST', body: { note: '', ...input } },
  );
}

export function fetchPolicyApprovals(
  organizationId: string,
  options: { limit?: number; status?: PolicyApprovalStatus; policyId?: string } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ limit: String(options.limit ?? 200) });
  if (options.status) params.set('status', options.status);
  if (options.policyId) params.set('policyId', options.policyId);
  return apiRequest<Page<ApiPolicyApproval>>(
    `/organizations/${organizationId}/policies/approvals?${params.toString()}`,
    { signal },
  );
}

export function approvePolicyChange(
  organizationId: string,
  approvalId: string,
  note = '',
) {
  return apiRequest<{ approval: ApiPolicyApproval; applied: Record<string, unknown> }>(
    `/organizations/${organizationId}/policies/approvals/${approvalId}/approve`,
    { method: 'POST', body: { note } },
  );
}

export function rejectPolicyChange(
  organizationId: string,
  approvalId: string,
  note = '',
) {
  return apiRequest<{ approval: ApiPolicyApproval }>(
    `/organizations/${organizationId}/policies/approvals/${approvalId}/reject`,
    { method: 'POST', body: { note } },
  );
}

export function fetchSecurityReports(
  organizationId: string,
  options: { limit?: number; scope?: ReportScope; websiteId?: string } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ limit: String(options.limit ?? 100) });
  if (options.scope) params.set('scope', options.scope);
  if (options.websiteId) params.set('websiteId', options.websiteId);
  return apiRequest<Page<ApiSecurityReport>>(
    `/organizations/${organizationId}/security-reports?${params.toString()}`,
    { signal },
  );
}

export function createSecurityReport(
  organizationId: string,
  input: {
    name: string;
    format?: ReportFormat;
    scope?: ReportScope;
    websiteId?: string | null;
    environment?: ApiEnvironment | null;
    days?: number;
  },
) {
  return apiRequest<ApiSecurityReport & { summary?: unknown }>(
    `/organizations/${organizationId}/security-reports`,
    { method: 'POST', body: input },
  );
}

export function deleteSecurityReport(organizationId: string, reportId: string) {
  return apiRequest<{ deleted: boolean }>(
    `/organizations/${organizationId}/security-reports/${reportId}`,
    { method: 'DELETE' },
  );
}

export async function downloadSecurityReport(
  organizationId: string,
  reportId: string,
  format: 'csv' | 'pdf',
): Promise<{ blob: Blob; filename: string | null }> {
  return apiDownload(
    `/organizations/${organizationId}/security-reports/${reportId}/download?format=${format}`,
  );
}

export interface PolicyValidationResult {
  valid: boolean;
  errors?: Array<{ path?: string; message: string } | string>;
  warnings?: Array<{ path?: string; message: string } | string>;
  [key: string]: unknown;
}

export function validatePolicy(organizationId: string, policyId: string) {
  return apiRequest<PolicyValidationResult>(
    `/organizations/${organizationId}/policies/${policyId}/validate`,
    { method: 'POST', body: {} },
  );
}
