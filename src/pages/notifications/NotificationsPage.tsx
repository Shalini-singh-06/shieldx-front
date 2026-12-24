import { useMemo, useState } from 'react';
import { Bell, BellRing, CheckCheck, Trash2, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type ApiNotification,
} from '@/services/api/notifications';
import { formatDateTime } from '@/lib/utils';

type ViewFilter = 'all' | 'unread';

export function NotificationsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading } = usePermissions();
  const canRead = can('notification:read');
  const canDelete = can('notification:write');

  const [view, setView] = useState<ViewFilter>('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ApiNotification | null>(null);

  const resource = useApiResource(
    organizationId && canRead ? `${organizationId}:notifications` : null,
    (signal) => fetchNotifications(organizationId as string, { limit: 200 }, signal),
  );

  const items = useMemo(() => resource.data?.items ?? [], [resource.data]);
  const unread = items.filter((item) => item.readAt === null).length;

  const types = useMemo(
    () => [...new Set(items.map((item) => item.type))].sort(),
    [items],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesView = view === 'all' || item.readAt === null;
      const matchesSearch =
        !term ||
        item.title.toLowerCase().includes(term) ||
        item.body.toLowerCase().includes(term) ||
        item.type.toLowerCase().includes(term);
      return matchesView && matchesSearch;
    });
  }, [items, view, search]);

  const markRead = async (notification: ApiNotification) => {
    if (!organizationId || notification.readAt) return;
    setBusy(`read:${notification.id}`);
    try {
      await markNotificationRead(organizationId, notification.id);
      resource.refresh();
    } catch (failure) {
      toast.error('Notification could not be marked read', {
        description: messageFromError(failure),
      });
    } finally {
      setBusy(null);
    }
  };

  const markAll = async () => {
    if (!organizationId) return;
    setBusy('read-all');
    try {
      const result = await markAllNotificationsRead(organizationId);
      toast.success(
        result.updated > 0 ? 'All notifications marked read' : 'No unread notifications',
        { description: result.updated > 0 ? `${result.updated} updated.` : undefined },
      );
      resource.refresh();
    } catch (failure) {
      toast.error('Notifications could not be updated', {
        description: messageFromError(failure),
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Messages stored by the control API for your organization and account. Read state is persisted; deleting a notification is audited."
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => void markAll()}
            disabled={!canRead || unread === 0 || busy === 'read-all'}
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </Button>
        }
      />

      {permissionsLoading ? (
        <DataState loading>{null}</DataState>
      ) : !canRead ? (
        <Card>
          <EmptyState
            icon={Bell}
            title="Notification access required"
            description="Your role needs the notification:read permission to view this notification centre."
          />
        </Card>
      ) : (
        <DataState
          loading={resource.loading && !resource.data}
          error={resource.error}
          onRetry={resource.refresh}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard
              label="Notifications"
              value={String(items.length)}
              icon={Bell}
              tone="slate"
              hint="Most recent 200 records"
            />
            <StatCard
              label="Unread"
              value={String(unread)}
              icon={BellRing}
              tone={unread > 0 ? 'amber' : 'emerald'}
              hint={unread > 0 ? 'Awaiting review' : 'All caught up'}
            />
            <StatCard
              label="Types"
              value={String(types.length)}
              icon={UserRound}
              tone="sky"
              hint="Distinct notification types"
            />
          </div>

          <Card>
            <div className="flex flex-col gap-3 border-b border-border/60 p-4 xl:flex-row xl:items-center xl:justify-between">
              <Tabs value={view} onValueChange={(value) => setView(value as ViewFilter)}>
                <TabsList>
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="unread">Unread</TabsTrigger>
                </TabsList>
              </Tabs>
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search notifications…"
                className="w-full sm:w-64"
              />
            </div>

            {filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={Bell}
                  title={items.length === 0 ? 'No notifications' : 'Nothing matches these filters'}
                  description={
                    items.length === 0
                      ? 'The control API has no notifications stored for your account yet.'
                      : 'Try clearing the search or switching back to all notifications.'
                  }
                  action={
                    items.length === 0 ? undefined : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSearch('');
                          setView('all');
                        }}
                      >
                        Clear filters
                      </Button>
                    )
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-border/60">
                {filtered.map((notification) => {
                  const isUnread = notification.readAt === null;
                  return (
                    <li
                      key={notification.id}
                      className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                            isUnread
                              ? 'border-amber-400/30 bg-amber-400/10 text-amber-300'
                              : 'border-border bg-muted/30 text-muted-foreground'
                          }`}
                        >
                          {isUnread ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-xs font-medium text-slate-200">
                              {notification.title}
                            </p>
                            <Badge variant="muted">{notification.type}</Badge>
                            {isUnread ? <Badge variant="warning">Unread</Badge> : null}
                          </div>
                          {notification.body ? (
                            <p className="mt-1 whitespace-pre-line text-[11px] leading-5 text-muted-foreground">
                              {notification.body}
                            </p>
                          ) : null}
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {formatDateTime(notification.createdAt)}
                            {notification.readAt
                              ? ` · read ${formatDateTime(notification.readAt)}`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 sm:pl-3">
                        {isUnread ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy === `read:${notification.id}`}
                            onClick={() => void markRead(notification)}
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            Mark read
                          </Button>
                        ) : null}
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Delete notification ${notification.title}`}
                          disabled={!canDelete}
                          title={
                            canDelete
                              ? 'Delete notification'
                              : 'Deleting requires the notification:write permission'
                          }
                          onClick={() => setPendingDelete(notification)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <p className="text-center text-[10px] text-muted-foreground">
            {canDelete
              ? 'Notifications are stored in the control API. Deletions are recorded in the audit log.'
              : 'You can read and mark notifications as read. Deleting requires notification:write.'}
          </p>
        </DataState>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete notification?"
        description={
          pendingDelete ? `"${pendingDelete.title}" will be permanently removed.` : ''
        }
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!pendingDelete || !organizationId) return;
          try {
            await deleteNotification(organizationId, pendingDelete.id);
            toast.success('Notification deleted');
            resource.refresh();
          } catch (failure) {
            toast.error('Notification could not be deleted', {
              description: messageFromError(failure),
            });
          } finally {
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
