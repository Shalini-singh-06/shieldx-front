import { useMemo, useState } from 'react';
import {
  Mail,
  MoreHorizontal,
  Send,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { StatCard } from '@/components/common/StatCard';
import { useClientTable } from '@/hooks/useClientTable';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import {
  fetchInvitations,
  fetchMembers,
  inviteMember,
  removeMember,
  revokeInvitation,
  updateMemberRole,
  type ApiInvitation,
  type ApiMember,
  type ApiMembershipRole,
} from '@/services/api/members';
import { fetchRoles, humanizeRole } from '@/services/api/roles';
import { formatDateTime, initials } from '@/lib/utils';

type StatusFilter = 'all' | 'ACTIVE' | 'SUSPENDED';

const assignableRoles: ApiMembershipRole[] = [
  'ADMIN',
  'SECURITY_ANALYST',
  'SECURITY_OPERATOR',
  'READ_ONLY_VIEWER',
  'BILLING_MANAGER',
];

const emptyInvite = { email: '', role: 'SECURITY_ANALYST' as ApiMembershipRole };

export function TeamManagementPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, role: myRole, loading: permissionsLoading, error: permissionsError, refresh: refreshPermissions } =
    usePermissions();
  const canInvite = can('member:invite');
  const canChangeRole = can('member:update_role');
  const canRemove = can('member:remove');
  const canReadInvitations = can('invitation:read');
  const canRevokeInvitations = can('invitation:revoke');

  const [status, setStatus] = useState<StatusFilter>('all');
  const [role, setRole] = useState('all');
  const [search, setSearch] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [form, setForm] = useState(emptyInvite);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<ApiMember | null>(null);

  const membersResource = useApiResource(
    organizationId ? `${organizationId}:members` : null,
    (signal) => fetchMembers(organizationId as string, { limit: 200 }, signal),
  );

  const rolesResource = useApiResource(
    organizationId ? `${organizationId}:roles` : null,
    (signal) => fetchRoles(organizationId as string, { limit: 100 }, signal),
  );

  const invitationsResource = useApiResource(
    organizationId && canReadInvitations ? `${organizationId}:invitations` : null,
    (signal) => fetchInvitations(organizationId as string, signal),
  );

  const members = membersResource.data?.members ?? [];
  const invitations = invitationsResource.data?.invitations ?? [];

  const roleNames = useMemo(
    () => [
      ...new Set([
        ...(rolesResource.data?.items ?? []).map((entry) => entry.key),
        ...members.map((member) => member.role),
      ]),
    ],
    [rolesResource.data, members],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return members.filter((member) => {
      const matchesStatus = status === 'all' || member.status === status;
      const matchesRole = role === 'all' || member.role === role;
      const matchesSearch =
        !term ||
        member.displayName.toLowerCase().includes(term) ||
        member.email.toLowerCase().includes(term) ||
        member.role.toLowerCase().includes(term);
      return matchesStatus && matchesRole && matchesSearch;
    });
  }, [members, status, role, search]);

  const table = useClientTable(filtered, 8);

  const stats = useMemo(
    () => ({
      total: members.length,
      active: members.filter((member) => member.status === 'ACTIVE').length,
      mfa: members.filter((member) => member.mfaEnabled).length,
      pending: invitations.filter((invitation) => invitation.status === 'PENDING').length,
    }),
    [members, invitations],
  );

  const submitInvite = async () => {
    if (!organizationId) return;
    const email = form.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (members.some((member) => member.email.toLowerCase() === email.toLowerCase())) {
      setFormError('A member with this email already exists in this organization.');
      return;
    }
    setSaving(true);
    try {
      const result = await inviteMember(organizationId, { email, role: form.role });
      toast.success('Invitation created', {
        description: result.invitationToken
          ? `Share the invitation token with ${email}.`
          : `${email} was invited as ${humanizeRole(form.role)}.`,
      });
      setForm(emptyInvite);
      setFormError(null);
      setInviteOpen(false);
      invitationsResource.refresh();
      membersResource.refresh();
    } catch (failure) {
      setFormError(messageFromError(failure));
    } finally {
      setSaving(false);
    }
  };

  const changeRole = async (member: ApiMember, nextRole: ApiMembershipRole) => {
    if (!organizationId || nextRole === member.role) return;
    setSaving(true);
    try {
      await updateMemberRole(organizationId, member.id, nextRole);
      toast.success('Member role updated', {
        description: `${member.displayName || member.email} is now ${humanizeRole(nextRole)}.`,
      });
      membersResource.refresh();
    } catch (failure) {
      toast.error('Member role could not be updated', {
        description: messageFromError(failure),
      });
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (invitation: ApiInvitation) => {
    if (!organizationId) return;
    try {
      await revokeInvitation(organizationId, invitation.id);
      toast.success('Invitation revoked', { description: invitation.email });
      invitationsResource.refresh();
    } catch (failure) {
      toast.error('Invitation could not be revoked', {
        description: messageFromError(failure),
      });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Team Management"
        description="Members and invitations stored in the control API for this organization. Only actions your role permits are enabled."
        actions={
          <Button size="sm" onClick={() => setInviteOpen(true)} disabled={!canInvite}>
            <UserPlus className="h-4 w-4" />
            Invite member
          </Button>
        }
      />

      <DataState
        loading={membersResource.loading && !membersResource.data}
        error={membersResource.error}
        onRetry={membersResource.refresh}
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Team members"
            value={String(stats.total)}
            icon={Users}
            tone="slate"
            hint="Membership records in this organization"
          />
          <StatCard
            label="Active"
            value={String(stats.active)}
            icon={ShieldCheck}
            tone="emerald"
            hint="Can sign in to this workspace"
          />
          <StatCard
            label="Pending invites"
            value={canReadInvitations ? String(stats.pending) : '—'}
            icon={Send}
            tone="sky"
            hint={
              permissionsLoading
                ? 'Checking access'
                : canReadInvitations
                  ? 'Awaiting acceptance'
                  : 'Requires invitation:read'
            }
          />
          <StatCard
            label="MFA coverage"
            value={`${stats.total === 0 ? 0 : Math.round((stats.mfa / stats.total) * 100)}%`}
            icon={ShieldOff}
            tone="amber"
            hint={`${stats.mfa} of ${stats.total} members with MFA enabled`}
          />
        </div>

        <Card>
          <div className="flex flex-col gap-3 border-b border-border/60 p-4 xl:flex-row xl:items-center xl:justify-between">
            <Tabs value={status} onValueChange={(value) => setStatus(value as StatusFilter)}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="ACTIVE">Active</TabsTrigger>
                <TabsTrigger value="SUSPENDED">Suspended</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search name, email or role…"
                className="w-full sm:w-64"
              />
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger className="w-full sm:w-48" aria-label="Filter by role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All roles</SelectItem>
                  {roleNames.map((entry) => (
                    <SelectItem key={entry} value={entry}>
                      {humanizeRole(entry)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Users}
                title={members.length === 0 ? 'No team members' : 'No members match these filters'}
                description={
                  members.length === 0
                    ? 'The control API has no membership records for this organization.'
                    : 'Try another status, role or search term.'
                }
                action={
                  members.length === 0 ? undefined : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setStatus('all');
                        setRole('all');
                        setSearch('');
                      }}
                    >
                      Clear filters
                    </Button>
                  )
                }
              />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>MFA</TableHead>
                    <TableHead>Last active</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.pageItems.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback>
                              {initials(member.displayName || member.email)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-slate-200">
                              {member.displayName || member.email}
                            </p>
                            <p className="truncate text-[10px] text-muted-foreground">
                              {member.email}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {canChangeRole && member.role !== 'OWNER' ? (
                          <Select
                            value={member.role}
                            onValueChange={(value) =>
                              void changeRole(member, value as ApiMembershipRole)
                            }
                            disabled={saving}
                          >
                            <SelectTrigger
                              className="h-8 w-44 text-xs"
                              aria-label={`Role for ${member.displayName || member.email}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {assignableRoles.map((entry) => (
                                <SelectItem key={entry} value={entry}>
                                  {humanizeRole(entry)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Badge variant="muted">{humanizeRole(member.role)}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={member.status === 'ACTIVE' ? 'default' : 'muted'}>
                          {member.status === 'ACTIVE' ? 'Active' : 'Suspended'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={member.mfaEnabled ? 'default' : 'muted'}>
                          {member.mfaEnabled ? 'Enabled' : 'Off'}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-[11px] text-muted-foreground">
                        {member.lastLoginAt ? formatDateTime(member.lastLoginAt) : 'Never'}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions for ${member.displayName || member.email}`}
                            >
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Member actions</DropdownMenuLabel>
                            <DropdownMenuItem disabled>
                              <Mail className="h-3.5 w-3.5" />
                              Invitation is sent once per email
                            </DropdownMenuItem>
                            <DropdownMenuItem disabled>
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Joined {formatDateTime(member.joinedAt)}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-rose-300 focus:text-rose-200"
                              disabled={!canRemove || member.role === 'OWNER'}
                              onSelect={() => setPendingRemove(member)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove member
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={table.page}
                pageCount={table.pageCount}
                from={table.from}
                to={table.to}
                total={table.total}
                onPageChange={table.setPage}
                label="members"
              />
            </>
          )}
        </Card>

        <Card>
          <div className="flex flex-col gap-1 border-b border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-200">Pending invitations</p>
              <p className="text-[11px] text-muted-foreground">
                Invitations stored by the control API for this organization.
              </p>
            </div>
          </div>
          {permissionsLoading ? (
            <p className="p-4 text-xs text-muted-foreground">Checking your invitation access…</p>
          ) : !canReadInvitations && permissionsError ? (
            <div className="p-4">
              <ErrorState
                compact
                title="Access could not be verified"
                description={permissionsError}
                onRetry={refreshPermissions}
              />
            </div>
          ) : !canReadInvitations ? (
            <div className="p-4">
              <EmptyState
                compact
                icon={UserX}
                title="Invitations hidden for your role"
                description="Your role can read members but not invitations. Ask an administrator for the invitation:read permission."
              />
            </div>
          ) : invitationsResource.loading && !invitationsResource.data ? (
            <p className="p-4 text-xs text-muted-foreground">Loading invitations…</p>
          ) : invitationsResource.error ? (
            <p className="p-4 text-xs text-rose-300">{invitationsResource.error}</p>
          ) : invitations.length === 0 ? (
            <div className="p-4">
              <EmptyState
                compact
                icon={Send}
                title="No invitations"
                description="No pending invitations are stored for this organization."
              />
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {invitations.map((invitation) => (
                <li
                  key={invitation.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-200">
                      {invitation.email}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {humanizeRole(invitation.role)} · {invitation.status.toLowerCase()} · expires{' '}
                      {formatDateTime(invitation.expiresAt)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-rose-300 hover:text-rose-200"
                    disabled={!canRevokeInvitations || invitation.status !== 'PENDING'}
                    onClick={() => void revoke(invitation)}
                  >
                    Revoke
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[11px] leading-5 text-amber-200/90">
          <p className="flex items-center gap-2 font-medium text-amber-200">
            <UserX className="h-3.5 w-3.5" />
            Your access: {myRole ? humanizeRole(myRole) : 'unknown role'}
          </p>
          <p className="mt-1">
            {canInvite && canChangeRole && canRemove
              ? 'You can invite, change roles and remove members in this organization.'
              : 'Controls you cannot use are disabled because this role lacks the matching permission. No email is delivered by this local build.'}
          </p>
        </div>
      </DataState>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Invite team member</DialogTitle>
            <DialogDescription>
              Creates an invitation record in the control API. No email is sent by this build.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="member-email">Work email</Label>
              <Input
                id="member-email"
                type="email"
                value={form.email}
                onChange={(event) =>
                  setForm((current) => ({ ...current, email: event.target.value }))
                }
                placeholder="alex.morgan@example.com"
                aria-invalid={Boolean(formError)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-role">Role</Label>
              <Select
                value={form.role}
                onValueChange={(value) =>
                  setForm((current) => ({ ...current, role: value as ApiMembershipRole }))
                }
              >
                <SelectTrigger id="member-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {assignableRoles.map((entry) => (
                    <SelectItem key={entry} value={entry}>
                      {humanizeRole(entry)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {formError ? <p className="text-[11px] text-rose-300">{formError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void submitInvite()} disabled={saving}>
              <Send className="h-4 w-4" />
              Create invitation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        onOpenChange={(open) => !open && setPendingRemove(null)}
        title="Remove team member?"
        description={
          pendingRemove
            ? `${pendingRemove.displayName || pendingRemove.email} will lose access to this organization. This is recorded in the audit log.`
            : ''
        }
        confirmLabel="Remove member"
        destructive
        onConfirm={async () => {
          if (!pendingRemove || !organizationId) return;
          try {
            await removeMember(organizationId, pendingRemove.id);
            toast.success('Member removed', {
              description: pendingRemove.displayName || pendingRemove.email,
            });
            membersResource.refresh();
          } catch (failure) {
            toast.error('Member could not be removed', {
              description: messageFromError(failure),
            });
          } finally {
            setPendingRemove(null);
          }
        }}
      />
    </div>
  );
}
