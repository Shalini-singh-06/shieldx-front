import { apiRequest } from './client';

export type BotAction = 'ALLOW' | 'MONITOR' | 'CHALLENGE' | 'RATE_LIMIT' | 'BLOCK';
export type ThreatSeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface LiveBotPolicy {
  id: string;
  organizationId: string;
  websiteId: string | null;
  name: string;
  description: string;
  category: string;
  action: BotAction;
  userAgentPattern: string;
  pathPattern: string;
  score: number;
  priority: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LiveBotSource {
  id: string;
  organizationId: string;
  websiteId: string | null;
  name: string;
  category: string;
  userAgentPattern: string;
  ipRanges: string[];
  verifyMode: 'published_ranges' | 'none';
  action: BotAction;
  reputation: number;
  verified: boolean;
  lastSeenAt: string | null;
  lastVerifiedAt: string | null;
}

export interface LiveBotException {
  id: string;
  name: string;
  matchType: 'IP' | 'CIDR' | 'ASN' | 'USER_AGENT' | 'PATH' | 'DOMAIN';
  value: string;
  reason: string;
  enabled: boolean;
  expiresAt: string | null;
}

export interface LiveThreatFeed {
  id: string;
  name: string;
  provider: string;
  kind: string;
  description: string;
  status: 'ACTIVE' | 'STALE' | 'DISABLED' | 'ERROR';
  enabled: boolean;
  freshnessSeconds: number;
  lastRefreshedAt: string | null;
  ageSeconds: number | null;
  stale: boolean;
  simulated: boolean;
}

export interface LiveThreatIndicator {
  id: string;
  feedId: string | null;
  type: 'IP' | 'CIDR' | 'ASN' | 'USER_AGENT' | 'DOMAIN';
  value: string;
  severity: ThreatSeverity;
  confidence: number;
  source: string;
  description: string;
  enabled: boolean;
  expiresAt: string | null;
  lastSeenAt: string | null;
  simulated: boolean;
  feed?: { id: string; name: string; simulated: boolean } | null;
}

export interface FeedFreshness {
  generatedAt: string;
  staleCount: number;
  total: number;
  simulated: boolean;
  notice: string;
  items: Array<{
    id: string;
    name: string;
    provider: string;
    status: string;
    enabled: boolean;
    freshnessSeconds: number;
    lastRefreshedAt: string | null;
    ageSeconds: number | null;
    stale: boolean;
    simulated: boolean;
  }>;
}

export interface ReputationResult {
  ip: string;
  reputation: number;
  confidence: number;
  metadata: Array<{
    cidr: string;
    asn: string;
    asnOrganization: string;
    country: string;
    countryCode: string;
    region: string;
    city: string;
    reputation: number;
    confidence: number;
    tags: string[];
    simulated: boolean;
  }>;
  indicators: Array<{
    id: string;
    type: string;
    value: string;
    severity: string;
    confidence: number;
    source: string;
    simulated: boolean;
    feed: { id: string; name: string } | null;
  }>;
  verifiedSources: Array<{ id: string; name: string; category: string }>;
  simulated: boolean;
  notice: string;
}

export interface InvestigationResult {
  event: {
    id: string;
    eventId: string;
    occurredAt: string;
    receivedAt: string;
    requestId: string;
    gatewayId: string;
    sourceIp: string;
    country: string;
    method: string;
    path: string;
    statusCode: number;
    severity: string;
    action: string;
    category: string;
    ruleId: string;
    simulated: boolean;
    website: { id: string; name: string; domain: string } | null;
  };
  classification: {
    verdict: string;
    action: string;
    intelAction: string | null;
    score: number;
    rule: string | null;
    exempt: boolean;
    primarySignalCount: number;
    reasons: string[];
    recommendations: string[];
  };
  evidence: Array<{
    id: string;
    type: string;
    summary: string;
    detail: string;
    simulated: boolean;
  }>;
  relatedEvents: Array<{
    id: string;
    occurredAt: string;
    sourceIp: string;
    path: string;
    action: string;
    severity: string;
    ruleId: string;
  }>;
  context: {
    ipMetadata: ReputationResult['metadata'];
    matchedBotPolicies: Array<{ id: string; name: string; action: string; score: number }>;
    matchedBotSources: Array<{ id: string; name: string; verified: boolean }>;
    matchingExceptions: Array<{ id: string; name: string; matchType: string; value: string }>;
    matchedIndicators: Array<{
      id: string;
      type: string;
      value: string;
      severity: string;
      confidence: number;
      simulated: boolean;
    }>;
  };
  simulated: boolean;
  notice: string;
}

interface Page<T> {
  total: number;
  limit: number;
  offset: number;
  items: T[];
}

function base(organizationId: string): string {
  return `/organizations/${organizationId}/intelligence`;
}

export function fetchBotPolicies(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<LiveBotPolicy>>(`${base(organizationId)}/bot-policies?limit=200`, {
    signal,
  });
}

export function fetchBotSources(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<LiveBotSource>>(`${base(organizationId)}/bot-sources?limit=200`, {
    signal,
  });
}

export function fetchBotExceptions(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<LiveBotException>>(`${base(organizationId)}/bot-exceptions?limit=200`, {
    signal,
  });
}

export function setBotPolicyEnabled(
  organizationId: string,
  id: string,
  enabled: boolean,
): Promise<LiveBotPolicy> {
  return apiRequest<LiveBotPolicy>(`${base(organizationId)}/bot-policies/${id}`, {
    method: 'PATCH',
    body: { enabled },
  });
}

export function createBotException(
  organizationId: string,
  input: {
    name: string;
    matchType: 'IP' | 'CIDR' | 'ASN' | 'USER_AGENT' | 'PATH' | 'DOMAIN';
    value: string;
    reason: string;
  },
): Promise<LiveBotException> {
  return apiRequest<LiveBotException>(`${base(organizationId)}/bot-exceptions`, {
    method: 'POST',
    body: input,
  });
}

export function setBotExceptionEnabled(
  organizationId: string,
  id: string,
  enabled: boolean,
): Promise<LiveBotException> {
  return apiRequest<LiveBotException>(`${base(organizationId)}/bot-exceptions/${id}`, {
    method: 'PATCH',
    body: { enabled },
  });
}

export function fetchThreatFeeds(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<LiveThreatFeed>>(`${base(organizationId)}/threat-feeds?limit=200`, {
    signal,
  });
}

export function fetchThreatIndicators(organizationId: string, signal?: AbortSignal) {
  return apiRequest<Page<LiveThreatIndicator>>(
    `${base(organizationId)}/threat-indicators?limit=200`,
    { signal },
  );
}

export function fetchFeedFreshness(organizationId: string, signal?: AbortSignal) {
  return apiRequest<FeedFreshness>(`${base(organizationId)}/feed-freshness`, { signal });
}

export function refreshThreatFeed(
  organizationId: string,
  id: string,
): Promise<LiveThreatFeed> {
  return apiRequest<LiveThreatFeed>(`${base(organizationId)}/threat-feeds/${id}/refresh`, {
    method: 'POST',
  });
}

export function lookupReputation(
  organizationId: string,
  ip: string,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ ip });
  return apiRequest<ReputationResult>(
    `${base(organizationId)}/reputation?${params.toString()}`,
    { signal },
  );
}

export function investigateEvent(
  organizationId: string,
  eventId: string,
  signal?: AbortSignal,
) {
  return apiRequest<InvestigationResult>(
    `${base(organizationId)}/investigations/${eventId}`,
    { signal },
  );
}

export function investigateIndicator(
  organizationId: string,
  filters: { ip?: string; requestId?: string },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  if (filters.ip) params.set('ip', filters.ip);
  if (filters.requestId) params.set('requestId', filters.requestId);
  return apiRequest<InvestigationResult>(
    `${base(organizationId)}/investigations?${params.toString()}`,
    { signal },
  );
}
