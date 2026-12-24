import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Layers,
  Pencil,
  Plus,
  Rocket,
  ShieldCheck,
  ShieldQuestion,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EnvironmentBadge } from '@/components/common/Badges';
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import {
  approvePolicyChange,
  assignPolicy,
  createPolicy,
  fetchPolicies,
  fetchPolicyApprovals,
  fetchPolicyAssignments,
  promotePolicy,
  rejectPolicyChange,
  removePolicyAssignment,
  updatePolicyAssignment,
  validatePolicy,
  type ApiPolicy,
  type ApiPolicyApproval,
  type ApiPolicyAssignment,
  type PolicyApprovalStatus,
  type PolicyMode,
  type PolicyOverrides,
} from '@/services/api/security';
import {
  ENVIRONMENT_OPTIONS,
  fetchWebsites,
  environmentLabel,
  type ApiEnvironment,
  type ApiWebsite,
} from '@/services/api/websites';
import { formatDateTime, formatNumber } from '@/lib/utils';

const MODE_OPTIONS: Array<{ value: PolicyMode; label: string; description: string }> = [
  { value: 'MONITOR', label: 'Monitor', description: 'Observe without blocking' },
  { value: 'SIMULATE', label: 'Simulate', description: 'Evaluate as if enforcing' },
  { value: 'ENFORCE', label: 'Enforce', description: 'Block matching traffic' },
];

function modeVariant(mode: PolicyMode): 'default' | 'info' | 'warning' {
  if (mode === 'ENFORCE') return 'default';
  if (mode === 'SIMULATE') return 'warning';
  return 'info';
}

function ModeBadge({ mode }: { mode: PolicyMode }) {
  const option = MODE_OPTIONS.find((entry) => entry.value === mode);
  return <Badge variant={modeVariant(mode)}>{option?.label ?? mode}</Badge>;
}

function overrideSummary(overrides: unknown): string {
  if (!overrides || typeof overrides !== 'object') return 'None';
  const value = overrides as PolicyOverrides;
  const parts: string[] = [];
  if (value.rateLimit?.enabled) {
    parts.push(
      value.rateLimit.requestsPerMinute
        ? `Rate limit ${value.rateLimit.requestsPerMinute}/min`
        : 'Rate limit',
    );
  }
  if (value.botProtection?.enabled) parts.push('Bot protection');
  if (value.apiProtection?.enabled) parts.push('API protection');
  if (value.ipAllowlist?.length) parts.push(`${value.ipAllowlist.length} allowlisted`);
  if (value.ipBlocklist?.length) parts.push(`${value.ipBlocklist.length} blocklisted`);
  return parts.length > 0 ? parts.join(' · ') : 'None';
}

