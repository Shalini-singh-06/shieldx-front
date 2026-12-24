import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CircleEllipsis,
  Link2,
  Plug,
  PlugZap,
  Settings2,
  TriangleAlert,
  Unplug,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
  createIntegration,
  deleteIntegration,
  fetchIntegrations,
  integrationCatalog,
  updateIntegration,
  type ApiIntegration,
  type ApiIntegrationStatus,
} from '@/services/api/integrations';
import { formatDateTime } from '@/lib/utils';

const statusCopy: Record<
  ApiIntegrationStatus,
  { label: string; variant: 'default' | 'warning' | 'muted' | 'destructive'; icon: typeof CheckCircle2 }
> = {
  HEALTHY: { label: 'Connected', variant: 'default', icon: CheckCircle2 },
  ATTENTION: { label: 'Needs attention', variant: 'warning', icon: TriangleAlert },
  NOT_CONNECTED: { label: 'Not connected', variant: 'muted', icon: CircleEllipsis },
};

interface IntegrationForm {
  provider: string;
  name: string;
  status: ApiIntegrationStatus;
  endpoint: string;
  secret: string;
}

const emptyForm: IntegrationForm = {
  provider: 'slack',
  name: '',
  status: 'NOT_CONNECTED',
  endpoint: '',
  secret: '',
};

