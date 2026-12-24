import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  FlaskConical,
  Loader2,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { useAuth } from '@/auth/AuthProvider';
import { ApiError } from '@/services/api/client';
import {
  createWafRule,
  fetchWafRule,
  testWafRule,
  updateWafRule,
  type ApiWafAction,
  type ApiWafCategory,
  type ApiWafCondition,
  type ApiWafRule,
  type ApiWafSeverity,
  type CreateWafRuleInput,
} from '@/services/api/security';
import { cn } from '@/lib/utils';

const categoryOptions: { value: ApiWafCategory; label: string }[] = [
  { value: 'sqli', label: 'SQL Injection' },
  { value: 'xss', label: 'Cross-Site Scripting' },
  { value: 'path_traversal', label: 'Path Traversal' },
  { value: 'command_injection', label: 'Command Injection' },
  { value: 'lfi', label: 'Local File Inclusion' },
  { value: 'rfi', label: 'Remote File Inclusion' },
  { value: 'protocol_anomaly', label: 'Protocol Anomaly' },
  { value: 'suspicious', label: 'Suspicious Traffic' },
  { value: 'custom', label: 'Custom' },
];

const severityOptions: ApiWafSeverity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'];

const actionOptions: { value: ApiWafAction; label: string }[] = [
  { value: 'BLOCK', label: 'Block' },
  { value: 'CHALLENGE', label: 'Challenge' },
  { value: 'LOG', label: 'Log only' },
];

interface TestOutcome {
  wouldBlock?: boolean;
  blocked?: boolean;
  mode?: string;
  engineError?: string;
  detections?: Array<{ ruleKey?: string; name?: string; severity?: string; action?: string; message?: string }>;
}

function readConditions(rule: ApiWafRule | null): ApiWafCondition[] {
  if (!rule || !Array.isArray(rule.conditions)) return [];
  return (rule.conditions as unknown[])
    .map((entry) => entry as Partial<ApiWafCondition>)
    .filter((entry) => typeof entry.variable === 'string' && entry.variable.length > 0)
    .map((entry) => ({
      variable: entry.variable ?? '',
      operator: entry.operator ?? '',
      pattern: entry.pattern ?? '',
    }));
}

