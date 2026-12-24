import { useEffect, useMemo, useState } from 'react';
import { Building2, Globe2, Lock, Save, ShieldAlert, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import {
  fetchOrganization,
  updateOrganization,
} from '@/services/api/organizations';
import { formatDate, formatDateTime } from '@/lib/utils';

export function OrganizationSettingsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, role, loading: permissionsLoading, error: permissionsError } = usePermissions();
  const canUpdate = can('organization:update');

  const resource = useApiResource(
    organizationId ? `${organizationId}:organization` : null,
    (signal) => fetchOrganization(organizationId as string, signal),
  );

  const organization = resource.data;
  const [form, setForm] = useState({ name: '', slug: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (organization) {
      setForm({ name: organization.name, slug: organization.slug });
    }
  }, [organization]);

  const dirty = useMemo(() => {
    if (!organization) return false;
    return form.name.trim() !== organization.name || form.slug.trim() !== organization.slug;
  }, [form, organization]);

  const validate = () => {
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = 'Enter an organization name.';
    if (!/^[a-z0-9-]+$/.test(form.slug.trim())) {
      next.slug = 'Use lowercase letters, numbers and hyphens only.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!organizationId) return;
    if (!validate()) {
      toast.error('Check the highlighted fields', {
        description: 'Some organization details need attention before saving.',
      });
      return;
    }
    setSaving(true);
    try {
      await updateOrganization(organizationId, {
        name: form.name.trim(),
        slug: form.slug.trim(),
      });
      toast.success('Organization updated', {
        description: 'The change was stored in the control API.',
      });
      resource.refresh();
    } catch (failure) {
      toast.error('Organization could not be updated', {
        description: messageFromError(failure),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Organization Settings"
        description="Identity stored by the control API for this organization. Only fields with a backing endpoint are editable here."
        actions={
          <Button size="sm" onClick={() => void save()} disabled={!canUpdate || !dirty || saving}>
            <Save className="h-4 w-4" />
            Save changes
          </Button>
        }
      />

      <DataState
        loading={resource.loading && !organization}
        error={resource.error}
        onRetry={resource.refresh}
        className="space-y-4"
      >
        {organization ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Members"
                value={String(organization.counts.memberships)}
                icon={Users}
                tone="sky"
                hint="Membership records"
              />
              <StatCard
                label="Pending invitations"
                value={String(organization.counts.invitations)}
                icon={Globe2}
                tone="violet"
                hint="Invitation records"
              />
              <StatCard
                label="Policies"
                value={String(organization.counts.policies)}
                icon={Lock}
                tone="emerald"
                hint="Stored policies"
              />
              <StatCard
                label="Your role"
                value={role ? role.replace(/_/g, ' ') : '—'}
                icon={Building2}
                tone="slate"
                hint="Controls edit access"
              />
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-sky-300" />
                    Organization profile
                  </CardTitle>
                  <CardDescription>
                    Update name or slug when your role permits. Changes are audited by the control
                    API.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="org-name">Organization name</Label>
                    <Input
                      id="org-name"
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, name: event.target.value }))
                      }
                      disabled={!canUpdate}
                      aria-invalid={Boolean(errors.name)}
                    />
                    {errors.name ? <p className="text-[11px] text-rose-300">{errors.name}</p> : null}
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="org-slug">Workspace slug</Label>
                    <Input
                      id="org-slug"
                      value={form.slug}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, slug: event.target.value }))
                      }
                      disabled={!canUpdate}
                      className="font-mono text-xs"
                      aria-invalid={Boolean(errors.slug)}
                    />
                    {errors.slug ? <p className="text-[11px] text-rose-300">{errors.slug}</p> : null}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-emerald-300" />
                    Record details
                  </CardTitle>
                  <CardDescription>Read-only metadata returned by the control API.</CardDescription>
                </CardHeader>
                <CardContent>
                  <dl className="grid gap-2 sm:grid-cols-2">
                    {[
                      ['Organization ID', organization.id],
                      ['Slug', organization.slug],
                      ['Your role', organization.role],
                      ['Created', formatDate(organization.createdAt)],
                      ['Updated', formatDateTime(organization.updatedAt)],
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
                </CardContent>
              </Card>
            </div>

            {permissionsLoading ? (
              <div className="rounded-xl border border-border/70 bg-card/60 px-4 py-3 text-[11px] text-muted-foreground">
                Checking your access to organization settings…
              </div>
            ) : !canUpdate && permissionsError ? (
              <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[11px] leading-5 text-amber-200/90">
                <p className="flex items-center gap-2 font-medium text-amber-200">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Access could not be verified
                </p>
                <p className="mt-1">
                  Your organization permissions could not be loaded, so editing stays disabled. Reload
                  the page to check again.
                </p>
              </div>
            ) : !canUpdate ? (
              <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[11px] leading-5 text-amber-200/90">
                <p className="flex items-center gap-2 font-medium text-amber-200">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Read-only for your role
                </p>
                <p className="mt-1">
                  Organization updates require the organization:update permission. Your role can read
                  this organization but cannot change its name or slug. Security defaults,
                  notifications and data-region settings are not offered because no backing endpoint
                  stores them.
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-4 py-3">
                <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <Globe2 className="h-3.5 w-3.5" />
                  {dirty ? 'You have unsaved changes.' : 'No pending changes.'}
                </p>
                <Button size="sm" onClick={() => void save()} disabled={!dirty || saving}>
                  <Save className="h-4 w-4" />
                  Save changes
                </Button>
              </div>
            )}

            {can('organization:delete') ? (
              <Card className="border-rose-400/25">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-rose-200">
                    <ShieldAlert className="h-4 w-4" />
                    Danger zone
                  </CardTitle>
                  <CardDescription>
                    Deleting the organization removes every tenant record. It is not available from
                    this build.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Badge variant="destructive">Organization deletion is disabled locally</Badge>
                </CardContent>
              </Card>
            ) : null}
          </>
        ) : null}
      </DataState>
    </div>
  );
}
