import { apiRequest } from './client';
import type { Page } from './websites';

export type ApiIntegrationStatus = 'NOT_CONNECTED' | 'HEALTHY' | 'ATTENTION';

export interface ApiIntegration {
  id: string;
  organizationId: string;
  provider: string;
  name: string;
  status: ApiIntegrationStatus;
  config: Record<string, unknown>;
  lastSyncAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIntegrationInput {
  provider: string;
  name: string;
  status?: ApiIntegrationStatus;
  config?: Record<string, unknown>;
}

export type UpdateIntegrationInput = Partial<Omit<CreateIntegrationInput, 'provider'>>;

export function fetchIntegrations(
  organizationId: string,
  params: { limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<Page<ApiIntegration>> {
  const search = new URLSearchParams();
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  if (params.offset !== undefined) search.set('offset', String(params.offset));
  const rendered = search.toString();
  return apiRequest<Page<ApiIntegration>>(
    `/organizations/${organizationId}/integrations${rendered ? `?${rendered}` : ''}`,
    { signal },
  );
}

export function createIntegration(
  organizationId: string,
  input: CreateIntegrationInput,
): Promise<ApiIntegration> {
  return apiRequest<ApiIntegration>(`/organizations/${organizationId}/integrations`, {
    method: 'POST',
    body: input,
  });
}

export function updateIntegration(
  organizationId: string,
  integrationId: string,
  input: UpdateIntegrationInput,
): Promise<ApiIntegration> {
  return apiRequest<ApiIntegration>(
    `/organizations/${organizationId}/integrations/${integrationId}`,
    { method: 'PATCH', body: input },
  );
}

export function deleteIntegration(
  organizationId: string,
  integrationId: string,
): Promise<{ deleted: true }> {
  return apiRequest<{ deleted: true }>(
    `/organizations/${organizationId}/integrations/${integrationId}`,
    { method: 'DELETE' },
  );
}

/** Providers the control plane can persist. Delivery for each is not implied. */
export const integrationCatalog: Array<{ provider: string; name: string; description: string }> = [
  { provider: 'slack', name: 'Slack', description: 'Send incident notifications to a channel' },
  { provider: 'pagerduty', name: 'PagerDuty', description: 'Page on-call responders for incidents' },
  { provider: 'webhook', name: 'Webhook', description: 'POST security events to an HTTPS endpoint' },
  { provider: 'splunk', name: 'Splunk HEC', description: 'Forward events to Splunk' },
  { provider: 'datadog', name: 'Datadog', description: 'Ship metrics and logs to Datadog' },
];
