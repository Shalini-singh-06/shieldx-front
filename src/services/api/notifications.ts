import { apiRequest } from './client';
import type { Page } from './websites';

export interface ApiNotification {
  id: string;
  organizationId: string;
  userId: string | null;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationQuery {
  limit?: number;
  offset?: number;
  search?: string;
  unread?: boolean;
  type?: string;
}

function queryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const rendered = search.toString();
  return rendered ? `?${rendered}` : '';
}

export function fetchNotifications(
  organizationId: string,
  params: NotificationQuery = {},
  signal?: AbortSignal,
): Promise<Page<ApiNotification>> {
  return apiRequest<Page<ApiNotification>>(
    `/organizations/${organizationId}/notifications${queryString({
      limit: params.limit,
      offset: params.offset,
      search: params.search,
      unread: params.unread,
      type: params.type,
    })}`,
    { signal },
  );
}

export function fetchUnreadNotificationCount(
  organizationId: string,
  signal?: AbortSignal,
): Promise<{ unread: number }> {
  return apiRequest<{ unread: number }>(
    `/organizations/${organizationId}/notifications/unread-count`,
    { signal },
  );
}

export function markNotificationRead(
  organizationId: string,
  notificationId: string,
): Promise<ApiNotification> {
  return apiRequest<ApiNotification>(
    `/organizations/${organizationId}/notifications/${notificationId}/read`,
    { method: 'PATCH' },
  );
}

export function markAllNotificationsRead(
  organizationId: string,
): Promise<{ updated: number }> {
  return apiRequest<{ updated: number }>(
    `/organizations/${organizationId}/notifications/read-all`,
    { method: 'POST' },
  );
}

export function deleteNotification(
  organizationId: string,
  notificationId: string,
): Promise<{ deleted: true }> {
  return apiRequest<{ deleted: true }>(
    `/organizations/${organizationId}/notifications/${notificationId}`,
    { method: 'DELETE' },
  );
}
