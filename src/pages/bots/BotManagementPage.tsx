import { useMemo, useState } from 'react';
import { Bot, Globe2, Plus, RefreshCw, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/auth/AuthProvider';
import { messageFromError, useApiResource } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import {
  createBotException,
  fetchBotExceptions,
  fetchBotPolicies,
  fetchBotSources,
  setBotExceptionEnabled,
  setBotPolicyEnabled,
  type BotAction,
  type LiveBotException,
  type LiveBotPolicy,
  type LiveBotSource,
} from '@/services/api/intelligence';
import { ApiError } from '@/services/api/client';

const actionVariant: Record<
  BotAction,
  'default' | 'warning' | 'destructive' | 'info' | 'muted'
> = {
  ALLOW: 'default',
  MONITOR: 'info',
  CHALLENGE: 'warning',
  RATE_LIMIT: 'warning',
  BLOCK: 'destructive',
};

const exceptionMatchTypes: LiveBotException['matchType'][] = [
  'IP',
  'CIDR',
  'ASN',
  'USER_AGENT',
  'PATH',
  'DOMAIN',
];

interface BotData {
  policies: LiveBotPolicy[];
  sources: LiveBotSource[];
  exceptions: LiveBotException[];
}

function actionLabel(action: string): string {
  return action
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function BotManagementPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading, error: permissionsError, refresh: refreshPermissions } =
    usePermissions();
  const canRead = can('bot:read');
  const canWrite = can('bot:write');

  const resource = useApiResource<BotData>(
    organizationId && canRead ? `${organizationId}:bots` : null,
    async (signal) => {
      const [policies, sources, exceptions] = await Promise.all([
        fetchBotPolicies(organizationId as string, signal),
        fetchBotSources(organizationId as string, signal),
        fetchBotExceptions(organizationId as string, signal),
      ]);
      return {
        policies: policies.items,
        sources: sources.items,
        exceptions: exceptions.items,
      };
    },
  );

  const policies = useMemo(() => resource.data?.policies ?? [], [resource.data]);
  const sources = useMemo(() => resource.data?.sources ?? [], [resource.data]);
  const exceptions = useMemo(() => resource.data?.exceptions ?? [], [resource.data]);

  const [search, setSearch] = useState('');
  const [exceptionOpen, setExceptionOpen] = useState(false);
  const [exceptionName, setExceptionName] = useState('');
  const [exceptionType, setExceptionType] = useState<LiveBotException['matchType']>('IP');
  const [exceptionValue, setExceptionValue] = useState('');
  const [exceptionReason, setExceptionReason] = useState('');
  const [exceptionError, setExceptionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const filteredPolicies = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return policies;
    return policies.filter(
      (policy) =>
        policy.name.toLowerCase().includes(term) ||
        policy.description.toLowerCase().includes(term) ||
        policy.category.toLowerCase().includes(term),
    );
  }, [policies, search]);

  const stats = useMemo(
    () => ({
      total: policies.length,
      enabled: policies.filter((policy) => policy.enabled).length,
      verified: sources.filter((source) => source.verified).length,
      exceptions: exceptions.filter((exception) => exception.enabled).length,
      actions: new Set(policies.map((policy) => policy.action)).size,
    }),
    [policies, sources, exceptions],
  );

  const resetExceptionForm = () => {
    setExceptionName('');
    setExceptionValue('');
    setExceptionReason('');
    setExceptionError(null);
    setExceptionOpen(false);
  };

  const submitException = async () => {
    if (!organizationId) return;
    if (exceptionName.trim().length < 2) {
      setExceptionError('Enter a name of at least 2 characters.');
      return;
    }
    if (exceptionValue.trim().length === 0) {
      setExceptionError('Provide a value for the selected match type.');
      return;
    }
    setSaving(true);
    try {
      await createBotException(organizationId, {
        name: exceptionName.trim(),
        matchType: exceptionType,
        value: exceptionValue.trim(),
        reason: exceptionReason.trim(),
      });
      toast.success('Bot exception created', {
        description: 'The exception is stored and the next policy snapshot will include it.',
      });
      resetExceptionForm();
      resource.refresh();
    } catch (failure) {
      setExceptionError(messageFromError(failure));
    } finally {
      setSaving(false);
    }
  };

  const togglePolicy = async (policy: LiveBotPolicy, enabled: boolean) => {
    if (!organizationId || !canWrite) return;
    setPendingId(policy.id);
    try {
      await setBotPolicyEnabled(organizationId, policy.id, enabled);
      toast[enabled ? 'success' : 'info'](`${policy.name} ${enabled ? 'enabled' : 'disabled'}`, {
        description: 'Stored change is applied on the next gateway policy snapshot.',
      });
      resource.refresh();
    } catch (failure) {
      toast.error('Policy could not be updated', {
        description: failure instanceof ApiError ? failure.message : 'Try again shortly.',
      });
    } finally {
      setPendingId(null);
    }
  };

  const toggleException = async (exception: LiveBotException, enabled: boolean) => {
    if (!organizationId || !canWrite) return;
    setPendingId(exception.id);
    try {
      await setBotExceptionEnabled(organizationId, exception.id, enabled);
      toast[enabled ? 'success' : 'info'](
        `${exception.name} ${enabled ? 'enabled' : 'disabled'}`,
        { description: 'Exception state updated in the control API.' },
      );
      resource.refresh();
    } catch (failure) {
      toast.error('Exception could not be updated', {
        description: messageFromError(failure),
      });
    } finally {
      setPendingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bot Management"
        description="Stored bot policies, crawler sources and customer exceptions for this organization. Changes apply on the next gateway policy snapshot."
        actions={
          <>
            <Badge variant="info">Live tenant data</Badge>
            <Button variant="outline" size="sm" onClick={resource.refresh} disabled={resource.loading}>
              <RefreshCw className={resource.loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={() => setExceptionOpen(true)}
              disabled={!canWrite}
              title={canWrite ? undefined : 'Requires the bot:write permission'}
            >
              <Plus className="h-4 w-4" />
              Add bot exception
            </Button>
          </>
        }
      />

      {permissionsLoading ? (
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Checking your access to bot data…</p>
          </CardContent>
        </Card>
      ) : !canRead && permissionsError ? (
        <Card>
          <CardContent className="p-4">
            <ErrorState
              compact
              title="Access could not be verified"
              description={permissionsError}
              onRetry={refreshPermissions}
            />
          </CardContent>
        </Card>
      ) : !canRead ? (
        <Card>
          <CardContent className="p-4">
            <EmptyState
              icon={ShieldQuestion}
              title="Bot data hidden for your role"
              description="Reading bot policies requires the bot:read permission. Ask an administrator for access."
            />
          </CardContent>
        </Card>
      ) : (
        <DataState
          loading={resource.loading && !resource.data}
          error={resource.error}
          onRetry={resource.refresh}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Bot policies"
              value={String(stats.total)}
              icon={Bot}
              tone="violet"
              hint={`${stats.enabled} enabled`}
            />
            <StatCard
              label="Verified sources"
              value={String(stats.verified)}
              icon={ShieldCheck}
              tone="emerald"
              hint="Publisher-validated ranges"
            />
            <StatCard
              label="Exceptions"
              value={String(stats.exceptions)}
              icon={ShieldCheck}
              tone="sky"
              hint={`${exceptions.length} stored records`}
            />
            <StatCard
              label="Actions in use"
              value={String(stats.actions)}
              icon={ShieldQuestion}
              tone="amber"
              hint="Allow · Monitor · Challenge · Rate limit · Block"
            />
          </div>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Bot policies</CardTitle>
                <CardDescription>
                  Ordered evaluation of verified, automated and abusive traffic.
                </CardDescription>
              </div>
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search policies…"
                className="w-full sm:w-64"
              />
            </CardHeader>
            <CardContent className="p-0">
              {filteredPolicies.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={Bot}
                    title={
                      policies.length === 0 ? 'No bot policies' : 'No policies match this search'
                    }
                    description={
                      policies.length === 0
                        ? 'The control API has no bot policies stored for this organization yet.'
                        : 'Try a different name, category or keyword.'
                    }
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-14">Enabled</TableHead>
                      <TableHead>Policy</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead className="text-right">Score</TableHead>
                      <TableHead className="text-right">Priority</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPolicies.map((policy) => (
                      <TableRow key={policy.id}>
                        <TableCell>
                          <Switch
                            checked={policy.enabled}
                            disabled={!canWrite || pendingId === policy.id}
                            onCheckedChange={(checked) => void togglePolicy(policy, checked)}
                            aria-label={`Toggle ${policy.name}`}
                          />
                        </TableCell>
                        <TableCell>
                          <p className="text-xs font-medium text-slate-200">{policy.name}</p>
                          <p className="max-w-xl text-[11px] leading-5 text-muted-foreground">
                            {policy.description || policy.userAgentPattern || 'No description'}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                            {policy.userAgentPattern || '*'} · {policy.pathPattern}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="muted">{policy.category}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={actionVariant[policy.action]}>
                            {actionLabel(policy.action)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-slate-300">
                          {policy.score}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-slate-300">
                          {policy.priority}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Bot sources</CardTitle>
                <CardDescription>
                  Crawler sources matched against their stored IP ranges.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {sources.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      compact
                      icon={Globe2}
                      title="No bot sources"
                      description="No crawler sources are stored for this organization."
                    />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Source</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Verified</TableHead>
                        <TableHead className="text-right">Ranges</TableHead>
                        <TableHead>Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sources.map((source) => (
                        <TableRow key={source.id}>
                          <TableCell className="text-xs font-medium text-slate-200">
                            {source.name}
                            <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                              {source.userAgentPattern || 'no UA pattern'}
                            </p>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {source.category}
                          </TableCell>
                          <TableCell>
                            <Badge variant={source.verified ? 'default' : 'muted'}>
                              {source.verified ? 'Verified' : 'Unverified'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs text-slate-300">
                            {source.ipRanges.length}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {actionLabel(source.action)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Customer exceptions</CardTitle>
                <CardDescription>
                  False-positive overrides that exempt matching traffic from bot actions.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {exceptions.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      compact
                      icon={ShieldCheck}
                      title="No exceptions"
                      description="Add a scoped exception when a known partner is misclassified."
                    />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-14">Enabled</TableHead>
                        <TableHead>Exception</TableHead>
                        <TableHead>Match</TableHead>
                        <TableHead>Expires</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {exceptions.map((exception) => (
                        <TableRow key={exception.id}>
                          <TableCell>
                            <Switch
                              checked={exception.enabled}
                              disabled={!canWrite || pendingId === exception.id}
                              onCheckedChange={(checked) => void toggleException(exception, checked)}
                              aria-label={`Toggle ${exception.name}`}
                            />
                          </TableCell>
                          <TableCell>
                            <p className="text-xs font-medium text-slate-200">{exception.name}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {exception.reason || 'No reason recorded'}
                            </p>
                          </TableCell>
                          <TableCell className="font-mono text-[11px] text-slate-300">
                            {exception.matchType} {exception.value}
                          </TableCell>
                          <TableCell className="text-[11px] text-muted-foreground">
                            {exception.expiresAt
                              ? new Date(exception.expiresAt).toLocaleString()
                              : 'No expiry'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>

          {!canWrite ? (
            <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-5 text-amber-200/90">
              Your role can read bot data but not change it. Enabling policies and adding exceptions
              require the bot:write permission.
            </p>
          ) : null}
        </DataState>
      )}

      <Dialog open={exceptionOpen} onOpenChange={(open) => !open && resetExceptionForm()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add bot exception</DialogTitle>
            <DialogDescription>
              Store a scoped customer exception. It is included in the next gateway policy snapshot.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="bot-exception-name">Exception name</Label>
              <Input
                id="bot-exception-name"
                value={exceptionName}
                onChange={(event) => setExceptionName(event.target.value)}
                placeholder="Partner monitoring service"
                aria-invalid={Boolean(exceptionError)}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-[140px_1fr]">
              <div className="space-y-1.5">
                <Label htmlFor="bot-exception-type">Match type</Label>
                <Select
                  value={exceptionType}
                  onValueChange={(value) =>
                    setExceptionType(value as LiveBotException['matchType'])
                  }
                >
                  <SelectTrigger id="bot-exception-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {exceptionMatchTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bot-exception-value">Value</Label>
                <Input
                  id="bot-exception-value"
                  value={exceptionValue}
                  onChange={(event) => setExceptionValue(event.target.value)}
                  placeholder={exceptionType === 'ASN' ? 'AS64500' : '203.0.113.10'}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bot-exception-reason">Reason</Label>
              <Input
                id="bot-exception-reason"
                value={exceptionReason}
                onChange={(event) => setExceptionReason(event.target.value)}
                placeholder="Known partner integration"
              />
            </div>
            {exceptionError ? <p className="text-[11px] text-rose-300">{exceptionError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={resetExceptionForm}>
              Cancel
            </Button>
            <Button onClick={() => void submitException()} disabled={saving}>
              {saving ? 'Creating…' : 'Create exception'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
