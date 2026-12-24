import { apiRequest } from './client';
import type { ApiEnvironment } from './websites';

// ---------------------------------------------------------------------------
// Security Health Score client. Every figure is computed by the control API
// from stored evidence; the dashboard only renders what the API returns and
// never substitutes a hardcoded score.
// ---------------------------------------------------------------------------

export type SecurityScoreCategoryKey =
  | 'WEBSITE_PROTECTION'
  | 'API_SECURITY'
  | 'CLOUD_COMPLIANCE'
  | 'INCIDENT_MANAGEMENT';

export type SecurityPosture =
  | 'EXCELLENT'
  | 'GOOD'
  | 'NEEDS_IMPROVEMENT'
  | 'AT_RISK'
  | 'CRITICAL';

export type SecurityScoreStatus = 'AVAILABLE' | 'INSUFFICIENT_DATA';
export type SecurityScoreScope = 'ORGANIZATION' | 'WEBSITE' | 'ENVIRONMENT';
export type SecurityFactorStatus = 'PASS' | 'FAIL' | 'MISSING' | 'STALE' | 'NOT_CONNECTED';
export type SecuritySeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

export interface SecurityHealthQuery {
  websiteId?: string;
  environment?: ApiEnvironment;
}

export interface SecurityHealthControl {
  key: string;
  label: string;
  status: SecurityFactorStatus;
  points: number;
  earned: number;
  detail: string;
  evidenceSource: string;
  evidenceAt: string | null;
}

export interface SecurityHealthDeduction {
  key: string;
  label: string;
  status: SecurityFactorStatus;
  severity: SecuritySeverity;
  pointsDeducted: number;
  reason: string;
  assetType: string;
  assetId: string | null;
  assetName: string;
  evidenceSource: string;
  evidenceAt: string | null;
  href: string | null;
  metadata: Record<string, unknown>;
}

export interface SecurityHealthCategory {
  key: SecurityScoreCategoryKey;
  label: string;
  weight: number;
  effectiveWeight: number;
  connected: boolean;
  status: SecurityScoreStatus;
  score: number | null;
  coveragePercent: number;
  passedControls: number;
  failedControls: number;
  missingEvidence: number;
  staleEvidence: number;
  summary: string;
  controls: SecurityHealthControl[];
  evidence: Record<string, unknown>;
  impactedOverallPoints: number | null;
  deductions: SecurityHealthDeduction[];
  overallStatus: SecurityScoreStatus;
}

export interface SecurityHealthRecommendation {
  id: string;
  categoryKey: SecurityScoreCategoryKey;
  categoryLabel: string;
  severity: SecuritySeverity;
  title: string;
  assetType: string;
  assetId: string | null;
  assetName: string;
  reason: string;
  action: string;
  owner: string;
  status: string;
  estimatedImprovement: number | null;
  href: string | null;
  evidence: Record<string, unknown>;
}

export interface SecurityHealthMethodology {
  weights: Record<SecurityScoreCategoryKey, number>;
  thresholds: Array<{ posture: SecurityPosture; minimumScore: number }>;
  minimumCoverage: number;
  freshnessDays: number;
  formula: string;
  coverageDefinition: string;
  limitations: string[];
}

export interface SecurityHealthOverview {
  scope: SecurityScoreScope;
  websiteId: string | null;
  environment: ApiEnvironment | null;
  scoringVersion: string;
  status: SecurityScoreStatus;
  available: boolean;
  score: number | null;
  posture: SecurityPosture | null;
  postureLabel: string | null;
  coveragePercent: number;
  minimumCoverage: number;
  totalWeight: number;
  connectedWeight: number;
  previous: {
    score: number | null;
    posture: SecurityPosture | null;
    postureLabel: string | null;
    calculatedAt: string;
    coveragePercent: number;
    delta: number | null;
  } | null;
  categories: SecurityHealthCategory[];
  recommendations: SecurityHealthRecommendation[];
  reasons: string[];
  evidence: Record<string, unknown>;
  sourceUpdatedAt: string | null;
  calculatedAt: string;
  lastCalculatedAt: string;
  detailAccess: boolean;
  simulated: boolean;
  methodology: SecurityHealthMethodology;
  note: string;
}

export interface SecurityHealthCategoriesResponse {
  scoringVersion: string;
  scope: SecurityScoreScope;
  status: SecurityScoreStatus;
  coveragePercent: number;
  minimumCoverage: number;
  categories: SecurityHealthCategory[];
  reasons: string[];
  calculatedAt: string;
}

export interface SecurityHealthFactor {
  id: string;
  categoryKey: SecurityScoreCategoryKey;
  categoryLabel: string;
  key: string;
  label: string;
  status: SecurityFactorStatus;
  severity: SecuritySeverity | null;
  pointsDeducted: number;
  reason: string;
  assetType: string;
  assetId: string | null;
  assetName: string;
  evidenceSource: string;
  evidenceAt: string | null;
  metadata: Record<string, unknown> | null;
  href: string | null;
}

