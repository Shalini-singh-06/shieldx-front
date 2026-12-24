import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Copy,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { PageSkeleton } from '@/components/common/DataState';
import { ErrorState } from '@/components/common/ErrorState';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { SeverityBadge } from '@/components/common/Badges';
import { StatCard } from '@/components/common/StatCard';
import { useClientTable } from '@/hooks/useClientTable';
import { useAuth } from '@/auth/AuthProvider';
import { ApiError } from '@/services/api/client';
import {
  createPolicy,
  createWafRule,
  deleteWafRule,
  fetchPolicies,
  fetchWafRules,
  updatePolicy,
  updateWafRule,
  type ApiPolicy,
  type ApiWafCondition,
  type ApiWafRule,
  type CreateWafRuleInput,
  type PolicyMode,
} from '@/services/api/security';
import type { Severity, WafRule } from '@/services/domain-types';
import { formatDateTime, formatNumber } from '@/lib/utils';

type StatusFilter = 'all' | 'enabled' | 'disabled';

const actionVariant = {
  block: 'destructive',
  challenge: 'warning',
  log: 'info',
} as const;

const categoryLabels: Record<string, string> = {
  sqli: 'SQL Injection',
  xss: 'Cross-Site Scripting',
  path_traversal: 'Path Traversal',
  command_injection: 'Command Injection',
  lfi: 'Local File Inclusion',
  rfi: 'Remote File Inclusion',
  protocol_anomaly: 'Protocol Anomaly',
  suspicious: 'Suspicious Traffic',
  custom: 'Custom',
};

function toDisplayRule(rule: ApiWafRule): WafRule {
  const conditions = Array.isArray(rule.conditions) ? rule.conditions : [];
  const conditionText = conditions
    .map((entry) => {
      const typed = entry as { variable?: string; operator?: string; pattern?: string };
      return [typed.variable, typed.operator, typed.pattern].filter(Boolean).join(' ');
    })
    .filter(Boolean)
    .join(' AND ');

  return {
    id: rule.id,
    name: rule.name,
    description: rule.description,
    category: categoryLabels[rule.category] ?? rule.category,
    action: rule.action === 'BLOCK' ? 'block' : rule.action === 'CHALLENGE' ? 'challenge' : 'log',
    severity: rule.severity.toLowerCase() as Severity,
    enabled: rule.enabled,
    managed: rule.managed,
    expression: rule.pattern || conditionText,
    updatedAt: rule.updatedAt,
    hits24h: 0,
  };
}

