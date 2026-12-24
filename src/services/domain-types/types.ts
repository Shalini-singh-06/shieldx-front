export type RangeKey = '24h' | '7d' | '30d' | '90d';

export const rangeOptions: Array<{ value: RangeKey; label: string; short: string }> = [
  { value: '24h', label: 'Last 24 hours', short: '24h' },
  { value: '7d', label: 'Last 7 days', short: '7d' },
  { value: '30d', label: 'Last 30 days', short: '30d' },
  { value: '90d', label: 'Last 90 days', short: '90d' },
];

export type WebsiteStatus = 'protected' | 'monitoring' | 'paused';
export type ProtectionMode = 'block' | 'monitor';

export interface Website {
  id: string;
  domain: string;
  origin: string;
  status: WebsiteStatus;
  mode: ProtectionMode;
  requests24h: number;
  blocked24h: number;
  challenged24h: number;
  threats24h: number;
  addedAt: string;
  ssl: 'active' | 'pending';
  region: string;
  uptime: number;
  avgLatency: number;
}

export type EventAction = 'allowed' | 'blocked' | 'challenged' | 'logged';
export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export interface SecurityEvent {
  id: string;
  eventId?: string;
  requestId?: string;
  gatewayId?: string;
  simulated?: boolean;
  timestamp: string;
  websiteId: string;
  website: string;
  sourceIp: string;
  country: string;
  method: string;
  path: string;
  statusCode: number;
  action: EventAction;
  severity: Severity;
  category: string;
  ruleId: string;
  userAgent: string;
}

export type IncidentStatus =
  | 'open'
  | 'acknowledged'
  | 'investigating'
  | 'contained'
  | 'resolved'
  | 'closed'
  | 'reopened'
  | 'false_positive';

export interface Incident {
  id: string;
  title: string;
  summary: string;
  severity: Severity;
  status: IncidentStatus;
  website: string;
  assignee: string;
  createdAt: string;
  updatedAt: string;
  eventCount: number;
  timeline: Array<{ at: string; text: string }>;
}

export interface WafRule {
  id: string;
  name: string;
  description: string;
  category: string;
  action: 'block' | 'challenge' | 'log';
  severity: Severity;
  enabled: boolean;
  managed: boolean;
  expression: string;
  updatedAt: string;
  hits24h: number;
}

export type IpAction = 'allow' | 'monitor' | 'block';

export interface IpRecord {
  id: string;
  ip: string;
  country: string;
  reputation: number;
  category: string;
  requests24h: number;
  blocked24h: number;
  lastSeen: string;
  action: IpAction;
  asn: string;
}

export interface BotPolicy {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  action: 'allow' | 'challenge' | 'block';
  category: string;
  matches24h: number;
}

export interface BotSource {
  id: string;
  name: string;
  category: string;
  verified: boolean;
  requests24h: number;
  action: string;
}

export interface ApiEndpoint {
  id: string;
  method: string;
  path: string;
  website: string;
  auth: boolean;
  schemaValidation: boolean;
  rateLimit: boolean;
  requests24h: number;
  errorRate: number;
  p95: number;
}

export interface Report {
  id: string;
  name: string;
  type: string;
  range: string;
  format: 'PDF' | 'CSV' | 'JSON';
  status: 'ready' | 'generating' | 'scheduled';
  createdAt: string;
  schedule: string | null;
}

export interface Integration {
  id: string;
  name: string;
  description: string;
  category: string;
  connected: boolean;
  status: 'healthy' | 'attention' | 'not-connected';
  lastSync: string | null;
  config: Record<string, string>;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  status: 'active' | 'invited' | 'suspended';
  lastActive: string;
  mfa: boolean;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  builtIn: boolean;
  members: number;
  permissions: string[];
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  ip: string;
  result: 'success' | 'failure';
}

export interface Invoice {
  id: string;
  number: string;
  date: string;
  amount: number;
  status: 'paid' | 'due' | 'void';
  plan: string;
}

export interface Session {
  id: string;
  device: string;
  browser: string;
  location: string;
  ip: string;
  lastActive: string;
  current: boolean;
}

export interface Organization {
  name: string;
  slug: string;
  industry: string;
  website: string;
  supportEmail: string;
  region: string;
  timezone: string;
  plan: string;
  seats: number;
  seatsUsed: number;
  mfaRequired: boolean;
  ssoEnabled: boolean;
  sessionTimeout: string;
  dataRetention: string;
  marketingOptIn: boolean;
  securityAlerts: boolean;
  productUpdates: boolean;
  weeklyDigest: boolean;
}

export interface Profile {
  name: string;
  email: string;
  title: string;
  phone: string;
  timezone: string;
  language: string;
}

export interface TrafficPoint {
  label: string;
  total: number;
  allowed: number;
  blocked: number;
  challenged: number;
}


