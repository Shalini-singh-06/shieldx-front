import { apiRequest } from './client';
import type { Page } from './websites';

export type SslMonitorStatus =
  | 'VALID'
  | 'EXPIRING_SOON'
  | 'EXPIRED'
  | 'INVALID'
  | 'CHAIN_INVALID'
  | 'MONITORING_ERROR'
  | 'UNKNOWN';

export type SslCheckTrigger = 'SCHEDULED' | 'MANUAL';
export type SslCertificateChange = 'NONE' | 'FIRST_SEEN' | 'RENEWAL' | 'REPLACEMENT';
export type SslTargetSource = 'WEBSITE' | 'DOMAIN_VERIFICATION';
export type SslExpiryFilter = 'ALL' | 'EXPIRED' | 'WITHIN_7' | 'WITHIN_14' | 'WITHIN_30';

export interface SslChainEntry {
  subject: string | null;
  issuer: string | null;
  commonName: string | null;
  validFrom: string | null;
  validTo: string | null;
  isCA: boolean;
  selfSigned: boolean;
  trustedRoot: boolean;
  fingerprintSha256: string | null;
}

export interface SslCheckResult {
  id: string;
  trigger: SslCheckTrigger;
  status: SslMonitorStatus;
  errorCode: string | null;
  errorMessage: string | null;
  checkedAt: string;
  durationMs: number | null;
  resolvedAddresses: string[];
  hostname: string;
  port: number;
  subject: string | null;
  issuer: string | null;
  commonName: string | null;
  sans: string[];
  serialNumber: string | null;
  fingerprintSha256: string | null;
  signatureAlgorithm: string | null;
  publicKeyAlgorithm: string | null;
  publicKeyBits: number | null;
  validFrom: string | null;
  validTo: string | null;
  remainingDays: number | null;
  tlsVersion: string | null;
  cipherName: string | null;
  hostnameVerified: boolean;
  chainValid: boolean;
  trustError: string | null;
  chain: SslChainEntry[];
  changeType: SslCertificateChange;
  previousFingerprint: string | null;
}

export interface SslWebsiteSummary {
  id: string;
  name: string;
  domain: string;
  environment: string;
}

export interface SslTarget {
  id: string;
  hostname: string;
  port: number;
  enabled: boolean;
  source: SslTargetSource;
  status: SslMonitorStatus;
  website: SslWebsiteSummary;
  lastCheckedAt: string | null;
  lastSuccessfulCheckAt: string | null;
  lastIssuer: string | null;
  lastValidTo: string | null;
  lastRemainingDays: number | null;
  lastChangeType: SslCertificateChange;
  consecutiveFailures: number;
  monitoringActive: boolean;
  latest: SslCheckResult | null;
}

export interface SslSettings {
  warningThresholdDays: number[];
  checkIntervalSeconds: number;
  notificationsEnabled: boolean;
}

export interface SslOverview {
  summary: {
    totalDomains: number;
    valid: number;
    expiringSoon: number;
    expiringWithin30Days: number;
    expiringWithin7Days: number;
    expired: number;
    invalid: number;
    chainInvalid: number;
    monitoringErrors: number;
    unknown: number;
    monitoringActive: number;
  };
  thresholds: number[];
  lastCheckAt: string | null;
  settings: SslSettings;
  upcomingExpirations: SslTarget[];
}

export interface SslTargetDetail {
  target: SslTarget;
  history: SslCheckResult[];
  historyTotal: number;
  previousCertificate: {
    issuer: string | null;
    subject: string | null;
    commonName: string | null;
    validFrom: string | null;
    validTo: string | null;
    fingerprintSha256: string | null;
    checkedAt: string;
  } | null;
  thresholds: number[];
  settings: SslSettings;
}

export interface SslTargetQuery {
  websiteId?: string;
  status?: SslMonitorStatus;
  expiry?: SslExpiryFilter;
  issuer?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface SslRecheckBatchResult {
  requested: number;
  completed: number;
  results: Array<{
    id: string;
    hostname: string;
    ok: boolean;
    status?: SslMonitorStatus;
    error?: string;
  }>;
}

function base(organizationId: string): string {
  return `/organizations/${organizationId}/ssl-intelligence`;
}

export function fetchSslOverview(organizationId: string, signal?: AbortSignal) {
  return apiRequest<SslOverview>(`${base(organizationId)}/overview`, { signal });
}

export function fetchSslTargets(
  organizationId: string,
  query: SslTargetQuery = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  if (query.websiteId) params.set('websiteId', query.websiteId);
  if (query.status) params.set('status', query.status);
  if (query.expiry && query.expiry !== 'ALL') params.set('expiry', query.expiry);
  if (query.issuer) params.set('issuer', query.issuer);
  if (query.search) params.set('search', query.search);
  params.set('limit', String(query.limit ?? 100));
  params.set('offset', String(query.offset ?? 0));
  return apiRequest<Page<SslTarget>>(`${base(organizationId)}/targets?${params.toString()}`, {
    signal,
  });
}

export function fetchSslTarget(
  organizationId: string,
  targetId: string,
  signal?: AbortSignal,
) {
  return apiRequest<SslTargetDetail>(`${base(organizationId)}/targets/${targetId}`, { signal });
}

export function recheckSslTarget(organizationId: string, targetId: string) {
  return apiRequest<SslTargetDetail>(
    `${base(organizationId)}/targets/${targetId}/recheck`,
    { method: 'POST', body: {} },
  );
}

export function recheckSslTargets(
  organizationId: string,
  input: { websiteId?: string; targetIds?: string[] } = {},
) {
  return apiRequest<SslRecheckBatchResult>(`${base(organizationId)}/recheck`, {
    method: 'POST',
    body: input,
  });
}

export function fetchSslSettings(organizationId: string, signal?: AbortSignal) {
  return apiRequest<SslSettings>(`${base(organizationId)}/settings`, { signal });
}

export function updateSslSettings(
  organizationId: string,
  input: Partial<SslSettings>,
) {
  return apiRequest<SslSettings>(`${base(organizationId)}/settings`, {
    method: 'PATCH',
    body: input,
  });
}
