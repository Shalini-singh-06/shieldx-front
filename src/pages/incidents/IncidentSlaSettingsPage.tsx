import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Clock, Loader2, RefreshCw, RotateCcw, Save, ShieldCheck, Timer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import {
  fetchSlaPolicies,
  updateSlaPolicies,
  type ApiIncidentPriority,
  type ApiSlaPolicy,
} from '@/services/api/incidents';
import { INCIDENT_PRIORITY_OPTIONS, formatDuration } from '@/lib/incidents';

const PRIORITIES: ApiIncidentPriority[] = ['P1', 'P2', 'P3', 'P4'];

const DEFAULTS: Record<ApiIncidentPriority, { ackMinutes: number; resolveMinutes: number }> = {
  P1: { ackMinutes: 15, resolveMinutes: 240 },
  P2: { ackMinutes: 30, resolveMinutes: 480 },
  P3: { ackMinutes: 240, resolveMinutes: 1440 },
  P4: { ackMinutes: 1440, resolveMinutes: 4320 },
};

interface DraftPolicy {
  priority: ApiIncidentPriority;
  ackMinutes: number;
  resolveMinutes: number;
  enabled: boolean;
}

function toDraft(policies: ApiSlaPolicy[]): DraftPolicy[] {
  return PRIORITIES.map((priority) => {
    const policy = policies.find((item) => item.priority === priority);
    return {
      priority,
      ackMinutes: policy?.ackMinutes ?? DEFAULTS[priority].ackMinutes,
      resolveMinutes: policy?.resolveMinutes ?? DEFAULTS[priority].resolveMinutes,
      enabled: policy?.enabled ?? true,
    };
  });
}

