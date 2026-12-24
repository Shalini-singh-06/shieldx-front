import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  KeyRound,
  Lock,
  Plus,
  ShieldCheck,
  ShieldEllipsis,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import {
  createRole,
  deleteRole,
  fetchRoles,
  updateRole,
  type ApiRole,
} from '@/services/api/roles';
import { apiRequest } from '@/services/api/client';
import { cn } from '@/lib/utils';

interface PermissionEntry {
  id: string;
  key: string;
  name: string;
  description: string;
  category: string;
}

interface PermissionCatalog {
  permissions: PermissionEntry[];
  categories: Array<{ category: string; permissions: PermissionEntry[] }>;
}

function fetchPermissionCatalog(
  organizationId: string,
  signal?: AbortSignal,
): Promise<PermissionCatalog> {
  return apiRequest<PermissionCatalog>(
    `/organizations/${organizationId}/roles/permissions`,
    { signal },
  );
}

export function RolesPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, role: myRole, loading: permissionsLoading, error: permissionsError } = usePermissions();
  const canWrite = can('role:write');

  const rolesResource = useApiResource(
    organizationId ? `${organizationId}:roles` : null,
    (signal) => fetchRoles(organizationId as string, { limit: 100 }, signal),
  );

  const catalogResource = useApiResource(
    organizationId ? `${organizationId}:permission-catalog` : null,
    (signal) => fetchPermissionCatalog(organizationId as string, signal),
  );

  const roles = rolesResource.data?.items ?? [];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ key: '', name: '', description: '' });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ApiRole | null>(null);

  const selected = roles.find((role) => role.id === selectedId) ?? roles[0] ?? null;

  useEffect(() => {
    setDraft(selected ? [...selected.permissions] : []);
  }, [selected]);

  const dirty = useMemo(() => {
    if (!selected) return false;
    return [...draft].sort().join('|') !== [...selected.permissions].sort().join('|');
  }, [draft, selected]);

  const stats = useMemo(
    () => ({
      roles: roles.length,
      system: roles.filter((role) => role.isSystem).length,
      custom: roles.filter((role) => !role.isSystem).length,
      assigned: roles.reduce((sum, role) => sum + (role.memberCount ?? 0), 0),
    }),
    [roles],
  );

  const togglePermission = (key: string, enabled: boolean) => {
    setDraft((current) =>
      enabled ? [...new Set([...current, key])] : current.filter((entry) => entry !== key),
    );
  };

  const save = async () => {
    if (!organizationId || !selected || selected.isSystem) return;
    setSaving(true);
    try {
      await updateRole(organizationId, selected.id, { permissions: draft });
      toast.success('Role permissions saved', {
        description: `${selected.name} now has ${draft.length} scopes.`,
      });
      rolesResource.refresh();
    } catch (failure) {
      toast.error('Role could not be saved', { description: messageFromError(failure) });
    } finally {
      setSaving(false);
    }
  };

  const submitRole = async () => {
    if (!organizationId) return;
    const key = form.key.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*$/.test(key)) {
      setFormError('Use uppercase letters, numbers and underscores, starting with a letter.');
      return;
    }
    if (form.name.trim().length < 2) {
      setFormError('Enter a role name of at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      const role = await createRole(organizationId, {
        key,
        name: form.name.trim(),
        description: form.description.trim(),
        permissions: draft.length > 0 ? draft : ['organization:read'],
      });
      setSelectedId(role.id);
      toast.success('Role created', { description: `${role.name} was created.` });
      setForm({ key: '', name: '', description: '' });
      setFormError(null);
      setCreateOpen(false);
      rolesResource.refresh();
    } catch (failure) {
      setFormError(messageFromError(failure));
    } finally {
      setSaving(false);
    }
  };

  const catalog = catalogResource.data?.categories ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Roles and Permissions"
        description="System and custom roles stored by the control API. System roles are fixed; custom roles can be edited when your role has role:write."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!canWrite}>
            <Plus className="h-4 w-4" />
            Create role
          </Button>
        }
      />

      <DataState
        loading={
          (rolesResource.loading && !rolesResource.data) ||
          (catalogResource.loading && !catalogResource.data)
        }
        error={rolesResource.error ?? catalogResource.error}
        onRetry={() => {
          rolesResource.refresh();
          catalogResource.refresh();
        }}
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Roles" value={String(stats.roles)} icon={ShieldCheck} tone="violet" hint="System and custom" />
          <StatCard label="System roles" value={String(stats.system)} icon={Lock} tone="slate" hint="Read-only in this build" />
          <StatCard label="Custom roles" value={String(stats.custom)} icon={ShieldEllipsis} tone="sky" hint="Editable with role:write" />
          <StatCard label="Assigned members" value={String(stats.assigned)} icon={Users} tone="emerald" hint="Across listed roles" />
        </div>

        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="text-sm">Workspace roles</CardTitle>
              <CardDescription>Select a role to review its scopes.</CardDescription>
            </CardHeader>
            <CardContent className="p-2">
              {roles.length === 0 ? (
                <EmptyState
                  compact
                  icon={ShieldCheck}
                  title="No roles"
                  description="No roles are stored for this organization."
                />
              ) : (
                <ul className="space-y-1">
                  {roles.map((role) => (
                    <li key={role.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(role.id)}
                        className={cn(
                          'flex w-full items-start justify-between gap-2 rounded-lg px-3 py-2.5 text-left transition-colors',
                          role.id === selected?.id
                            ? 'bg-primary/15 text-white'
                            : 'text-slate-300 hover:bg-muted/30',
                        )}
                        aria-pressed={role.id === selected?.id}
                      >
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-xs font-medium">{role.name}</span>
                            {role.isSystem ? <Badge variant="muted">System</Badge> : null}
                          </span>
                          <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
                            {role.memberCount ?? 0}{' '}
                            {role.memberCount === 1 ? 'member' : 'members'} ·{' '}
                            {role.permissions.length} scopes
                          </span>
                        </span>
                        {role.id === selected?.id ? (
                          <Check className="mt-1 h-3.5 w-3.5 text-primary" />
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            {selected ? (
              <>
                <CardHeader className="flex-row items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                      {selected.name}
                      {selected.isSystem ? (
                        <Badge variant="muted">System</Badge>
                      ) : (
                        <Badge variant="info">Custom</Badge>
                      )}
                    </CardTitle>
                    <CardDescription>
                      {selected.description || 'No description provided.'} · key{' '}
                      <span className="font-mono">{selected.key}</span>
                    </CardDescription>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {!selected.isSystem ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-rose-300 hover:text-rose-200"
                        disabled={!canWrite}
                        onClick={() => setPendingDelete(selected)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      onClick={() => void save()}
                      disabled={!canWrite || selected.isSystem || !dirty || saving}
                    >
                      Save changes
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <KeyRound className="h-3 w-3" />
                      {draft.length} of {catalogResource.data?.permissions.length ?? 0} scopes selected
                    </span>
                    {dirty ? <Badge variant="warning">Unsaved changes</Badge> : null}
                    {selected.isSystem ? (
                      <Badge variant="muted">System roles cannot be modified</Badge>
                    ) : null}
                  </div>

                  {catalog.length === 0 ? (
                    <EmptyState
                      compact
                      icon={KeyRound}
                      title="Permission catalog unavailable"
                      description="The control API did not return a permission catalog."
                    />
                  ) : (
                    catalog.map((group) => {
                      const enabled = group.permissions.filter((item) =>
                        draft.includes(item.key),
                      ).length;
                      return (
                        <div
                          key={group.category}
                          className="rounded-xl border border-border/70 bg-muted/10 p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold capitalize text-slate-200">
                                {group.category.replace(/-/g, ' ')}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {group.permissions.length} permission scopes
                              </p>
                            </div>
                            <Badge variant="muted">
                              {enabled}/{group.permissions.length}
                            </Badge>
                          </div>
                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            {group.permissions.map((item) => (
                              <label
                                key={item.key}
                                className={cn(
                                  'flex items-center gap-2.5 rounded-lg border border-border/50 bg-card/40 px-2.5 py-2',
                                  canWrite && !selected.isSystem
                                    ? 'cursor-pointer'
                                    : 'cursor-not-allowed opacity-80',
                                )}
                              >
                                <Checkbox
                                  checked={draft.includes(item.key)}
                                  disabled={!canWrite || selected.isSystem}
                                  onCheckedChange={(checked) =>
                                    togglePermission(item.key, checked === true)
                                  }
                                  aria-label={item.name || item.key}
                                />
                                <span className="min-w-0">
                                  <span className="block truncate text-[11px] text-slate-300">
                                    {item.name || item.key}
                                  </span>
                                  <span className="block truncate font-mono text-[9px] text-muted-foreground">
                                    {item.key}
                                  </span>
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </>
            ) : (
              <CardContent className="p-4">
                <EmptyState
                  icon={ShieldCheck}
                  title="Select a role"
                  description="Choose a role to review its permission scopes."
                />
              </CardContent>
            )}
          </Card>
        </div>

        <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[11px] leading-5 text-amber-200/90">
          <p className="font-medium text-amber-200">
            Your access: {myRole ? myRole.replace(/_/g, ' ').toLowerCase() : 'unknown role'}
          </p>
          <p className="mt-1">
            {permissionsLoading
              ? 'Checking your access to role management…'
              : canWrite
                ? 'Custom roles can be created, edited and deleted. System roles remain fixed so built-in behavior does not drift.'
                : permissionsError
                  ? 'Role changes are disabled because your access could not be verified. Retry from the roles table to check again.'
                  : 'Role changes are disabled because this role lacks role:write. You can still review every role and its scopes.'}
          </p>
        </div>
      </DataState>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create custom role</DialogTitle>
            <DialogDescription>
              Starts with the scopes currently selected in the editor. System role keys are reserved.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="role-key">Role key</Label>
              <Input
                id="role-key"
                value={form.key}
                onChange={(event) =>
                  setForm((current) => ({ ...current, key: event.target.value.toUpperCase() }))
                }
                placeholder="INCIDENT_RESPONDER"
                className="font-mono"
                aria-invalid={Boolean(formError)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role-name">Display name</Label>
              <Input
                id="role-name"
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="Incident responder"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role-description">Description</Label>
              <Input
                id="role-description"
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({ ...current, description: event.target.value }))
                }
                placeholder="Responds to incidents and files reports"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {draft.length} scopes will be copied from the currently selected role.
            </p>
            {formError ? <p className="text-[11px] text-rose-300">{formError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void submitRole()} disabled={saving}>
              Create role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete custom role?"
        description={
          pendingDelete
            ? `${pendingDelete.name} will be deleted from this organization. Roles still assigned to members cannot be removed.`
            : ''
        }
        confirmLabel="Delete role"
        destructive
        onConfirm={async () => {
          if (!pendingDelete || !organizationId) return;
          try {
            await deleteRole(organizationId, pendingDelete.id);
            if (selectedId === pendingDelete.id) setSelectedId(null);
            toast.success('Role deleted', { description: pendingDelete.name });
            rolesResource.refresh();
          } catch (failure) {
            toast.error('Role could not be deleted', {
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
