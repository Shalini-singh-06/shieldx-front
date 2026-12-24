import type { ApiMembershipRole } from '@/services/api/members';

export const ONBOARDING_STEP_LABELS: Record<string, string> = {
  account: 'Account',
  organization: 'Organisation',
  profile: 'Profile',
  team: 'Team',
  preferences: 'Preferences',
  complete: 'Complete',
};

export const ORGANIZATION_TYPES = [
  { value: 'startup', label: 'Startup' },
  { value: 'small_business', label: 'Small business' },
  { value: 'enterprise', label: 'Enterprise' },
  { value: 'agency', label: 'Agency or consultancy' },
  { value: 'non_profit', label: 'Non-profit' },
  { value: 'education', label: 'Education' },
  { value: 'government', label: 'Government' },
  { value: 'other', label: 'Other' },
];

export const COMPANY_SIZES = ['1-10', '11-50', '51-200', '201-500', '501-1000', '1001-5000', '5000+'];

export const INDUSTRIES = [
  'Financial Services',
  'Technology',
  'Healthcare',
  'Retail and E-commerce',
  'Manufacturing',
  'Professional Services',
  'Media and Entertainment',
  'Education',
  'Government',
  'Telecommunications',
  'Energy and Utilities',
  'Logistics and Transport',
  'Other',
];

export const COUNTRIES = [
  'Australia',
  'Austria',
  'Belgium',
  'Brazil',
  'Canada',
  'China',
  'Denmark',
  'Finland',
  'France',
  'Germany',
  'India',
  'Indonesia',
  'Ireland',
  'Israel',
  'Italy',
  'Japan',
  'Kenya',
  'Malaysia',
  'Mexico',
  'Netherlands',
  'New Zealand',
  'Nigeria',
  'Norway',
  'Philippines',
  'Poland',
  'Portugal',
  'Singapore',
  'South Africa',
  'South Korea',
  'Spain',
  'Sweden',
  'Switzerland',
  'United Arab Emirates',
  'United Kingdom',
  'United States',
  'Other',
];

export const FALLBACK_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Dubai',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Amsterdam',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Australia/Sydney',
];

export function supportedTimezones(): string[] {
  try {
    const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
    const values = intl.supportedValuesOf?.('timeZone');
    if (values && values.length > 0) return values;
  } catch {
    // Older browsers do not expose supportedValuesOf; use the curated list.
  }
  return FALLBACK_TIMEZONES;
}

export const INVITABLE_ROLES: Array<{ value: ApiMembershipRole; label: string }> = [
  { value: 'ADMIN', label: 'Admin' },
  { value: 'SECURITY_MANAGER', label: 'Security manager' },
  { value: 'SECURITY_ANALYST', label: 'Security analyst' },
  { value: 'SECURITY_OPERATOR', label: 'Security operator' },
  { value: 'EXECUTIVE', label: 'Executive' },
  { value: 'READ_ONLY_VIEWER', label: 'Read-only viewer' },
  { value: 'BILLING_MANAGER', label: 'Billing manager' },
];

export function humanizeRole(role: string): string {
  return role
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
