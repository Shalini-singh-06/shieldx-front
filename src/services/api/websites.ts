import { apiRequest } from './client';

export type ApiWebsiteStatus = 'PROTECTED' | 'MONITORING' | 'PAUSED';
export type ApiProtectionMode = 'BLOCK' | 'MONITOR';
export type ApiEnvironment = 'DEVELOPMENT' | 'STAGING' | 'PRODUCTION';

export const ENVIRONMENT_OPTIONS: Array<{ value: ApiEnvironment; label: string }> = [
  { value: 'DEVELOPMENT', label: 'Development' },
  { value: 'STAGING', label: 'Staging' },
  { value: 'PRODUCTION', label: 'Production' },
];

export function environmentLabel(environment: ApiEnvironment | string | null | undefined): string {
  return (
    ENVIRONMENT_OPTIONS.find((option) => option.value === environment)?.label ??
    (environment ? String(environment) : '—')
  );
}

export type ApiOnboardingState =
  | 'pending_verification'
  | 'verified'
  | 'origin_pending'
  | 'ssl_pending'
  | 'ready_for_dns'
  | 'proxy_verification'
  | 'protected'
  | 'failed'
  | 'suspended';

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface ApiWebsite {
  id: string;
  organizationId: string;
  name: string;
  domain: string;
  status: ApiWebsiteStatus;
  protectionMode: ApiProtectionMode;
  environment: ApiEnvironment;
  region: string;
  onboardingState: ApiOnboardingState;
  createdAt: string;
  updatedAt: string;
}

export interface ApiOrigin {
  id: string;
  organizationId: string;
  websiteId: string;
  hostname: string;
  port: number;
  protocol: 'http' | 'https';
  health: 'unknown' | 'healthy' | 'degraded' | 'down';
  latencyMs: number | null;
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWebsiteInput {
  name: string;
  domain: string;
  protectionMode?: ApiProtectionMode;
  environment?: ApiEnvironment;
  region?: string;
}

export interface UpdateWebsiteInput {
  name?: string;
  domain?: string;
  status?: ApiWebsiteStatus;
  protectionMode?: ApiProtectionMode;
  environment?: ApiEnvironment;
  region?: string;
}

export interface CreateOriginInput {
  websiteId: string;
  hostname: string;
  port?: number;
  protocol?: 'http' | 'https';
}

function base(organizationId: string): string {
  return `/organizations/${organizationId}/websites`;
}

export function fetchWebsites(
  organizationId: string,
  options: { limit?: number; search?: string; environment?: ApiEnvironment } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ limit: String(options.limit ?? 200) });
  if (options.search) params.set('search', options.search);
  if (options.environment) params.set('environment', options.environment);
  return apiRequest<Page<ApiWebsite>>(`${base(organizationId)}?${params.toString()}`, { signal });
}

export function fetchWebsite(organizationId: string, websiteId: string, signal?: AbortSignal) {
  return apiRequest<ApiWebsite>(`${base(organizationId)}/${websiteId}`, { signal });
}

export function createWebsite(
  organizationId: string,
  input: CreateWebsiteInput,
): Promise<ApiWebsite> {
  return apiRequest<ApiWebsite>(base(organizationId), { method: 'POST', body: input });
}

export function updateWebsite(
  organizationId: string,
  websiteId: string,
  input: UpdateWebsiteInput,
): Promise<ApiWebsite> {
  return apiRequest<ApiWebsite>(`${base(organizationId)}/${websiteId}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteWebsite(organizationId: string, websiteId: string) {
  return apiRequest<{ deleted: boolean }>(`${base(organizationId)}/${websiteId}`, {
    method: 'DELETE',
  });
}

export function fetchOrigins(
  organizationId: string,
  options: { limit?: number; websiteId?: string } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ limit: String(options.limit ?? 200) });
  if (options.websiteId) params.set('websiteId', options.websiteId);
  return apiRequest<Page<ApiOrigin>>(
    `/organizations/${organizationId}/origins?${params.toString()}`,
    { signal },
  );
}

export function createOrigin(
  organizationId: string,
  input: CreateOriginInput,
): Promise<ApiOrigin> {
  return apiRequest<ApiOrigin>(`/organizations/${organizationId}/origins`, {
    method: 'POST',
    body: input,
  });
}
