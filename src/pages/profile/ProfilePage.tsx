import { useState } from 'react';
import {
  Building2,
  KeyRound,
  Laptop,
  LogOut,
  ShieldCheck,
  Smartphone,
  UserCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import { me } from '@/services/api/auth';
import {
  fetchOrganizationSessions,
  revokeOrganizationSession,
  type ApiSession,
} from '@/services/api/organizations';
import { formatDateTime, initials } from '@/lib/utils';

function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return 'Unknown device';
  if (/iphone|ipad|android/i.test(userAgent)) return 'Mobile device';
  if (/firefox/i.test(userAgent)) return 'Firefox';
  if (/edg\//i.test(userAgent)) return 'Microsoft Edge';
  if (/chrome/i.test(userAgent)) return 'Chrome';
  if (/safari/i.test(userAgent)) return 'Safari';
  return 'Browser session';
}

export function ProfilePage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading, error: permissionsError, refresh: refreshPermissions } =
    usePermissions();
  const canReadSessions = can('session:revoke');

  const account = useApiResource('auth:me', () => me());
  const sessions = useApiResource(
    organizationId && canReadSessions ? `${organizationId}:sessions` : null,
    (signal) => fetchOrganizationSessions(organizationId as string, signal),
  );

  const [pendingRevoke, setPendingRevoke] = useState<ApiSession | null>(null);

  const user = account.data?.user;
  const activeOrganization = account.data?.activeOrganization ?? null;
  const organizations = account.data?.organizations ?? [];
  const currentSession = account.data?.session;
  const sessionRows = sessions.data?.sessions ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="User Profile"
        description="Account and session data stored by the control API for the signed-in user."
        actions={
          <Badge variant={user?.emailVerified ? 'default' : 'warning'}>
            {user?.emailVerified ? 'Email verified' : 'Email unverified'}
          </Badge>
        }
      />

      <DataState
        loading={account.loading && !account.data}
        error={account.error}
        onRetry={account.refresh}
        className="space-y-4"
      >
        {user ? (
          <>
            <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserCircle className="h-4 w-4 text-sky-300" />
                    Account details
                  </CardTitle>
                  <CardDescription>
                    Read-only. This build exposes no profile-update endpoint, so name and email
                    cannot be edited here.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <dl className="grid gap-2 sm:grid-cols-2">
                    {[
                      ['Display name', user.displayName || '—'],
                      ['Email', user.email],
                      ['User ID', user.id],
                      ['Email verified', user.emailVerified ? 'Yes' : 'No'],
                      ['MFA', user.mfaEnabled ? 'Enabled' : 'Not enabled'],
                      ['Platform role', user.platformRole ?? 'None'],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
                      >
                        <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          {label}
                        </dt>
                        <dd className="mt-0.5 break-words text-xs text-slate-200">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </CardContent>
              </Card>

              <div className="space-y-4">
                <Card>
                  <CardContent className="flex flex-col items-center gap-3 p-5 text-center">
                    <Avatar className="h-16 w-16 text-lg">
                      <AvatarFallback>
                        {initials(user.displayName || user.email || 'ShieldX User')}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {user.displayName || 'Unnamed user'}
                      </p>
                      <p className="mt-1 font-mono text-[10px] text-muted-foreground">{user.email}</p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-1.5">
                      <Badge variant={user.mfaEnabled ? 'default' : 'muted'}>
                        {user.mfaEnabled ? 'MFA enabled' : 'MFA off'}
                      </Badge>
                      {activeOrganization ? (
                        <Badge variant="info">{activeOrganization.role.replace(/_/g, ' ')}</Badge>
                      ) : null}
                    </div>
                    <Button size="sm" variant="outline" className="w-full" disabled>
                      <KeyRound className="h-3.5 w-3.5" />
                      Change password unavailable
                    </Button>
                  </CardContent>
                </Card>

                <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-[11px] leading-5 text-amber-200/90">
                  <p className="flex items-center gap-2 font-medium text-amber-200">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Credentials stay in the control API
                  </p>
                  <p className="mt-1">
                    Password changes are not implemented by the control API, so this page does not
                    pretend to update them. Manage credentials directly against the identity backend.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Building2 className="h-4 w-4 text-violet-300" />
                    Organizations
                  </CardTitle>
                  <CardDescription>Memberships returned for this user.</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {organizations.length === 0 ? (
                    <div className="p-4">
                      <EmptyState
                        compact
                        icon={Building2}
                        title="No organizations"
                        description="This account has no organization memberships."
                      />
                    </div>
                  ) : (
                    <ul className="divide-y divide-border/60">
                      {organizations.map((organization) => (
                        <li
                          key={organization.id}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 truncate text-xs font-medium text-slate-200">
                              {organization.name}
                              {activeOrganization?.id === organization.id ? (
                                <Badge variant="default">Active</Badge>
                              ) : null}
                            </p>
                            <p className="truncate font-mono text-[10px] text-muted-foreground">
                              {organization.slug} · {organization.role.replace(/_/g, ' ')}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Laptop className="h-4 w-4 text-sky-300" />
                    Current session
                  </CardTitle>
                  <CardDescription>
                    Details of the session issuing this request.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {currentSession ? (
                    <dl className="grid gap-2 sm:grid-cols-2">
                      {[
                        ['Session ID', currentSession.id],
                        ['Expires', formatDateTime(currentSession.expiresAt)],
                        ['MFA verified', currentSession.mfaVerified ? 'Yes' : 'No'],
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
                        >
                          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            {label}
                          </dt>
                          <dd className="mt-0.5 break-words font-mono text-[11px] text-slate-200">
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <EmptyState
                      compact
                      icon={Laptop}
                      title="Session details unavailable"
                      description="The control API did not return session details."
                    />
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Active sessions</CardTitle>
                <CardDescription>
                  {permissionsLoading
                    ? 'Checking your session access…'
                    : canReadSessions
                      ? 'Sessions currently valid for this organization.'
                      : permissionsError
                        ? 'Session access could not be verified.'
                        : 'Listing sessions requires the session:revoke permission.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {permissionsLoading ? (
                  <p className="p-4 text-xs text-muted-foreground">Checking access…</p>
                ) : !canReadSessions && permissionsError ? (
                  <div className="p-4">
                    <ErrorState
                      compact
                      title="Access could not be verified"
                      description={permissionsError}
                      onRetry={refreshPermissions}
                    />
                  </div>
                ) : !canReadSessions ? (
                  <div className="p-4">
                    <EmptyState
                      compact
                      icon={LogOut}
                      title="Session list hidden for your role"
                      description="Your role cannot read the session list. Ask an administrator for session:revoke to review and revoke other sessions."
                    />
                  </div>
                ) : sessions.loading && !sessions.data ? (
                  <p className="p-4 text-xs text-muted-foreground">Loading sessions…</p>
                ) : sessions.error ? (
                  <p className="p-4 text-xs text-rose-300">{sessions.error}</p>
                ) : sessionRows.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      compact
                      icon={Laptop}
                      title="No active sessions"
                      description="No valid sessions are stored for this organization."
                    />
                  </div>
                ) : (
                  <ul className="divide-y divide-border/60">
                    {sessionRows.map((row) => {
                      const Icon = /iphone|ipad|android/i.test(row.userAgent ?? '')
                        ? Smartphone
                        : Laptop;
                      return (
                        <li
                          key={row.id}
                          className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-muted/30 text-muted-foreground">
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-200">
                                {deviceLabel(row.userAgent)}
                                {row.current ? <Badge variant="default">This device</Badge> : null}
                              </p>
                              <p className="truncate text-[10px] text-muted-foreground">
                                {row.user.email} · {row.ipAddress ?? 'no IP recorded'}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                Last used{' '}
                                {row.lastUsedAt ? formatDateTime(row.lastUsedAt) : 'never'} ·
                                expires {formatDateTime(row.expiresAt)}
                              </p>
                            </div>
                          </div>
                          {row.current ? (
                            <span className="text-[10px] text-muted-foreground">Current session</span>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-rose-300 hover:text-rose-200"
                              onClick={() => setPendingRevoke(row)}
                            >
                              Revoke
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </>
        ) : null}
      </DataState>

      <ConfirmDialog
        open={Boolean(pendingRevoke)}
        onOpenChange={(open) => !open && setPendingRevoke(null)}
        title="Revoke session?"
        description={
          pendingRevoke
            ? `The session for ${pendingRevoke.user.email} will be revoked in the control API.`
            : ''
        }
        confirmLabel="Revoke session"
        destructive
        onConfirm={async () => {
          if (!pendingRevoke || !organizationId) return;
          try {
            await revokeOrganizationSession(organizationId, pendingRevoke.id);
            toast.success('Session revoked', {
              description: pendingRevoke.user.email,
            });
            sessions.refresh();
          } catch (failure) {
            toast.error('Session could not be revoked', {
              description: messageFromError(failure),
            });
          } finally {
            setPendingRevoke(null);
          }
        }}
      />
    </div>
  );
}