export interface SecurityHealthFactorsResponse {
  snapshotId: string;
  scoringVersion: string;
  status: SecurityScoreStatus;
  detailAccess: boolean;
  total: number;
  items: SecurityHealthFactor[];
}

export interface SecurityHealthRecommendationsResponse {
  snapshotId: string;
  scoringVersion: string;
  status: SecurityScoreStatus;
  total: number;
  items: SecurityHealthRecommendation[];
}

export interface SecurityHealthHistoryPoint {
  snapshotId: string;
  calculatedAt: string;
  status: SecurityScoreStatus;
  score: number | null;
  posture: SecurityPosture | null;
  postureLabel: string | null;
  coveragePercent: number;
  scoringVersion: string;
  categories: Array<{
    key: SecurityScoreCategoryKey;
    label: string;
    connected: boolean;
    score: number | null;
    coveragePercent: number;
  }>;
}

export interface SecurityHealthHistoryResponse {
  range: { from: string; to: string };
  scoringVersion: string;
  total: number;
  points: SecurityHealthHistoryPoint[];
  changes: Array<{ from: string; to: string; delta: number | null; reason: string }>;
  generatedAt: string;
}

export interface SecurityHealthConfig {
  scoringVersion: string;
  weights: Record<SecurityScoreCategoryKey, number>;
  thresholds: Array<{ posture: SecurityPosture; minimumScore: number }>;
  minimumCoverage: number;
  freshnessDays: number;
  formula: string;
  missingCategoryPolicy: string;
  coverageDefinition: string;
  rules: Array<{
    id: string;
    kind: string;
    key: string;
    categoryKey: SecurityScoreCategoryKey | null;
    label: string;
    description: string;
    weight: number | null;
    threshold: number | null;
    enabled: boolean;
    version: number;
    updatedAt: string;
  }>;
}

function scopeParams(query: SecurityHealthQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.websiteId) params.set('websiteId', query.websiteId);
  if (query.environment) params.set('environment', query.environment);
  return params;
}

export function fetchSecurityHealthOverview(
  organizationId: string,
  query: SecurityHealthQuery,
  signal?: AbortSignal,
) {
  const params = scopeParams(query);
  const suffix = params.toString();
  return apiRequest<SecurityHealthOverview>(
    `/organizations/${organizationId}/security-health/overview${suffix ? `?${suffix}` : ''}`,
    { signal },
  );
}

export function fetchSecurityHealthCategories(
  organizationId: string,
  query: SecurityHealthQuery,
  signal?: AbortSignal,
) {
  const params = scopeParams(query);
  const suffix = params.toString();
  return apiRequest<SecurityHealthCategoriesResponse>(
    `/organizations/${organizationId}/security-health/categories${suffix ? `?${suffix}` : ''}`,
    { signal },
  );
}

export function fetchSecurityHealthFactors(
  organizationId: string,
  query: SecurityHealthQuery & { category?: SecurityScoreCategoryKey },
  signal?: AbortSignal,
) {
  const params = scopeParams(query);
  if (query.category) params.set('category', query.category);
  const suffix = params.toString();
  return apiRequest<SecurityHealthFactorsResponse>(
    `/organizations/${organizationId}/security-health/factors${suffix ? `?${suffix}` : ''}`,
    { signal },
  );
}

export function fetchSecurityHealthRecommendations(
  organizationId: string,
  query: SecurityHealthQuery & { limit?: number },
  signal?: AbortSignal,
) {
  const params = scopeParams(query);
  if (query.limit) params.set('limit', String(query.limit));
  const suffix = params.toString();
  return apiRequest<SecurityHealthRecommendationsResponse>(
    `/organizations/${organizationId}/security-health/recommendations${suffix ? `?${suffix}` : ''}`,
    { signal },
  );
}

export function fetchSecurityHealthHistory(
  organizationId: string,
  query: SecurityHealthQuery & { days?: number; from?: string; to?: string },
  signal?: AbortSignal,
) {
  const params = scopeParams(query);
  params.set('days', String(query.days ?? 30));
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  return apiRequest<SecurityHealthHistoryResponse>(
    `/organizations/${organizationId}/security-health/history?${params.toString()}`,
    { signal },
  );
}

export function fetchSecurityHealthConfig(
  organizationId: string,
  signal?: AbortSignal,
) {
  return apiRequest<SecurityHealthConfig>(
    `/organizations/${organizationId}/security-health/config`,
    { signal },
  );
}

export function recalculateSecurityHealth(
  organizationId: string,
  query: SecurityHealthQuery,
) {
  return apiRequest<SecurityHealthOverview>(
    `/organizations/${organizationId}/security-health/recalculate`,
    { method: 'POST', body: query },
  );
}
