import { apiRequest } from './client';
import type { Page } from './websites';

export type ApiSubscriptionStatus = 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED';
export type ApiInvoiceStatus = 'DUE' | 'PAID' | 'VOID' | 'OVERDUE';

export interface ApiSubscription {
  id: string;
  organizationId: string;
  plan: string;
  status: ApiSubscriptionStatus;
  seats: number;
  pricePerSeatCents: number;
  currency: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApiUsageRecord {
  id: string;
  organizationId: string;
  metric: string;
  quantity: number;
  periodStart: string;
  periodEnd: string;
  createdAt: string;
}

export interface ApiInvoice {
  id: string;
  organizationId: string;
  number: string;
  amountCents: number;
  currency: string;
  status: ApiInvoiceStatus;
  issuedAt: string;
  dueAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface BillingSummary {
  subscription: ApiSubscription | null;
  usage: { records: number; totalQuantity: number };
  invoices: ApiInvoice[];
  note: string;
}

export type SubscriptionInput = Partial<
  Pick<
    ApiSubscription,
    | 'plan'
    | 'status'
    | 'seats'
    | 'pricePerSeatCents'
    | 'currency'
    | 'cancelAtPeriodEnd'
  >
>;

export function fetchBillingSummary(
  organizationId: string,
  signal?: AbortSignal,
): Promise<BillingSummary> {
  return apiRequest<BillingSummary>(`/organizations/${organizationId}/billing/summary`, {
    signal,
  });
}

export function fetchSubscription(
  organizationId: string,
  signal?: AbortSignal,
): Promise<ApiSubscription> {
  return apiRequest<ApiSubscription>(
    `/organizations/${organizationId}/billing/subscription`,
    { signal },
  );
}

export function updateSubscription(
  organizationId: string,
  input: SubscriptionInput,
): Promise<ApiSubscription> {
  return apiRequest<ApiSubscription>(
    `/organizations/${organizationId}/billing/subscription`,
    { method: 'PATCH', body: input },
  );
}

export function fetchUsage(
  organizationId: string,
  params: { limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<Page<ApiUsageRecord>> {
  const search = new URLSearchParams();
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  if (params.offset !== undefined) search.set('offset', String(params.offset));
  const rendered = search.toString();
  return apiRequest<Page<ApiUsageRecord>>(
    `/organizations/${organizationId}/billing/usage${rendered ? `?${rendered}` : ''}`,
    { signal },
  );
}

export function fetchInvoices(
  organizationId: string,
  params: { limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<Page<ApiInvoice>> {
  const search = new URLSearchParams();
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  if (params.offset !== undefined) search.set('offset', String(params.offset));
  const rendered = search.toString();
  return apiRequest<Page<ApiInvoice>>(
    `/organizations/${organizationId}/billing/invoices${rendered ? `?${rendered}` : ''}`,
    { signal },
  );
}

export function formatCents(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
