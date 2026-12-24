import { apiRequest } from './client';

export interface AnalyticsEvents {
  total: number;
  simulated: number;
  observed: number;
  byAction: Record<string, number>;
  bySeverity: Record<string, number>;
  topCategories: Array<{ category: string; count: number }>;
  topRules: Array<{ ruleId: string; count: number }>;
  topCountries?: Array<{ country: string; count: number }>;
}

export interface AnalyticsRange {
  from: string;
  to: string;
}

export interface AnalyticsOverview {
  range: AnalyticsRange;
  source: string;
  note: string;
  events: AnalyticsEvents;
  incidents: Record<string, number>;
  websites: Record<string, number>;
}

export interface AnalyticsLive {
  window: AnalyticsRange & { minutes: number };
  generatedAt: string;
  source: string;
  latestEventAt: string | null;
  note: string;
  events: AnalyticsEvents;
  buckets: Array<{ minute: string; total: number; blocked: number; challenged: number }>;
}

export interface AnalyticsTimeseries {
  range: AnalyticsRange;
  buckets: Array<{ day: string; total: number; blocked: number; challenged: number }>;
}

export interface WebsiteAnalyticsItem {
  websiteId: string | null;
  website: { id: string; name: string; domain: string; status: string } | null;
  eventCount: number;
}

export interface WebsiteAnalytics {
  range: AnalyticsRange;
  items: WebsiteAnalyticsItem[];
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const rendered = search.toString();
  return rendered ? `?${rendered}` : '';
}

export function fetchAnalyticsOverview(
  organizationId: string,
  params: { days?: number; websiteId?: string } = {},
  signal?: AbortSignal,
): Promise<AnalyticsOverview> {
  return apiRequest<AnalyticsOverview>(
    `/organizations/${organizationId}/analytics/overview${queryString(params)}`,
    { signal },
  );
}

export function fetchAnalyticsLive(
  organizationId: string,
  params: { windowMinutes?: number; websiteId?: string } = {},
  signal?: AbortSignal,
): Promise<AnalyticsLive> {
  return apiRequest<AnalyticsLive>(
    `/organizations/${organizationId}/analytics/live${queryString(params)}`,
    { signal },
  );
}

export function fetchAnalyticsTimeseries(
  organizationId: string,
  params: { days?: number; websiteId?: string } = {},
  signal?: AbortSignal,
): Promise<AnalyticsTimeseries> {
  return apiRequest<AnalyticsTimeseries>(
    `/organizations/${organizationId}/analytics/timeseries${queryString(params)}`,
    { signal },
  );
}

export function fetchWebsiteAnalytics(
  organizationId: string,
  params: { days?: number } = {},
  signal?: AbortSignal,
): Promise<WebsiteAnalytics> {
  return apiRequest<WebsiteAnalytics>(
    `/organizations/${organizationId}/analytics/websites${queryString(params)}`,
    { signal },
  );
}

export const analyticsRangeDays: Record<string, number> = {
  '24h': 1,
  '7d': 7,
  '30d': 30,
  '90d': 90,
};