export function IncidentSlaSettingsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can } = usePermissions();
  const canConfigure = can('incident:sla:configure');

  const resource = useApiResource<ApiSlaPolicy[]>(
    organizationId ? `${organizationId}:incident-sla-policies` : null,
    (signal) => fetchSlaPolicies(organizationId as string, signal),
  );

  const [draft, setDraft] = useState<DraftPolicy[]>([]);
  const [saving, setSaving] = useState(false);
  const [pendingReset, setPendingReset] = useState(false);

  useEffect(() => {
    if (resource.data) setDraft(toDraft(resource.data));
  }, [resource.data]);

  const invalid = useMemo(
    () => draft.some((policy) => policy.ackMinutes > policy.resolveMinutes),
    [draft],
  );

  const dirty = useMemo(() => {
    if (!resource.data) return false;
    const original = toDraft(resource.data);
    return draft.some((policy, index) => {
      const base = original[index];
      return (
        policy.ackMinutes !== base.ackMinutes ||
        policy.resolveMinutes !== base.resolveMinutes ||
        policy.enabled !== base.enabled
      );
    });
  }, [draft, resource.data]);

  const update = (priority: ApiIncidentPriority, patch: Partial<DraftPolicy>) => {
    setDraft((current) =>
      current.map((policy) => (policy.priority === priority ? { ...policy, ...patch } : policy)),
    );
  };

  const save = async () => {
    if (!organizationId) return;
    if (invalid) {
      toast.error('Acknowledgement target cannot exceed the resolution target');
      return;
    }
    setSaving(true);
    try {
      await updateSlaPolicies(organizationId, draft);
      toast.success('SLA targets saved', {
        description: 'Active incidents adopt the new targets; resolved history is unchanged.',
      });
      resource.refresh();
    } catch (failure) {
      toast.error('SLA targets could not be saved', { description: messageFromError(failure) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" className="-ml-2 w-fit" asChild>
        <Link to="/incidents">
          <ArrowLeft className="h-4 w-4" />
          All incidents
        </Link>
      </Button>

      <PageHeader
        title="Incident SLA Settings"
        description="Configure acknowledgement and resolution targets per priority. Targets are measured from the moment the incident was detected."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={resource.refresh}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            {canConfigure ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={saving}
                  onClick={() => setPendingReset(true)}
                >
                  <RotateCcw className="h-4 w-4" />
                  Restore defaults
                </Button>
                <Button size="sm" disabled={saving || invalid || !dirty} onClick={() => void save()}>
                  {saving ? <Loader2 className="animate-spin" /> : <Save className="h-4 w-4" />}
                  Save targets
                </Button>
              </>
            ) : null}
          </>
        }
      />

      {!canConfigure ? (
        <Card>
          <CardContent className="flex items-center gap-2 p-4 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4" />
            You can view SLA targets. Changing them requires the incident:sla:configure permission.
          </CardContent>
        </Card>
      ) : null}

      <DataState
        loading={resource.loading && !resource.data}
        error={resource.error}
        onRetry={resource.refresh}
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Targets by priority</CardTitle>
              <CardDescription>
                Acknowledgement must be less than or equal to resolution. Disabling a priority
                removes its SLA clock without deleting the configuration.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border/60 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="pb-2 pr-3">Priority</th>
                      <th className="pb-2 pr-3">Acknowledge (minutes)</th>
                      <th className="pb-2 pr-3">Resolve (minutes)</th>
                      <th className="pb-2 pr-3">Preview</th>
                      <th className="pb-2 text-right">Enabled</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.map((policy) => {
                      const label =
                        INCIDENT_PRIORITY_OPTIONS.find((option) => option.value === policy.priority)
                          ?.label ?? policy.priority;
                      const conflict = policy.ackMinutes > policy.resolveMinutes;
                      return (
                        <tr key={policy.priority} className="border-b border-border/40">
                          <td className="py-3 pr-3">
                            <p className="font-medium text-slate-200">{policy.priority}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {label.split('— ')[1] ?? label}
                            </p>
                          </td>
                          <td className="py-3 pr-3">
                            <Input
                              type="number"
                              min={1}
                              max={525600}
                              className="h-8 w-28"
                              value={policy.ackMinutes}
                              disabled={!canConfigure || saving}
                              onChange={(event) =>
                                update(policy.priority, {
                                  ackMinutes: Math.max(1, Number(event.target.value) || 1),
                                })
                              }
                            />
                          </td>
                          <td className="py-3 pr-3">
                            <Input
                              type="number"
                              min={1}
                              max={525600}
                              className={conflict ? 'h-8 w-28 border-rose-400/60' : 'h-8 w-28'}
                              value={policy.resolveMinutes}
                              disabled={!canConfigure || saving}
                              onChange={(event) =>
                                update(policy.priority, {
                                  resolveMinutes: Math.max(1, Number(event.target.value) || 1),
                                })
                              }
                            />
                          </td>
                          <td className="py-3 pr-3 text-[10px] text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Ack {formatDuration(policy.ackMinutes * 60_000)}
                            </span>
                            <span className="flex items-center gap-1">
                              <Timer className="h-3 w-3" />
                              Resolve {formatDuration(policy.resolveMinutes * 60_000)}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-emerald-500"
                              checked={policy.enabled}
                              disabled={!canConfigure || saving}
                              onChange={(event) =>
                                update(policy.priority, { enabled: event.target.checked })
                              }
                              aria-label={`Enable SLA for ${policy.priority}`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {invalid ? (
                <p className="mt-3 text-xs text-rose-300">
                  Acknowledgement target cannot exceed the resolution target for any priority.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>How the clock works</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-[11px] leading-5 text-muted-foreground">
                <p>
                  <span className="text-slate-300">Elapsed time</span> runs from detection until
                  resolution. It is the time shown on incident detail pages.
                </p>
                <p>
                  <span className="text-slate-300">Acknowledged</span> is recorded once, the first
                  time the incident leaves New. Later status changes do not reset it.
                </p>
                <p>
                  <span className="text-slate-300">Paused time</span> accumulates while resolved or
                  after a reopen. Reopening extends the resolution target by the time spent paused.
                </p>
                <p>
                  <span className="text-slate-300">Reassignment</span> never resets the SLA clock or
                  the acknowledgement measurement.
                </p>
                <p>
                  <span className="text-slate-300">Notifications</span> fire when an incident
                  approaches or breaches its acknowledgement or resolution target.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Current configuration</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {(resource.data ?? []).map((policy) => (
                  <Badge key={policy.priority} variant={policy.enabled ? 'outline' : 'muted'}>
                    {policy.priority} · ack {formatDuration(policy.ackMinutes * 60_000)} · resolve{' '}
                    {formatDuration(policy.resolveMinutes * 60_000)}
                    {policy.source === 'DEFAULT' ? ' · default' : ''}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </DataState>

      <ConfirmDialog
        open={pendingReset}
        onOpenChange={setPendingReset}
        title="Restore default SLA targets"
        description="This replaces the targets below with the documented defaults. Nothing is saved until you press Save targets."
        confirmLabel="Restore defaults"
        onConfirm={() => {
          setDraft(
            PRIORITIES.map((priority) => ({
              priority,
              ackMinutes: DEFAULTS[priority].ackMinutes,
              resolveMinutes: DEFAULTS[priority].resolveMinutes,
              enabled: true,
            })),
          );
        }}
      />
    </div>
  );
}