export function WafManagementPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [rules, setRules] = useState<ApiWafRule[]>([]);
  const [policies, setPolicies] = useState<ApiPolicy[]>([]);
  const [loading, setLoading] = useState(Boolean(organizationId));
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [category, setCategory] = useState('all');
  const [action, setAction] = useState('all');
  const [pendingDelete, setPendingDelete] = useState<WafRule | null>(null);
  const [busyRuleId, setBusyRuleId] = useState<string | null>(null);
  const [creatingPolicy, setCreatingPolicy] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!organizationId) {
      setRules([]);
      setPolicies([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [rulePage, policyPage] = await Promise.all([
        fetchWafRules(organizationId, { limit: 200 }, signal),
        fetchPolicies(organizationId, signal),
      ]);
      setRules(rulePage.items);
      setPolicies(policyPage.items);
    } catch (failure) {
      if (failure instanceof DOMException && failure.name === 'AbortError') return;
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'WAF rules could not be loaded from the control API.',
      );
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reloadToken]);

  const displayRules = useMemo(() => rules.map(toDisplayRule), [rules]);

  const categories = useMemo(
    () => [...new Set(displayRules.map((rule) => rule.category))].sort(),
    [displayRules],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return displayRules.filter((rule) => {
      const matchesSearch =
        !term ||
        rule.name.toLowerCase().includes(term) ||
        rule.description.toLowerCase().includes(term) ||
        rule.id.toLowerCase().includes(term);
      const matchesStatus =
        status === 'all' || (status === 'enabled' ? rule.enabled : !rule.enabled);
      const matchesCategory = category === 'all' || rule.category === category;
      const matchesAction = action === 'all' || rule.action === action;
      return matchesSearch && matchesStatus && matchesCategory && matchesAction;
    });
  }, [displayRules, search, status, category, action]);

  const table = useClientTable(filtered, 8);

  const stats = useMemo(
    () => ({
      total: displayRules.length,
      enabled: displayRules.filter((rule) => rule.enabled).length,
      managed: displayRules.filter((rule) => rule.managed).length,
      managedPolicies: policies.filter((policy) => policy.enabled).length,
    }),
    [displayRules, policies],
  );

  const refresh = () => setReloadToken((value) => value + 1);

  const toggleRule = async (rule: WafRule, enabled: boolean) => {
    if (!organizationId) return;
    setBusyRuleId(rule.id);
    try {
      const updated = await updateWafRule(organizationId, rule.id, { enabled });
      setRules((current) =>
        current.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
      toast[enabled ? 'success' : 'info'](`${rule.name} ${enabled ? 'enabled' : 'disabled'}`, {
        description: 'Rule state saved to the control-plane database.',
      });
    } catch (failure) {
      toast.error('Rule could not be updated', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    } finally {
      setBusyRuleId(null);
    }
  };

  const duplicate = async (rule: WafRule) => {
    if (!organizationId) return;
    const source = rules.find((entry) => entry.id === rule.id);
    if (!source) return;
    setBusyRuleId(rule.id);
    try {
      const conditions = Array.isArray(source.conditions)
        ? (source.conditions as ApiWafCondition[])
        : [];
      const matchPayload: Pick<CreateWafRuleInput, 'pattern' | 'conditions'> =
        !source.pattern && conditions.length > 0
          ? { conditions }
          : { pattern: source.pattern || `copy-${source.ruleKey}` };
      const created = await createWafRule(organizationId, {
        name: `${source.name} (copy)`.slice(0, 160),
        description: source.description,
        category: source.category as CreateWafRuleInput['category'],
        severity: source.severity.toUpperCase() as CreateWafRuleInput['severity'],
        action: source.action,
        priority: source.priority,
        enabled: false,
        ...matchPayload,
      });
      setRules((current) => [created, ...current]);
      toast.success('Rule duplicated', {
        description: 'The copy is disabled until you review it.',
      });
    } catch (failure) {
      toast.error('Rule could not be duplicated', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    } finally {
      setBusyRuleId(null);
    }
  };

  const removeRule = async () => {
    if (!pendingDelete || !organizationId) return;
    try {
      await deleteWafRule(organizationId, pendingDelete.id);
      setRules((current) => current.filter((entry) => entry.id !== pendingDelete.id));
      toast.success('Rule deleted', { description: pendingDelete.name });
      setPendingDelete(null);
    } catch (failure) {
      toast.error('Rule could not be deleted', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    }
  };

  const changePolicyMode = async (policy: ApiPolicy, mode: PolicyMode) => {
    if (!organizationId) return;
    try {
      const updated = await updatePolicy(organizationId, policy.id, { mode });
      setPolicies((current) =>
        current.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
      toast.success(`Policy mode set to ${mode}`, { description: policy.name });
    } catch (failure) {
      toast.error('Policy could not be updated', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    }
  };

  const togglePolicyWaf = async (policy: ApiPolicy, wafEnabled: boolean) => {
    if (!organizationId) return;
    try {
      const updated = await updatePolicy(organizationId, policy.id, { wafEnabled });
      setPolicies((current) =>
        current.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
    } catch (failure) {
      toast.error('Policy could not be updated', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    }
  };

  const addPolicy = async () => {
    if (!organizationId) return;
    setCreatingPolicy(true);
    try {
      const created = await createPolicy(organizationId, {
        name: `Policy ${new Date().toISOString().slice(0, 10)} ${policies.length + 1}`,
        mode: 'MONITOR',
        wafEnabled: false,
      });
      setPolicies((current) => [...current, created]);
      toast.success('Policy created', {
        description: 'It starts in Monitor mode with the WAF disabled.',
      });
    } catch (failure) {
      toast.error('Policy could not be created', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    } finally {
      setCreatingPolicy(false);
    }
  };

  if (!organizationId) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="WAF Management"
          description="Managed and custom rules stored per organization."
        />
        <EmptyState
          icon={ShieldCheck}
          title="Sign in to a workspace"
          description="WAF rules and policies are scoped to an organization. Sign in to load them."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="WAF Management"
        description="Rules stored in the control-plane database. Changes are published to the gateway policy snapshot."
        actions={
          <Button asChild size="sm">
            <Link to="/waf/new">
              <Plus className="h-4 w-4" />
              New custom rule
            </Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total rules"
          value={String(stats.total)}
          icon={ShieldCheck}
          tone="slate"
          hint="Managed + custom"
        />
        <StatCard label="Enabled" value={String(stats.enabled)} icon={Zap} tone="emerald" hint="Evaluated" />
        <StatCard
          label="Managed rules"
          value={String(stats.managed)}
          icon={ShieldCheck}
          tone="sky"
          hint="Maintained rule set"
        />
        <StatCard
          label="Active policies"
          value={String(stats.managedPolicies)}
          icon={ShieldOff}
          tone="rose"
          hint="Enabled policies"
        />
      </div>

      {searchParams.get('site') ? (
        <p className="rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-3.5 py-2 text-[11px] text-sky-200">
          Rules are organization-wide in this build. Website-scoped rules can still be created from the API.
        </p>
      ) : null}

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState title="WAF rules could not be loaded" description={error} onRetry={refresh} />
      ) : (
        <Card>
          <div className="flex flex-col gap-3 border-b border-border/60 p-4 xl:flex-row xl:items-center xl:justify-between">
            <Tabs value={status} onValueChange={(value) => setStatus(value as StatusFilter)}>
              <TabsList>
                <TabsTrigger value="all">All rules</TabsTrigger>
                <TabsTrigger value="enabled">Enabled</TabsTrigger>
                <TabsTrigger value="disabled">Disabled</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search rule name or description…"
                className="w-full sm:w-64"
              />
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="w-full sm:w-44" aria-label="Filter by category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {categories.map((entry) => (
                    <SelectItem key={entry} value={entry}>
                      {entry}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={action} onValueChange={setAction}>
                <SelectTrigger className="w-full sm:w-36" aria-label="Filter by action">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All actions</SelectItem>
                  <SelectItem value="block">Block</SelectItem>
                  <SelectItem value="challenge">Challenge</SelectItem>
                  <SelectItem value="log">Log</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={ShieldCheck}
                title={displayRules.length === 0 ? 'No WAF rules' : 'No rules match these filters'}
                description={
                  displayRules.length === 0
                    ? 'Create a custom rule to start matching traffic at the gateway.'
                    : 'Adjust the status, category or action filters.'
                }
                action={
                  displayRules.length === 0 ? undefined : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSearch('');
                        setStatus('all');
                        setCategory('all');
                        setAction('all');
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
                    <TableHead className="w-14">Enabled</TableHead>
                    <TableHead>Rule</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead className="text-right">Priority</TableHead>
                    <TableHead>Updated</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.pageItems.map((rule) => (
                    <TableRow key={rule.id}>
                      <TableCell>
                        <Switch
                          checked={rule.enabled}
                          disabled={busyRuleId === rule.id}
                          onCheckedChange={(checked) => void toggleRule(rule, checked)}
                          aria-label={`Toggle ${rule.name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => navigate(`/waf/${rule.id}`)}
                          className="flex max-w-[320px] flex-col items-start text-left"
                        >
                          <span className="truncate font-medium text-slate-200 hover:text-primary">
                            {rule.name}
                          </span>
                          <span className="line-clamp-1 text-[11px] text-muted-foreground">
                            {rule.id.slice(0, 8)} · {rule.managed ? 'Managed' : 'Custom'}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{rule.category}</TableCell>
                      <TableCell>
                        <Badge variant={actionVariant[rule.action]} className="capitalize">
                          {rule.action}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <SeverityBadge severity={rule.severity} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-slate-300">
                        {formatNumber(
                          rules.find((entry) => entry.id === rule.id)?.priority ?? 0,
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(rule.updatedAt)}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions for ${rule.name}`}
                            >
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Rule actions</DropdownMenuLabel>
                            <DropdownMenuItem onSelect={() => navigate(`/waf/${rule.id}`)}>
                              <Pencil className="h-3.5 w-3.5" />
                              Edit rule
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={busyRuleId === rule.id}
                              onSelect={() => void duplicate(rule)}
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-rose-300 focus:text-rose-200"
                              onSelect={() => window.setTimeout(() => setPendingDelete(rule), 0)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete rule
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
                label="rules"
              />
            </>
          )}
        </Card>
      )}

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Protection policies</CardTitle>
            <CardDescription>
              A policy controls the gateway mode (Monitor, Simulate, Enforce) and whether the WAF runs.
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => void addPolicy()} disabled={creatingPolicy}>
            <Plus className="h-4 w-4" />
            New policy
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {policies.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={ShieldOff}
                compact
                title="No policies yet"
                description="Create a policy to choose the protection mode the gateway should load."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Policy</TableHead>
                  <TableHead className="w-40">Mode</TableHead>
                  <TableHead className="w-32">WAF</TableHead>
                  <TableHead>Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {policies.map((policy) => (
                  <TableRow key={policy.id}>
                    <TableCell>
                      <span className="block font-medium text-slate-200">{policy.name}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {policy.description || 'No description'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={policy.mode}
                        onValueChange={(value) => void changePolicyMode(policy, value as PolicyMode)}
                      >
                        <SelectTrigger className="h-8 w-32" aria-label={`Mode for ${policy.name}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="MONITOR">Monitor</SelectItem>
                          <SelectItem value="SIMULATE">Simulate</SelectItem>
                          <SelectItem value="ENFORCE">Enforce</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={policy.wafEnabled}
                        onCheckedChange={(checked) => void togglePolicyWaf(policy, checked)}
                        aria-label={`WAF for ${policy.name}`}
                      />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(policy.updatedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete WAF rule?"
        description={
          pendingDelete
            ? `“${pendingDelete.name}” will be removed from the control-plane database and the next gateway snapshot.`
            : ''
        }
        confirmLabel="Delete rule"
        destructive
        onConfirm={() => void removeRule()}
      />
    </div>
  );
}
