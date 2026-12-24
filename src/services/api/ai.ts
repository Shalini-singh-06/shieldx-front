import { apiRequest } from './client';

export type AiAnalysisKind =
  | 'INCIDENT_ANALYSIS'
  | 'CLASSIFICATION'
  | 'CORRELATION'
  | 'TIMELINE'
  | 'DAILY_REPORT'
  | 'QUERY';

export type AiAnalysisStatus = 'COMPLETED' | 'INSUFFICIENT_EVIDENCE' | 'FAILED';
export type AiRecommendationStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
export type AiRecommendationAction =
  | 'MONITOR'
  | 'BLOCK_TEMPORARY'
  | 'ADD_RATE_LIMIT'
  | 'ENABLE_CHALLENGE'
  | 'TUNE_RULE'
  | 'REVIEW_RULE'
  | 'INVESTIGATE'
  | 'NO_ACTION';

export interface AiEvidenceRef {
  id: string;
  kind: 'security_event' | 'incident';
  description: string;
  occurredAt: string | null;
  signal: string;
}

export interface AiAnalysisUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costUsd: number;
  estimated: boolean;
}

export interface AiRecommendation {
  id: string;
  organizationId: string;
  analysisId: string;
  action: AiRecommendationAction;
  targetType: string;
  targetRef: string;
  title: string;
  rationale: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  evidenceIds: string[];
  status: AiRecommendationStatus;
  advisoryOnly: boolean;
  policyValidated: boolean;
  policyIssues: string[];
  reviewedById: string | null;
  reviewedAt: string | null;
  decisionNote: string;
  appliedAutomatically: false;
  createdAt: string;
  updatedAt: string;
}

export interface AiAnalysis {
  id: string;
  organizationId: string;
  websiteId: string | null;
  incidentId: string | null;
  kind: AiAnalysisKind;
  status: AiAnalysisStatus;
  summary: string;
  answer: string | null;
  confidence: number;
  severity: string | null;
  falsePositiveVerdict: string | null;
  classifications: Array<{
    category: string;
    confidence: number;
    rationale: string;
    evidenceIds: string[];
  }>;
  severityRecommendation: {
    level: string;
    confidence: number;
    rationale: string;
    evidenceIds: string[];
  } | null;
  rootCauses: Array<{
    hypothesis: string;
    confidence: number;
    rationale: string;
    evidenceIds: string[];
  }>;
  falsePositive: {
    verdict: string;
    confidence: number;
    rationale: string;
    evidenceIds: string[];
  } | null;
  timeline: Array<{
    occurredAt: string;
    title: string;
    description: string;
    evidenceIds: string[];
    significance: string;
  }>;
  evidence: AiEvidenceRef[];
  missingEvidence: string[];
  caveats: string[];
  injectionSignals: string[];
  redactionCount: number;
  simulated: boolean;
  provider: string;
  model: string;
  usage: AiAnalysisUsage;
  requestedById: string | null;
  createdAt: string;
  recommendationCount: number;
  recommendations?: AiRecommendation[];
  advisoryOnly: true;
  requiresHumanApproval: true;
}

export interface AiUsage {
  analyses: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  pendingRecommendations: number;
  byKind: Record<string, number>;
  service: {
    tenantId: string;
    analyses: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    costUsd: number;
    byKind: Record<string, number>;
    provider: string;
    simulated: boolean;
    notice: string;
  } | null;
  notice: string;
}

export interface AiOverview extends AiUsage {
  recentAnalyses: AiAnalysis[];
  providerNotice: string;
}

function base(organizationId: string): string {
  return `/organizations/${organizationId}/ai`;
}

export function fetchAiOverview(organizationId: string, signal?: AbortSignal) {
  return apiRequest<AiOverview>(`${base(organizationId)}/overview`, { signal });
}

export function fetchAiUsage(organizationId: string, signal?: AbortSignal) {
  return apiRequest<AiUsage>(`${base(organizationId)}/usage`, { signal });
}

export function fetchAiAnalyses(organizationId: string, signal?: AbortSignal) {
  return apiRequest<{ total: number; limit: number; offset: number; items: AiAnalysis[] }>(
    `${base(organizationId)}/analyses?limit=20`,
    { signal },
  );
}

export function fetchAiRecommendations(
  organizationId: string,
  status?: AiRecommendationStatus,
  signal?: AbortSignal,
) {
  const query = status ? `?limit=50&status=${status}` : '?limit=50';
  return apiRequest<{
    total: number;
    limit: number;
    offset: number;
    items: AiRecommendation[];
  }>(`${base(organizationId)}/recommendations${query}`, { signal });
}

export function analyzeIncident(
  organizationId: string,
  input: { incidentId: string; windowMinutes?: number; eventLimit?: number },
) {
  return apiRequest<AiAnalysis>(`${base(organizationId)}/analyses/incident`, {
    method: 'POST',
    body: input,
  });
}

export function askAiAnalyst(
  organizationId: string,
  input: { question: string; websiteId?: string | null },
) {
  return apiRequest<AiAnalysis>(`${base(organizationId)}/analyses/query`, {
    method: 'POST',
    body: {
      question: input.question,
      ...(input.websiteId ? { websiteId: input.websiteId } : {}),
    },
  });
}

export function validateAiRecommendation(organizationId: string, recommendationId: string) {
  return apiRequest<AiRecommendation>(
    `${base(organizationId)}/recommendations/${recommendationId}/validate`,
    { method: 'POST' },
  );
}

export function approveAiRecommendation(
  organizationId: string,
  recommendationId: string,
  note?: string,
) {
  return apiRequest<AiRecommendation>(
    `${base(organizationId)}/recommendations/${recommendationId}/approve`,
    { method: 'POST', body: { note } },
  );
}

export function rejectAiRecommendation(
  organizationId: string,
  recommendationId: string,
  note?: string,
) {
  return apiRequest<AiRecommendation>(
    `${base(organizationId)}/recommendations/${recommendationId}/reject`,
    { method: 'POST', body: { note } },
  );
}