function parseIpList(value: string): string[] {
  return value
    .split(/[\s,]+/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .slice(0, 100);
}

export function SecurityPoliciesPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading } = usePermissions();
  const canWrite = can('policy:write');
  const canApprove = can('policy:approve');

  const [searchParams] = useSearchParams();
  const initialPromoteFrom = searchParams.get('promoteFrom') as ApiEnvironment | null;

  const [tab, setTab] = useState('policies');
  const [approvalStatus, setApprovalStatus] = useState<PolicyApprovalStatus | 'ALL'>('PENDING');

  const policies = useApiResource(
    organizationId && can('policy:read') ? `${organizationId}:policies` : null,
    (signal) => fetchPolicies(organizationId as string, signal),
  );
  const websites = useApiResource(
    organizationId ? `${organizationId}:policy-websites` : null,
    (signal) => fetchWebsites(organizationId as string, { limit: 200 }, signal),
  );
  const assignments = useApiResource(
    organizationId && can('policy:read') ? `${organizationId}:policy-assignments` : null,
    (signal) => fetchPolicyAssignments(organizationId as string, { limit: 200 }, signal),
  );
  const approvals = useApiResource(
    organizationId && can('policy:read')
      ? `${organizationId}:policy-approvals:${approvalStatus}`
      : null,
    (signal) =>
      fetchPolicyApprovals(
        organizationId as string,
        {
          limit: 200,
          ...(approvalStatus === 'ALL' ? {} : { status: approvalStatus }),
        },
        signal,
      ),
  );

  const refreshAll = useCallback(() => {
    policies.refresh();
    assignments.refresh();
    approvals.refresh();
  }, [policies, assignments, approvals]);

  const siteList: ApiWebsite[] = websites.data?.items ?? [];
  const pendingApprovals = approvals.data?.items ?? [];

  // --------------------------------------------------------------- create
  const [createOpen, setCreateOpen] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    mode: 'MONITOR' as PolicyMode,
    environment: '' as ApiEnvironment | '',
  });

  const submitCreate = async () => {
    if (!organizationId) return;
    setCreateBusy(true);
    try {
      await createPolicy(organizationId, {
        name: createForm.name.trim(),
        description: createForm.description.trim() || undefined,
        mode: createForm.mode,
      });
      toast.success('Policy created', {
        description: `${createForm.name.trim()} is ready to assign to websites.`,
      });
      setCreateOpen(false);
      setCreateForm({ name: '', description: '', mode: 'MONITOR', environment: '' });
      policies.refresh();
    } catch (failure) {
      toast.error('Policy could not be created', { description: messageFromError(failure) });
    } finally {
      setCreateBusy(false);
    }
  };

  // --------------------------------------------------------------- assign
  const [assignTarget, setAssignTarget] = useState<ApiPolicy | null>(null);
  const [assignBusy, setAssignBusy] = useState(false);
  const [assignSelected, setAssignSelected] = useState<string[]>([]);
  const [assignForm, setAssignForm] = useState({
    mode: 'inherit' as 'inherit' | PolicyMode,
    enabled: true,
    rateLimit: false,
    rateLimitRpm: '',
    botProtection: false,
    apiProtection: false,
    allowlist: '',
    blocklist: '',
    note: '',
  });

  const openAssign = (policy: ApiPolicy) => {
    setAssignTarget(policy);
    setAssignSelected([]);
    setAssignForm({
      mode: 'inherit',
      enabled: true,
      rateLimit: false,
      rateLimitRpm: '',
      botProtection: false,
      apiProtection: false,
      allowlist: '',
      blocklist: '',
      note: '',
    });
  };

  const buildOverrides = (): PolicyOverrides => {
    const overrides: PolicyOverrides = {};
    if (assignForm.rateLimit) {
      const rpm = Number(assignForm.rateLimitRpm);
      overrides.rateLimit = {
        enabled: true,
        ...(Number.isFinite(rpm) && rpm > 0 ? { requestsPerMinute: Math.floor(rpm) } : {}),
      };
    }
    if (assignForm.botProtection) overrides.botProtection = { enabled: true };
    if (assignForm.apiProtection) overrides.apiProtection = { enabled: true };
    const allowlist = parseIpList(assignForm.allowlist);
    const blocklist = parseIpList(assignForm.blocklist);
    if (allowlist.length) overrides.ipAllowlist = allowlist;
    if (blocklist.length) overrides.ipBlocklist = blocklist;
    return overrides;
  };

  const submitAssign = async () => {
    if (!organizationId || !assignTarget || assignSelected.length === 0) return;
    setAssignBusy(true);
    let applied = 0;
    let staged = 0;
    let failed = 0;
    try {
      for (const websiteId of assignSelected) {
        try {
          const result = await assignPolicy(organizationId, assignTarget.id, {
            websiteId,
            mode: assignForm.mode === 'inherit' ? null : assignForm.mode,
            enabled: assignForm.enabled,
            overrides: buildOverrides(),
            note: assignForm.note,
          });
          if (result.requiresApproval) staged += 1;
          else applied += 1;
        } catch {
          failed += 1;
        }
      }
      if (applied > 0) {
        toast.success(`Policy applied to ${applied} website${applied === 1 ? '' : 's'}`, {
          description: 'Development and staging assignments apply immediately.',
        });
      }
      if (staged > 0) {
        toast.info(`${staged} production change${staged === 1 ? '' : 's'} awaiting approval`, {
          description: 'An approver with policy:approve must accept it before it applies.',
        });
      }
      if (failed > 0) {
        toast.error(`${failed} assignment${failed === 1 ? '' : 's'} failed`, {
          description: 'Check that the policy is valid and each website still exists.',
        });
      }
      if (failed === 0) setAssignTarget(null);
      refreshAll();
    } finally {
      setAssignBusy(false);
    }
  };

  // ---------------------------------------------------------- edit assignment
  const [editTarget, setEditTarget] = useState<ApiPolicyAssignment | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editForm, setEditForm] = useState({ mode: 'inherit' as 'inherit' | PolicyMode, enabled: true, note: '' });

  const openEdit = (assignment: ApiPolicyAssignment) => {
    setEditTarget(assignment);
    setEditForm({
      mode: assignment.mode ?? 'inherit',
      enabled: assignment.enabled,
      note: '',
    });
  };

  const submitEdit = async () => {
    if (!organizationId || !editTarget) return;
    setEditBusy(true);
    try {
      const result = await updatePolicyAssignment(organizationId, editTarget.id, {
        mode: editForm.mode === 'inherit' ? null : editForm.mode,
        enabled: editForm.enabled,
        note: editForm.note,
      });
      if (result.requiresApproval) {
        toast.info('Production update awaiting approval', {
          description: 'The assignment keeps its current settings until an approver accepts it.',
        });
      } else {
        toast.success('Assignment updated');
      }
      setEditTarget(null);
      refreshAll();
    } catch (failure) {
      toast.error('Assignment could not be updated', {
        description: messageFromError(failure),
      });
    } finally {
      setEditBusy(false);
    }
  };

  const [removeTarget, setRemoveTarget] = useState<ApiPolicyAssignment | null>(null);
  const submitRemove = async () => {
    if (!organizationId || !removeTarget) return;
    try {
      const result = await removePolicyAssignment(organizationId, removeTarget.id);
      if (result.requiresApproval) {
        toast.info('Production removal awaiting approval');
      } else {
        toast.success('Policy unassigned');
      }
      setRemoveTarget(null);
      refreshAll();
    } catch (failure) {
      toast.error('Assignment could not be removed', {
        description: messageFromError(failure),
      });
    }
  };

  // ------------------------------------------------------------- promotion
  const [promoteTarget, setPromoteTarget] = useState<ApiPolicy | null>(null);
  const [promoteBusy, setPromoteBusy] = useState(false);
  const [promoteForm, setPromoteForm] = useState({
    fromEnvironment: 'STAGING' as ApiEnvironment,
    targetWebsiteIds: [] as string[],
    note: '',
  });

  const productionSites = useMemo(
    () => siteList.filter((site) => site.environment === 'PRODUCTION'),
    [siteList],
  );

  const openPromote = (policy: ApiPolicy) => {
    const from =
      policy.environment && policy.environment !== 'PRODUCTION'
        ? policy.environment
        : initialPromoteFrom && initialPromoteFrom !== 'PRODUCTION'
          ? initialPromoteFrom
          : 'STAGING';
    setPromoteTarget(policy);
    setPromoteForm({ fromEnvironment: from, targetWebsiteIds: [], note: '' });
  };

  const submitPromote = async () => {
    if (!organizationId || !promoteTarget || promoteForm.targetWebsiteIds.length === 0) return;
    setPromoteBusy(true);
    try {
      const result = await promotePolicy(organizationId, promoteTarget.id, {
        fromEnvironment: promoteForm.fromEnvironment,
        toEnvironment: 'PRODUCTION',
        targetWebsiteIds: promoteForm.targetWebsiteIds,
        note: promoteForm.note,
      });
      if (result.requiresApproval) {
        toast.info('Promotion staged for approval', {
          description:
            'Promotion into production is never applied directly. An approver must accept it.',
        });
      } else {
        toast.success('Promotion applied');
      }
      setPromoteTarget(null);
      setTab('approvals');
      refreshAll();
    } catch (failure) {
      toast.error('Promotion could not be requested', {
        description: messageFromError(failure),
      });
    } finally {
      setPromoteBusy(false);
    }
  };

  // -------------------------------------------------------------- approvals
  const [decision, setDecision] = useState<{
    approval: ApiPolicyApproval;
    action: 'approve' | 'reject';
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);

  const submitDecision = async () => {
    if (!organizationId || !decision) return;
    setDecisionBusy(true);
    try {
      if (decision.action === 'approve') {
        await approvePolicyChange(organizationId, decision.approval.id, decisionNote);
        toast.success('Change approved and applied');
      } else {
        await rejectPolicyChange(organizationId, decision.approval.id, decisionNote);
        toast.success('Change rejected');
      }
      setDecision(null);
      setDecisionNote('');
      refreshAll();
    } catch (failure) {
      toast.error('Decision could not be recorded', {
        description: messageFromError(failure),
      });
    } finally {
      setDecisionBusy(false);
    }
  };

  // --------------------------------------------------------------- validate
  const [validatingId, setValidatingId] = useState<string | null>(null);
  const runValidate = async (policy: ApiPolicy) => {
    if (!organizationId) return;
    setValidatingId(policy.id);
    try {
      const result = await validatePolicy(organizationId, policy.id);
      if (result.valid) {
        toast.success('Policy is valid', {
          description: `${policy.name} passed validation.`,
        });
      } else {
        const first = result.errors?.[0];
        toast.error('Policy has validation errors', {
          description:
            typeof first === 'string' ? first : first?.message ?? 'Check the policy settings.',
        });
      }
    } catch (failure) {
      toast.error('Validation could not run', { description: messageFromError(failure) });
    } finally {
      setValidatingId(null);
    }
  };

  // ---------------------------------------------------------------- render
  const loading =
    (policies.loading && !policies.data) ||
    (assignments.loading && !assignments.data) ||
    (approvals.loading && !approvals.data);
  const error = policies.error ?? assignments.error ?? approvals.error;

  const policyItems = policies.data?.items ?? [];
  const assignmentItems = assignments.data?.items ?? [];
  const pendingCount = pendingApprovals.filter((item) => item.status === 'PENDING').length;

  if (!organizationId) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Security Policies"
          description="Reusable WAF and traffic policies assigned across websites."
        />
        <EmptyState
          icon={ShieldCheck}
          title="Sign in to a workspace"
          description="Policies are scoped to an organization."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Security Policies"
        description="Create a policy once and assign it to many websites. Every website can run its own mode and overrides; production changes wait for approval."
        actions={
          canWrite ? (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New policy
            </Button>
          ) : (
            <Button size="sm" disabled title="Requires the policy:write permission">
              <Plus className="h-4 w-4" />
              New policy
            </Button>
          )
        }
        meta={<Badge variant="muted">{policyItems.length} policies</Badge>}
      />

      {!permissionsLoading && !can('policy:read') ? (
        <EmptyState
          icon={ShieldQuestion}
          title="Policy access required"
          description="Your role needs the policy:read permission to view policies."
        />
      ) : (
        <DataState loading={loading} error={error} onRetry={refreshAll} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Policies"
              value={formatNumber(policyItems.length)}
              icon={Layers}
              tone="sky"
              hint="Reusable across websites"
            />
            <StatCard
              label="Assignments"
              value={formatNumber(assignmentItems.length)}
              icon={ShieldCheck}
              tone="emerald"
              hint="Live policy-to-website links"
            />
            <StatCard
              label="Awaiting approval"
              value={formatNumber(pendingCount)}
              icon={ClipboardCheck}
              tone={pendingCount > 0 ? 'amber' : 'slate'}
              hint="Production changes are never applied directly"
            />
            <StatCard
              label="Production websites"
              value={formatNumber(productionSites.length)}
              icon={Rocket}
              tone="violet"
              hint="Promotion targets"
            />
          </div>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="policies">Policies</TabsTrigger>
              <TabsTrigger value="assignments">Assignments</TabsTrigger>
              <TabsTrigger value="approvals">
                Approvals{pendingCount > 0 ? ` (${pendingCount})` : ''}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="policies">
              <Card>
                {policyItems.length === 0 ? (
                  <CardContent className="p-4">
                    <EmptyState
                      icon={Layers}
                      title="No policies yet"
                      description="Create a reusable policy, then assign it to one or more websites."
                      action={
                        canWrite ? (
                          <Button size="sm" onClick={() => setCreateOpen(true)}>
                            <Plus className="h-4 w-4" /> New policy
                          </Button>
                        ) : undefined
                      }
                    />
                  </CardContent>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Policy</TableHead>
                        <TableHead>Mode</TableHead>
                        <TableHead>Scope</TableHead>
                        <TableHead>Rules</TableHead>
                        <TableHead>Versions</TableHead>
                        <TableHead>Assigned</TableHead>
                        <TableHead>Updated</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {policyItems.map((policy) => (
                        <TableRow key={policy.id}>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-medium text-slate-200">{policy.name}</span>
                              <span className="max-w-[260px] truncate text-[11px] text-muted-foreground">
                                {policy.description || 'No description'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1">
                              <ModeBadge mode={policy.mode} />
                              {!policy.enabled ? <Badge variant="muted">Disabled</Badge> : null}
                            </div>
                          </TableCell>
                          <TableCell>
                            {policy.environment ? (
                              <EnvironmentBadge environment={policy.environment} />
                            ) : (
                              <Badge variant="muted">All environments</Badge>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {policy._count?.rules ?? 0}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {policy._count?.versions ?? 0}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {policy._count?.assignments ?? 0}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                            {formatDateTime(policy.updatedAt)}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={validatingId === policy.id}
                                onClick={() => void runValidate(policy)}
                              >
                                Validate
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={!canWrite}
                                title={canWrite ? undefined : 'Requires policy:write'}
                                onClick={() => openAssign(policy)}
                              >
                                Assign
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={!canWrite || productionSites.length === 0}
                                title={
                                  productionSites.length === 0
                                    ? 'Add a production website before promoting'
                                    : canWrite
                                      ? undefined
                                      : 'Requires policy:write'
                                }
                                onClick={() => openPromote(policy)}
                              >
                                <Rocket className="h-3.5 w-3.5" />
                                Promote
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="assignments">
              <Card>
                {assignmentItems.length === 0 ? (
                  <CardContent className="p-4">
                    <EmptyState
                      icon={ShieldCheck}
                      title="No policy assignments"
                      description="Assign a policy to a website to start evaluating its traffic."
                    />
                  </CardContent>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Policy</TableHead>
                        <TableHead>Website</TableHead>
                        <TableHead>Environment</TableHead>
                        <TableHead>Mode</TableHead>
                        <TableHead>Overrides</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {assignmentItems.map((assignment) => {
                        const effectiveMode = assignment.mode ?? assignment.policy.mode;
                        return (
                          <TableRow key={assignment.id}>
                            <TableCell className="font-medium text-slate-200">
                              {assignment.policy.name}
                            </TableCell>
                            <TableCell>
                              <Link
                                to={`/websites/${assignment.websiteId}/security`}
                                className="text-xs text-slate-200 hover:text-primary"
                              >
                                {assignment.website.domain}
                              </Link>
                              <p className="text-[10px] text-muted-foreground">
                                {assignment.website.name}
                              </p>
                            </TableCell>
                            <TableCell>
                              <EnvironmentBadge environment={assignment.environment} />
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <ModeBadge mode={effectiveMode} />
                                {assignment.mode ? null : (
                                  <Badge variant="muted">Inherited</Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate text-[11px] text-muted-foreground">
                              {overrideSummary(assignment.overrides)}
                            </TableCell>
                            <TableCell>
                              <Badge variant={assignment.enabled ? 'default' : 'muted'}>
                                {assignment.enabled ? 'Enabled' : 'Disabled'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  size="icon-sm"
                                  variant="ghost"
                                  aria-label="Edit assignment"
                                  disabled={!canWrite}
                                  onClick={() => openEdit(assignment)}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="icon-sm"
                                  variant="ghost"
                                  aria-label="Remove assignment"
                                  disabled={!canWrite}
                                  onClick={() => setRemoveTarget(assignment)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="approvals">
              <Card>
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>Approval queue</CardTitle>
                    <CardDescription>
                      Production assignments, updates and promotions wait here until an authorized
                      approver decides.
                    </CardDescription>
                  </div>
                  <Select
                    value={approvalStatus}
                    onValueChange={(value) =>
                      setApprovalStatus(value as PolicyApprovalStatus | 'ALL')
                    }
                  >
                    <SelectTrigger className="w-[170px]" aria-label="Approval status filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="APPROVED">Approved</SelectItem>
                      <SelectItem value="REJECTED">Rejected</SelectItem>
                      <SelectItem value="ALL">All statuses</SelectItem>
                    </SelectContent>
                  </Select>
                </CardHeader>
                <CardContent className="px-0 pb-0">
                  {pendingApprovals.length === 0 ? (
                    <div className="p-4">
                      <EmptyState
                        icon={CheckCircle2}
                        title="Nothing waiting"
                        description={
                          approvalStatus === 'PENDING'
                            ? 'No production changes are pending approval right now.'
                            : 'No requests match this status filter.'
                        }
                      />
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="pl-5">Change</TableHead>
                          <TableHead>Policy</TableHead>
                          <TableHead>Website</TableHead>
                          <TableHead>Environment</TableHead>
                          <TableHead>Requested</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Decision</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pendingApprovals.map((approval) => (
                          <TableRow key={approval.id}>
                            <TableCell className="pl-5">
                              <span className="text-xs font-medium text-slate-200">
                                {approval.type === 'ASSIGN'
                                  ? 'Assign policy'
                                  : approval.type === 'PROMOTE'
                                    ? 'Promote to production'
                                    : 'Update assignment'}
                              </span>
                              {approval.note ? (
                                <p className="max-w-[220px] truncate text-[10px] text-muted-foreground">
                                  {approval.note}
                                </p>
                              ) : null}
                            </TableCell>
                            <TableCell className="text-xs text-slate-200">
                              {approval.policy.name}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {approval.website?.domain ?? 'Worldwide / multiple'}
                            </TableCell>
                            <TableCell>
                              <EnvironmentBadge environment={approval.environment} />
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                              {formatDateTime(approval.createdAt)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  approval.status === 'PENDING'
                                    ? 'warning'
                                    : approval.status === 'APPROVED'
                                      ? 'default'
                                      : 'destructive'
                                }
                              >
                                {approval.status}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {approval.status === 'PENDING' ? (
                                canApprove ? (
                                  <div className="flex items-center justify-end gap-1">
                                    <Button
                                      size="sm"
                                      onClick={() =>
                                        setDecision({ approval, action: 'approve' })
                                      }
                                    >
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        setDecision({ approval, action: 'reject' })
                                      }
                                    >
                                      Reject
                                    </Button>
                                  </div>
                                ) : (
                                  <span className="block text-right text-[10px] text-muted-foreground">
                                    Requires policy:approve
                                  </span>
                                )
                              ) : (
                                <span className="block text-right text-[10px] text-muted-foreground">
                                  {approval.decidedAt
                                    ? formatDateTime(approval.decidedAt)
                                    : 'Decided'}
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                  <p className="px-5 py-3 text-[10px] leading-4 text-muted-foreground">
                    Approving applies the stored request payload. A requester cannot approve their
                    own production change unless they are the organization owner.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </DataState>
      )}

      {/* Create policy */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New security policy</DialogTitle>
            <DialogDescription>
              Policies bundle WAF and traffic settings. They can be assigned to many websites.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="policy-name">Name</Label>
              <Input
                id="policy-name"
                value={createForm.name}
                maxLength={128}
                placeholder="Baseline WAF policy"
                onChange={(event) =>
                  setCreateForm((current) => ({ ...current, name: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="policy-description">Description</Label>
              <Textarea
                id="policy-description"
                value={createForm.description}
                maxLength={500}
                placeholder="What this policy protects against"
                onChange={(event) =>
                  setCreateForm((current) => ({ ...current, description: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Default mode</Label>
              <Select
                value={createForm.mode}
                onValueChange={(value) =>
                  setCreateForm((current) => ({ ...current, mode: value as PolicyMode }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label} — {option.description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={createBusy || createForm.name.trim().length < 2}
              onClick={() => void submitCreate()}
            >
              {createBusy ? 'Creating…' : 'Create policy'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign policy */}
      <Dialog
        open={Boolean(assignTarget)}
        onOpenChange={(open) => !open && setAssignTarget(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assign “{assignTarget?.name}”</DialogTitle>
            <DialogDescription>
              Select one or more websites. Development and staging apply immediately; production
              requests are staged for approval.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Websites</Label>
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border/60 p-2">
                {siteList.length === 0 ? (
                  <p className="p-2 text-xs text-muted-foreground">No websites found.</p>
                ) : (
                  siteList.map((site) => {
                    const checked = assignSelected.includes(site.id);
                    return (
                      <label
                        key={site.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/30"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(value) =>
                            setAssignSelected((current) =>
                              value
                                ? [...current, site.id]
                                : current.filter((id) => id !== site.id),
                            )
                          }
                        />
                        <span className="min-w-0 flex-1 truncate text-slate-200">
                          {site.domain}
                        </span>
                        <EnvironmentBadge environment={site.environment} />
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Mode for these websites</Label>
                <Select
                  value={assignForm.mode}
                  onValueChange={(value) =>
                    setAssignForm((current) => ({
                      ...current,
                      mode: value as 'inherit' | PolicyMode,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="inherit">Inherit policy mode</SelectItem>
                    {MODE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2">
                <div>
                  <p className="text-xs font-medium text-slate-200">Assignment enabled</p>
                  <p className="text-[10px] text-muted-foreground">Turn off to keep the link idle</p>
                </div>
                <Switch
                  checked={assignForm.enabled}
                  onCheckedChange={(value) =>
                    setAssignForm((current) => ({ ...current, enabled: value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-border/60 p-3">
              <p className="text-xs font-medium text-slate-200">Per-website overrides</p>
              <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>Rate limiting</span>
                <Switch
                  checked={assignForm.rateLimit}
                  onCheckedChange={(value) =>
                    setAssignForm((current) => ({ ...current, rateLimit: value }))
                  }
                />
              </label>
              {assignForm.rateLimit ? (
                <Input
                  type="number"
                  min={1}
                  max={100000}
                  placeholder="Requests per minute (optional)"
                  value={assignForm.rateLimitRpm}
                  onChange={(event) =>
                    setAssignForm((current) => ({
                      ...current,
                      rateLimitRpm: event.target.value,
                    }))
                  }
                />
              ) : null}
              <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>Bot protection</span>
                <Switch
                  checked={assignForm.botProtection}
                  onCheckedChange={(value) =>
                    setAssignForm((current) => ({ ...current, botProtection: value }))
                  }
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>API protection</span>
                <Switch
                  checked={assignForm.apiProtection}
                  onCheckedChange={(value) =>
                    setAssignForm((current) => ({ ...current, apiProtection: value }))
                  }
                />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  placeholder="IP allowlist (comma separated)"
                  value={assignForm.allowlist}
                  onChange={(event) =>
                    setAssignForm((current) => ({ ...current, allowlist: event.target.value }))
                  }
                />
                <Input
                  placeholder="IP blocklist (comma separated)"
                  value={assignForm.blocklist}
                  onChange={(event) =>
                    setAssignForm((current) => ({ ...current, blocklist: event.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assign-note">Note for the approver</Label>
              <Textarea
                id="assign-note"
                maxLength={1000}
                value={assignForm.note}
                placeholder="Why this policy should apply to production"
                onChange={(event) =>
                  setAssignForm((current) => ({ ...current, note: event.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={assignBusy || assignSelected.length === 0}
              onClick={() => void submitAssign()}
            >
              {assignBusy
                ? 'Assigning…'
                : `Assign to ${assignSelected.length || 'selected'} website${
                    assignSelected.length === 1 ? '' : 's'
                  }`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit assignment */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit assignment</DialogTitle>
            <DialogDescription>
              {editTarget
                ? `${editTarget.policy.name} on ${editTarget.website.domain}`
                : undefined}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Mode</Label>
              <Select
                value={editForm.mode}
                onValueChange={(value) =>
                  setEditForm((current) => ({
                    ...current,
                    mode: value as 'inherit' | PolicyMode,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inherit">Inherit policy mode</SelectItem>
                  {MODE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2 text-xs text-muted-foreground">
              <span>Assignment enabled</span>
              <Switch
                checked={editForm.enabled}
                onCheckedChange={(value) =>
                  setEditForm((current) => ({ ...current, enabled: value }))
                }
              />
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="edit-note">Note for the approver</Label>
              <Textarea
                id="edit-note"
                maxLength={1000}
                value={editForm.note}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, note: event.target.value }))
                }
              />
            </div>
            {editTarget?.environment === 'PRODUCTION' ? (
              <p className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-5 text-amber-200/90">
                <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                This assignment is in production, so the change is staged for approval.
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button disabled={editBusy} onClick={() => void submitEdit()}>
              {editBusy ? 'Saving…' : 'Save changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Promote policy */}
      <Dialog
        open={Boolean(promoteTarget)}
        onOpenChange={(open) => !open && setPromoteTarget(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Promote “{promoteTarget?.name}”</DialogTitle>
            <DialogDescription>
              Promotion only runs into production and is always staged for an approver.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>From environment</Label>
              <Select
                value={promoteForm.fromEnvironment}
                onValueChange={(value) =>
                  setPromoteForm((current) => ({
                    ...current,
                    fromEnvironment: value as ApiEnvironment,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ENVIRONMENT_OPTIONS.filter(
                    (option) =>
                      option.value !== 'PRODUCTION' &&
                      (!promoteTarget?.environment ||
                        promoteTarget.environment === option.value),
                  ).map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Production websites</Label>
              {productionSites.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border/60 px-3 py-4 text-center text-[11px] text-muted-foreground">
                  No production websites exist yet. Create one first.
                </p>
              ) : (
                <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border/60 p-2">
                  {productionSites.map((site) => {
                    const checked = promoteForm.targetWebsiteIds.includes(site.id);
                    return (
                      <label
                        key={site.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/30"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(value) =>
                            setPromoteForm((current) => ({
                              ...current,
                              targetWebsiteIds: value
                                ? [...current.targetWebsiteIds, site.id]
                                : current.targetWebsiteIds.filter((id) => id !== site.id),
                            }))
                          }
                        />
                        <span className="min-w-0 flex-1 truncate text-slate-200">
                          {site.domain}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="promote-note">Note for the approver</Label>
              <Textarea
                id="promote-note"
                maxLength={1000}
                value={promoteForm.note}
                onChange={(event) =>
                  setPromoteForm((current) => ({ ...current, note: event.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPromoteTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={promoteBusy || promoteForm.targetWebsiteIds.length === 0}
              onClick={() => void submitPromote()}
            >
              {promoteBusy ? 'Requesting…' : 'Request promotion'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approval decision */}
      <Dialog open={Boolean(decision)} onOpenChange={(open) => !open && setDecision(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {decision?.action === 'approve' ? 'Approve change' : 'Reject change'}
            </DialogTitle>
            <DialogDescription>
              {decision
                ? `${decision.approval.type} · ${decision.approval.policy.name} · ${environmentLabel(
                    decision.approval.environment,
                  )}`
                : undefined}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="decision-note">Decision note</Label>
            <Textarea
              id="decision-note"
              maxLength={1000}
              value={decisionNote}
              placeholder="Optional context stored with the audit record"
              onChange={(event) => setDecisionNote(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecision(null)}>
              Cancel
            </Button>
            <Button
              variant={decision?.action === 'reject' ? 'destructive' : 'default'}
              disabled={decisionBusy}
              onClick={() => void submitDecision()}
            >
              {decisionBusy
                ? 'Saving…'
                : decision?.action === 'approve'
                  ? 'Approve and apply'
                  : 'Reject request'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
        title="Remove policy assignment?"
        description={
          removeTarget
            ? `${removeTarget.policy.name} will no longer apply to ${removeTarget.website.domain}. Production removals require approval.`
            : ''
        }
        confirmLabel="Remove assignment"
        destructive
        onConfirm={() => void submitRemove()}
      />
    </div>
  );
}