export function WafRuleEditorPage() {
  const { ruleId = 'new' } = useParams();
  const isNew = ruleId === 'new';
  const navigate = useNavigate();
  const { session } = useAuth();
  const organizationId = session?.organizationId;

  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [existing, setExisting] = useState<ApiWafRule | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ApiWafCategory>('custom');
  const [action, setAction] = useState<ApiWafAction>('BLOCK');
  const [severity, setSeverity] = useState<ApiWafSeverity>('MEDIUM');
  const [pattern, setPattern] = useState('');
  const [priority, setPriority] = useState(100);
  const [enabled, setEnabled] = useState(false);
  const [conditions, setConditions] = useState<ApiWafCondition[]>([]);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testOutcome, setTestOutcome] = useState<TestOutcome | null>(null);
  const [testRequest, setTestRequest] = useState({ method: 'GET', uri: '/', clientIp: '127.0.0.1' });

  useEffect(() => {
    if (isNew) {
      setLoading(false);
      return;
    }
    if (!organizationId) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setLoadError(null);
      setNotFound(false);
      try {
        const rule = await fetchWafRule(organizationId, ruleId, controller.signal);
        setExisting(rule);
        setName(rule.name);
        setDescription(rule.description);
        setCategory((categoryOptions.some((entry) => entry.value === rule.category)
          ? rule.category
          : 'custom') as ApiWafCategory);
        setAction(rule.action);
        setSeverity(rule.severity.toUpperCase() as ApiWafSeverity);
        setPattern(rule.pattern);
        setPriority(rule.priority);
        setEnabled(rule.enabled);
        setConditions(readConditions(rule));
      } catch (failure) {
        if (failure instanceof DOMException && failure.name === 'AbortError') return;
        if (failure instanceof ApiError && failure.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(
            failure instanceof ApiError
              ? failure.message
              : 'The WAF rule could not be loaded from the control API.',
          );
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [isNew, organizationId, ruleId]);

  const checklist = useMemo(
    () => [
      { label: 'Rule name is descriptive', done: name.trim().length >= 2 },
      {
        label: 'Expression or conditions present',
        done: pattern.trim().length > 0 || conditions.length > 0,
      },
      { label: 'Severity selected', done: Boolean(severity) },
      { label: 'Action selected', done: Boolean(action) },
    ],
    [name, pattern, conditions.length, severity, action],
  );

  const validate = () => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Use a descriptive name of at least 2 characters.';
    if (!pattern.trim() && conditions.length === 0) {
      next.pattern = 'Enter an expression or keep at least one structured condition.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const buildPayload = (): CreateWafRuleInput => {
    // The API derives conditions from `pattern` when conditions are omitted.
    // If the operator edits the expression we must not also send the stale
    // structured conditions, otherwise the old pattern keeps winning.
    const patternChanged = !existing || pattern.trim() !== existing.pattern;
    return {
      name: name.trim(),
      description: description.trim(),
      category,
      severity,
      action,
      priority,
      enabled,
      ...(pattern.trim() ? { pattern: pattern.trim() } : {}),
      ...(!patternChanged && conditions.length > 0 ? { conditions } : {}),
    };
  };

  const save = async () => {
    if (!validate()) {
      toast.error('Rule needs attention', {
        description: 'Resolve the highlighted fields before saving.',
      });
      return;
    }
    if (!organizationId) {
      toast.error('Sign in to a workspace first');
      return;
    }
    setSaving(true);
    try {
      if (isNew) {
        const created = await createWafRule(organizationId, buildPayload());
        toast.success('WAF rule created', {
          description: `${created.name} was saved to the control-plane database.`,
        });
      } else {
        await updateWafRule(organizationId, ruleId, buildPayload());
        toast.success('WAF rule updated', {
          description: `${name.trim()} was saved to the control-plane database.`,
        });
      }
      navigate('/waf');
    } catch (failure) {
      toast.error(isNew ? 'Rule could not be created' : 'Rule could not be updated', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    if (!validate()) return;
    if (!organizationId) {
      toast.error('Sign in to a workspace first');
      return;
    }
    setTesting(true);
    setTestOutcome(null);
    try {
      const result = await testWafRule(organizationId, {
        mode: 'SIMULATE',
        rule: buildPayload(),
        request: {
          method: testRequest.method.trim() || 'GET',
          uri: testRequest.uri.trim() || '/',
          clientIp: testRequest.clientIp.trim() || '127.0.0.1',
        },
      });
      setTestOutcome(result as TestOutcome);
      toast.success('Draft rule evaluated by the gateway', {
        description: 'Simulate mode only reports the outcome; no request is blocked.',
      });
    } catch (failure) {
      toast.error('Rule test failed', {
        description:
          failure instanceof ApiError ? failure.message : 'The gateway test endpoint is unreachable.',
      });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader title="WAF Rule Editor" description="Loading the rule from the control API." />
        <PageSkeleton />
      </div>
    );
  }

  if (!organizationId) {
    return (
      <div className="space-y-5">
        <PageHeader title="WAF Rule Editor" description="Rules are stored per organization." />
        <EmptyState
          icon={ShieldAlert}
          title="Sign in to a workspace"
          description="Sign in to load and edit WAF rules."
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-5">
        <PageHeader title="WAF Rule Editor" description="The rule could not be loaded." />
        <ErrorState title="WAF rule could not be loaded" description={loadError} />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Rule not found"
          description="This rule does not exist in the active organization."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link to="/waf">
                <ArrowLeft className="h-4 w-4" />
                Back to WAF
              </Link>
            </Button>
          }
        />
        <EmptyState
          icon={ShieldAlert}
          title="Unknown rule identifier"
          description={`No WAF rule matches “${ruleId}”. It may have been deleted.`}
          action={
            <Button asChild>
              <Link to="/waf">Browse rules</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={isNew ? 'New WAF rule' : 'WAF Rule Editor'}
        description={
          isNew
            ? 'Create a custom detection rule stored in the control-plane database.'
            : `Editing ${existing?.managed ? 'a managed' : 'a custom'} rule. Saving publishes it in the next gateway snapshot.`
        }
        meta={
          isNew ? (
            <Badge variant="violet">Draft</Badge>
          ) : (
            <Badge variant={existing?.managed ? 'info' : 'violet'}>
              {existing?.managed ? 'Managed' : 'Custom'}
            </Badge>
          )
        }
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/waf">
                <ArrowLeft className="h-4 w-4" />
                Cancel
              </Link>
            </Button>
            <Button size="sm" onClick={() => void save()} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? 'Saving…' : 'Save rule'}
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Rule definition</CardTitle>
              <CardDescription>Name, classification and evaluation expression.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="rule-name">Rule name</Label>
                  <Input
                    id="rule-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Challenge unauthenticated checkout mutations"
                    aria-invalid={Boolean(errors.name)}
                  />
                  {errors.name ? <p className="text-[11px] text-rose-300">{errors.name}</p> : null}
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="rule-description">Description</Label>
                  <Textarea
                    id="rule-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Explain what the rule detects and why it exists."
                    rows={3}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="rule-category">Category</Label>
                  <Select
                    value={category}
                    onValueChange={(value) => setCategory(value as ApiWafCategory)}
                  >
                    <SelectTrigger id="rule-category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categoryOptions.map((entry) => (
                        <SelectItem key={entry.value} value={entry.value}>
                          {entry.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rule-action">Action</Label>
                  <Select value={action} onValueChange={(value) => setAction(value as ApiWafAction)}>
                    <SelectTrigger id="rule-action">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {actionOptions.map((entry) => (
                        <SelectItem key={entry.value} value={entry.value}>
                          {entry.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rule-severity">Severity</Label>
                  <Select
                    value={severity}
                    onValueChange={(value) => setSeverity(value as ApiWafSeverity)}
                  >
                    <SelectTrigger id="rule-severity">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {severityOptions.map((entry) => (
                        <SelectItem key={entry} value={entry} className="capitalize">
                          {entry.toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rule-priority">Priority</Label>
                  <Input
                    id="rule-priority"
                    type="number"
                    min={0}
                    max={100000}
                    value={priority}
                    onChange={(event) => setPriority(Number(event.target.value) || 0)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rule-expression">Expression</Label>
                <Textarea
                  id="rule-expression"
                  value={pattern}
                  onChange={(event) => setPattern(event.target.value)}
                  placeholder="union select"
                  rows={4}
                  className="font-mono text-xs"
                  aria-invalid={Boolean(errors.pattern)}
                />
                {errors.pattern ? (
                  <p className="text-[11px] text-rose-300">{errors.pattern}</p>
                ) : (
                  <p className="text-[10px] text-muted-foreground">
                    Stored as the rule pattern and evaluated by the gateway WAF engine.
                  </p>
                )}
              </div>

              {conditions.length > 0 ? (
                <div className="space-y-2 rounded-lg border border-border/60 bg-muted/10 p-3">
                  <p className="text-[11px] font-medium text-slate-200">
                    Structured conditions ({conditions.length})
                  </p>
                  <ul className="space-y-1">
                    {conditions.map((condition, index) => (
                      <li key={`${condition.variable}-${index}`} className="font-mono text-[10px] text-muted-foreground">
                        {condition.variable} {condition.operator} {condition.pattern}
                      </li>
                    ))}
                  </ul>
                  <p className="text-[10px] text-muted-foreground">
                    These are evaluated alongside the expression and were created with the rule.
                  </p>
                </div>
              ) : null}

              <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5">
                <div>
                  <p className="text-xs font-medium text-slate-200">Rule enabled</p>
                  <p className="text-[10px] text-muted-foreground">
                    Disabled rules are retained but not evaluated.
                  </p>
                </div>
                <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Rule enabled" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Gateway evaluation</CardTitle>
              <CardDescription>
                Sends the draft rule to the gateway WAF test endpoint in Simulate mode. No traffic is
                blocked.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="test-method">Method</Label>
                  <Input
                    id="test-method"
                    value={testRequest.method}
                    onChange={(event) =>
                      setTestRequest((current) => ({ ...current, method: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="test-uri">URI</Label>
                  <Input
                    id="test-uri"
                    value={testRequest.uri}
                    onChange={(event) =>
                      setTestRequest((current) => ({ ...current, uri: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="test-ip">Client IP</Label>
                  <Input
                    id="test-ip"
                    value={testRequest.clientIp}
                    onChange={(event) =>
                      setTestRequest((current) => ({ ...current, clientIp: event.target.value }))
                    }
                  />
                </div>
              </div>
              <Button type="button" variant="secondary" onClick={() => void test()} disabled={testing}>
                {testing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FlaskConical className="h-4 w-4" />
                )}
                {testing ? 'Evaluating…' : 'Test rule'}
              </Button>
              {testOutcome ? (
                <div className="space-y-2 rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-3 py-2.5 text-[11px] leading-5 text-sky-200">
                  <p>
                    Mode {testOutcome.mode ?? 'SIMULATE'} · would block:{' '}
                    <span className="font-semibold">
                      {String(testOutcome.wouldBlock ?? false)}
                    </span>{' '}
                    · blocked: <span className="font-semibold">{String(testOutcome.blocked ?? false)}</span>
                  </p>
                  {testOutcome.engineError ? (
                    <p className="text-rose-300">Engine error: {testOutcome.engineError}</p>
                  ) : null}
                  {testOutcome.detections && testOutcome.detections.length > 0 ? (
                    <ul className="space-y-1">
                      {testOutcome.detections.map((detection, index) => (
                        <li key={`${detection.ruleKey ?? detection.name ?? index}`}>
                          {detection.name ?? detection.ruleKey} · {detection.severity} ·{' '}
                          {detection.action}
                          {detection.message ? ` · ${detection.message}` : ''}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>No detections for this test request.</p>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  The gateway response (detections and block decision) appears here.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Readiness checklist</CardTitle>
              <CardDescription>Validated before saving</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5">
                {checklist.map((item) => (
                  <li key={item.label} className="flex items-center gap-2 text-xs">
                    <span
                      className={cn(
                        'flex h-4 w-4 items-center justify-center rounded-full border',
                        item.done
                          ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-300'
                          : 'border-border bg-muted/30 text-muted-foreground',
                      )}
                    >
                      {item.done ? <Check className="h-2.5 w-2.5" /> : null}
                    </span>
                    <span className={item.done ? 'text-slate-300' : 'text-muted-foreground'}>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-muted-foreground" />
                Rule reference
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-[11px]">
                {[
                  ['category', 'Detection family stored on the rule'],
                  ['severity', 'INFO · LOW · MEDIUM · HIGH · CRITICAL'],
                  ['action', 'BLOCK · CHALLENGE · LOG'],
                  ['priority', 'Lower numbers are evaluated first'],
                  ['enabled', 'Disabled rules are skipped by the gateway'],
                ].map(([field, meaning]) => (
                  <div key={field} className="flex items-start justify-between gap-3">
                    <dt className="font-mono text-slate-300">{field}</dt>
                    <dd className="text-right text-muted-foreground">{meaning}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>

          <div className="rounded-xl border border-sky-400/20 bg-sky-400/[0.06] p-3 text-[11px] leading-5 text-sky-200/90">
            Rules are stored in the control-plane database and published to the gateway policy
            snapshot. The test button runs the real gateway WAF engine in Simulate mode.
          </div>
        </div>
      </div>
    </div>
  );
}