export function IntegrationsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can } = usePermissions();
  const canWrite = can('integration:write');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ApiIntegration | null>(null);
  const [form, setForm] = useState<IntegrationForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ApiIntegration | null>(null);

  const resource = useApiResource(
    organizationId ? `${organizationId}:integrations` : null,
    (signal) => fetchIntegrations(organizationId as string, { limit: 100 }, signal),
  );

  const integrations = resource.data?.items ?? [];

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return integrations.filter((integration) => {
      const matchesSearch =
        !term ||
        integration.name.toLowerCase().includes(term) ||
        integration.provider.toLowerCase().includes(term);
      const matchesStatus = status === 'all' || integration.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [integrations, search, status]);

  const stats = useMemo(
    () => ({
      total: integrations.length,
      connected: integrations.filter((integration) => integration.status === 'HEALTHY').length,
      errors: integrations.filter((integration) => integration.status === 'ATTENTION').length,
      providers: new Set(integrations.map((integration) => integration.provider)).size,
    }),
    [integrations],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (integration: ApiIntegration) => {
    setEditing(integration);
    setForm({
      provider: integration.provider,
      name: integration.name,
      status: integration.status,
      endpoint: String(integration.config?.endpoint ?? ''),
      secret: String(integration.config?.secret ?? ''),
    });
    setFormError(null);
    setEditorOpen(true);
  };

  const submit = async () => {
    if (!organizationId) return;
    if (form.name.trim().length < 2) {
      setFormError('Enter an integration name.');
      return;
    }
    const config: Record<string, unknown> = {};
    if (form.endpoint.trim()) config.endpoint = form.endpoint.trim();
    if (form.secret.trim()) config.secret = form.secret.trim();

    setSaving(true);
    try {
      if (editing) {
        await updateIntegration(organizationId, editing.id, {
          name: form.name.trim(),
          status: form.status,
          config,
        });
        toast.success('Integration updated', { description: form.name.trim() });
      } else {
        await createIntegration(organizationId, {
          provider: form.provider,
          name: form.name.trim(),
          status: form.status,
          config,
        });
        toast.success('Integration created', { description: form.name.trim() });
      }
      resource.refresh();
      setEditorOpen(false);
    } catch (failure) {
      setFormError(messageFromError(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Integrations"
        description="Integration records stored by the control API for this organization. Configuration is persisted, but this build does not deliver events to external providers."
        actions={
          <Button size="sm" onClick={openCreate} disabled={!canWrite}>
            <PlugZap className="h-4 w-4" />
            Add integration
          </Button>
        }
      />

      <DataState
        loading={resource.loading && !resource.data}
        error={resource.error}
        onRetry={resource.refresh}
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Integrations" value={String(stats.total)} icon={Plug} tone="slate" hint="Stored records" />
          <StatCard label="Connected" value={String(stats.connected)} icon={PlugZap} tone="emerald" hint="Marked connected" />
          <StatCard label="Needs attention" value={String(stats.errors)} icon={TriangleAlert} tone="amber" hint="Flagged for review" />
          <StatCard label="Providers" value={String(stats.providers)} icon={Link2} tone="sky" hint="Distinct providers" />
        </div>

        <Card>
          <div className="flex flex-col gap-3 border-b border-border/60 p-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <p className="text-sm font-semibold text-white">Integration records</p>
              <p className="text-[11px] text-muted-foreground">
                {filtered.length} of {integrations.length} connectors
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search name or provider…"
                className="w-full sm:w-64"
              />
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="w-full sm:w-44" aria-label="Filter by status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="HEALTHY">Connected</SelectItem>
                  <SelectItem value="ATTENTION">Needs attention</SelectItem>
                  <SelectItem value="NOT_CONNECTED">Not connected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Plug}
                title={integrations.length === 0 ? 'No integrations' : 'No integrations match these filters'}
                description={
                  integrations.length === 0
                    ? 'No integration records are stored for this organization.'
                    : 'Try a different status or search term.'
                }
                action={
                  integrations.length === 0 ? undefined : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSearch('');
                        setStatus('all');
                      }}
                    >
                      Clear filters
                    </Button>
                  )
                }
              />
            </div>
          ) : (
            <div className="grid gap-3 p-4 lg:grid-cols-2">
              {filtered.map((integration) => {
                const descriptor = statusCopy[integration.status] ?? statusCopy.NOT_CONNECTED;
                const StatusIcon = descriptor.icon;
                return (
                  <div
                    key={integration.id}
                    className="flex flex-col gap-3 rounded-xl border border-border/70 bg-muted/10 p-4 transition-colors hover:border-border"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-100">{integration.name}</p>
                          <Badge variant="muted">{integration.provider}</Badge>
                        </div>
                        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                          Last sync{' '}
                          {integration.lastSyncAt
                            ? formatDateTime(integration.lastSyncAt)
                            : 'never'}
                        </p>
                      </div>
                      <Badge variant={descriptor.variant} className="shrink-0 gap-1">
                        <StatusIcon className="h-3 w-3" />
                        {descriptor.label}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
                      <span>Created {formatDateTime(integration.createdAt)}</span>
                      {Object.entries(integration.config ?? {}).map(([key, value]) => (
                        <span
                          key={key}
                          className="max-w-[220px] truncate rounded border border-border/60 bg-card/50 px-1.5 py-0.5 font-mono"
                        >
                          {key}: {key === 'secret' ? '••••' : String(value)}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!canWrite}
                        onClick={() => openEdit(integration)}
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        Configure
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-300 hover:text-rose-200"
                        disabled={!canWrite}
                        onClick={() => setPendingDelete(integration)}
                      >
                        <Unplug className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <p className="text-center text-[10px] text-muted-foreground">
          {canWrite
            ? 'Records are stored in the control API. Event delivery to these providers is not implemented in this build.'
            : 'You can review integration records. Creating or changing them requires integration:write.'}
        </p>
      </DataState>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Configure integration' : 'Add integration'}</DialogTitle>
            <DialogDescription>
              Records are stored in the control API. No external provider is contacted.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {!editing ? (
              <div className="space-y-1.5">
                <Label htmlFor="integration-provider">Provider</Label>
                <Select
                  value={form.provider}
                  onValueChange={(value) => setForm((current) => ({ ...current, provider: value }))}
                >
                  <SelectTrigger id="integration-provider">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {integrationCatalog.map((entry) => (
                      <SelectItem key={entry.provider} value={entry.provider}>
                        {entry.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="integration-name">Name</Label>
              <Input
                id="integration-name"
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Security alerts"
                aria-invalid={Boolean(formError)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="integration-status">Status</Label>
              <Select
                value={form.status}
                onValueChange={(value) =>
                  setForm((current) => ({ ...current, status: value as ApiIntegrationStatus }))
                }
              >
                <SelectTrigger id="integration-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NOT_CONNECTED">Not connected</SelectItem>
                  <SelectItem value="HEALTHY">Connected</SelectItem>
                  <SelectItem value="ATTENTION">Needs attention</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="integration-endpoint">Endpoint</Label>
              <Input
                id="integration-endpoint"
                value={form.endpoint}
                onChange={(event) =>
                  setForm((current) => ({ ...current, endpoint: event.target.value }))
                }
                placeholder="https://hooks.example.com/shieldx"
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="integration-secret">Secret</Label>
              <Input
                id="integration-secret"
                type="password"
                value={form.secret}
                onChange={(event) =>
                  setForm((current) => ({ ...current, secret: event.target.value }))
                }
                placeholder="Optional shared secret"
                className="font-mono"
              />
              <p className="text-[10px] text-muted-foreground">
                Stored in the control API config column. This build does not deliver events.
              </p>
            </div>
            {formError ? <p className="text-[11px] text-rose-300">{formError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void submit()} disabled={saving}>
              {editing ? 'Save changes' : 'Add integration'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete integration?"
        description={
          pendingDelete
            ? `${pendingDelete.name} will be removed from this organization's integration records.`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!pendingDelete || !organizationId) return;
          try {
            await deleteIntegration(organizationId, pendingDelete.id);
            toast.success('Integration deleted', { description: pendingDelete.name });
            resource.refresh();
          } catch (failure) {
            toast.error('Integration could not be deleted', {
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
