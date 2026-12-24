import { apiRequest } from './client';

export interface PlatformPlanCount {
  plan: string;
  count: number;
}

export interface PlatformStatusCount {
  status: string;
  count: number;
}

export interface PlatformSignupDay {
  date: string;
  organizations: number;
  users: number;
}

export interface PlatformAnalytics {
  generatedAt: string;
  organizations: { total: number; newLast30Days: number };
  users: {
    total: number;
    verified: number;
    mfaEnabled: number;
    disabled: number;
    superAdmins: number;
    newLast30Days: number;
  };
  memberships: { total: number; active: number; suspended: number };
  sessions: { total: number; active: number };
  websites: { total: number };
  incidents: { total: number; open: number };
  securityEvents: { total: number; last30Days: number };
  subscriptions: {
    total: number;
    byPlan: PlatformPlanCount[];
    byStatus: PlatformStatusCount[];
  };
  signupTrend: PlatformSignupDay[];
}

export function fetchPlatformAnalytics(signal?: AbortSignal): Promise<PlatformAnalytics> {
  return apiRequest<PlatformAnalytics>('/platform/analytics', { signal });
}
