import { useMemo, useRef, useState } from 'react';
import {
  BrainCircuit,
  Check,
  CornerDownLeft,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { useAuth } from '@/auth/AuthProvider';
import { messageFromError, useApiResource } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import {
  approveAiRecommendation,
  askAiAnalyst,
  fetchAiOverview,
  fetchAiRecommendations,
  rejectAiRecommendation,
  validateAiRecommendation,
  type AiOverview,
  type AiRecommendation,
} from '@/services/api/ai';
import { formatNumber } from '@/lib/utils';

interface Message {
  id: string;
  role: 'user' | 'analyst' | 'system';
  text: string;
}

interface AiPageData {
  overview: AiOverview;
  pending: AiRecommendation[];
}

const suggestions = [
  'Summarise the last 7 days of recorded traffic',
  'Which websites are most targeted?',
  'What open incidents need attention?',
  'How is WAF coverage configured?',
  'Which API endpoints are missing controls?',
];

const welcomeMessage =
  'Ask about stored security events and incidents in this organization. Answers cite the evidence supplied to the analysis service, remain advisory, and never change policy without policy validation and human approval.';

export function AiSecurityAnalystPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading, error: permissionsError, refresh: refreshPermissions } =
    usePermissions();
  const canRead = can('ai:read');
  const canWrite = can('ai:write');
  const canApprove = can('ai:approve');

  const resource = useApiResource<AiPageData>(
    organizationId && canRead ? `${organizationId}:ai` : null,
    async (signal) => {
      const [overview, pending] = await Promise.all([
        fetchAiOverview(organizationId as string, signal),
        fetchAiRecommendations(organizationId as string, 'PENDING_APPROVAL', signal),
      ]);
      return { overview, pending: pending.items };
    },
  );

  const overview = resource.data?.overview ?? null;
  const recommendations = useMemo(
    () => resource.data?.pending ?? [],
    [resource.data],
  );

  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', role: 'analyst', text: welcomeMessage },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const counter = useRef(0);

  const nextId = (prefix: string) => {
    counter.current += 1;
    return `${prefix}-${counter.current}`;
  };

  const ask = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || thinking || !organizationId) return;
    if (!canWrite) {
      toast.error('Analysis is not permitted', {
        description: 'Running an AI analysis requires the ai:write permission.',
      });
      return;
    }
    setMessages((current) => [...current, { id: nextId('user'), role: 'user', text: trimmed }]);
    setInput('');
    setThinking(true);
    try {
      const analysis = await askAiAnalyst(organizationId, { question: trimmed });
      const answer =
        analysis.status === 'INSUFFICIENT_EVIDENCE'
          ? [
              'Insufficient evidence was available to answer that question.',
              ...analysis.missingEvidence.map((item) => `• Missing: ${item}`),
              'No conclusion was invented.',
            ].join('\n')
          : [
              analysis.answer ?? analysis.summary,
              `Confidence ${(analysis.confidence * 100).toFixed(0)}% · ${analysis.provider} · ${
                analysis.simulated ? 'simulated provider' : 'external provider'
              }.`,
              'AI output is advisory and cannot change policy without policy validation and human approval.',
            ].join('\n\n');
      setMessages((current) => [...current, { id: nextId('analyst'), role: 'analyst', text: answer }]);
      resource.refresh();
    } catch (error) {
      toast.error('Analysis failed', { description: messageFromError(error) });
      setMessages((current) => [
        ...current,
        {
          id: nextId('system'),
          role: 'system',
          text: `The analysis request did not complete: ${messageFromError(error)}`,
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const review = async (
    recommendation: AiRecommendation,
    decision: 'validate' | 'approve' | 'reject',
  ) => {
    if (!organizationId) return;
    setReviewing(recommendation.id);
    try {
      if (decision === 'validate') {
        await validateAiRecommendation(organizationId, recommendation.id);
        toast.success('Recommendation validated', { description: recommendation.title });
      } else {
        await (decision === 'approve'
          ? approveAiRecommendation(organizationId, recommendation.id)
          : rejectAiRecommendation(organizationId, recommendation.id));
        toast.success(decision === 'approve' ? 'Recommendation approved' : 'Recommendation rejected', {
          description: 'Approval records a human decision only; no policy is applied automatically.',
        });
      }
      resource.refresh();
    } catch (error) {
      toast.error('Recommendation review failed', { description: messageFromError(error) });
    } finally {
      setReviewing(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI Security Analyst"
        description="Ask about stored security events and incidents. Answers cite supplied evidence, remain advisory, and never change policy without human approval."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMessages([{ id: 'welcome', role: 'analyst', text: welcomeMessage }])}
          >
            <RotateCcw className="h-4 w-4" />
            Clear conversation
          </Button>
        }
      />

      {permissionsLoading ? (
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Checking your access to the AI analyst…</p>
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
              icon={BrainCircuit}
              title="AI analyst hidden for your role"
              description="Reading AI analyses requires the ai:read permission."
            />
          </CardContent>
        </Card>
      ) : (
        <DataState
          loading={resource.loading && !resource.data}
          error={resource.error}
          onRetry={resource.refresh}
        >
          <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
            <Card className="flex min-h-[560px] flex-col">
              <CardHeader className="flex-row items-center justify-between border-b border-border/60">
                <CardTitle className="flex items-center gap-2">
                  <BrainCircuit className="h-4 w-4 text-violet-300" />
                  Analyst conversation
                </CardTitle>
                <Badge variant="default">Advisory only</Badge>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4 p-4">
                <div className="flex-1 space-y-4 overflow-y-auto scrollbar-thin">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={
                        message.role === 'user'
                          ? 'flex justify-end gap-2'
                          : 'flex items-start gap-2.5'
                      }
                    >
                      {message.role !== 'user' ? (
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-violet-400/25 bg-violet-400/10 text-violet-300">
                          <BrainCircuit className="h-4 w-4" />
                        </span>
                      ) : null}
                      <div
                        className={
                          message.role === 'user'
                            ? 'max-w-[85%] rounded-xl rounded-tr-sm bg-primary px-3.5 py-2.5 text-xs leading-5 text-primary-foreground'
                            : message.role === 'system'
                              ? 'max-w-[85%] whitespace-pre-line rounded-xl rounded-tl-sm border border-rose-400/25 bg-rose-400/[0.06] px-3.5 py-2.5 text-xs leading-5 text-rose-200'
                              : 'max-w-[85%] whitespace-pre-line rounded-xl rounded-tl-sm border border-border/70 bg-muted/25 px-3.5 py-2.5 text-xs leading-5 text-slate-300'
                        }
                      >
                        {message.text}
                      </div>
                      {message.role === 'user' ? (
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40 text-muted-foreground">
                          <UserRound className="h-4 w-4" />
                        </span>
                      ) : null}
                    </div>
                  ))}
                  {thinking ? (
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Requesting validated analysis…
                    </div>
                  ) : null}
                </div>

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void ask(input);
                  }}
                  className="flex items-end gap-2 border-t border-border/60 pt-3"
                >
                  <textarea
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        void ask(input);
                      }
                    }}
                    rows={2}
                    placeholder={
                      canWrite
                        ? 'Ask about stored incidents, events or recent attacks…'
                        : 'Running analyses requires the ai:write permission'
                    }
                    aria-label="Ask the security analyst"
                    disabled={!canWrite}
                    className="min-h-[44px] flex-1 resize-none rounded-lg border border-border/80 bg-card/60 px-3 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-primary/40 focus:outline-none focus:ring-2 focus:ring-ring/25 disabled:opacity-60"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!canWrite || !input.trim() || thinking}
                    className="h-10"
                  >
                    Ask
                    <CornerDownLeft className="h-3.5 w-3.5" />
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Usage snapshot</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-2">
                  {[
                    ['Analyses', String(overview?.analyses ?? 0)],
                    [
                      'Tokens',
                      formatNumber((overview?.inputTokens ?? 0) + (overview?.outputTokens ?? 0)),
                    ],
                    ['Pending reviews', String(overview?.pendingRecommendations ?? 0)],
                    ['Provider', overview?.service?.provider ?? 'not available'],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
                      <p className="truncate font-mono text-sm text-slate-200">{value}</p>
                      <p className="text-[10px] text-muted-foreground">{label}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                    Pending recommendations
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {recommendations.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">
                      No recommendations are awaiting review.
                    </p>
                  ) : (
                    recommendations.slice(0, 4).map((recommendation) => (
                      <div
                        key={recommendation.id}
                        className="space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-medium leading-4 text-slate-200">
                            {recommendation.title}
                          </p>
                          <Badge
                            variant={recommendation.policyValidated ? 'default' : 'destructive'}
                          >
                            {recommendation.policyValidated ? 'Validated' : 'Blocked'}
                          </Badge>
                        </div>
                        <p className="text-[10px] leading-4 text-muted-foreground">
                          {recommendation.action} · {recommendation.priority} priority ·{' '}
                          {(recommendation.confidence * 100).toFixed(0)}% confidence
                        </p>
                        {recommendation.policyIssues.length > 0 ? (
                          <p className="text-[10px] leading-4 text-rose-300">
                            {recommendation.policyIssues[0]}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-[10px]"
                            disabled={!canWrite || reviewing === recommendation.id}
                            onClick={() => void review(recommendation, 'validate')}
                          >
                            <ShieldCheck className="h-3 w-3" />
                            Validate
                          </Button>
                          <Button
                            size="sm"
                            className="h-7 px-2 text-[10px]"
                            disabled={
                              !canApprove ||
                              reviewing === recommendation.id ||
                              !recommendation.policyValidated
                            }
                            onClick={() => void review(recommendation, 'approve')}
                            title={canApprove ? undefined : 'Requires the ai:approve permission'}
                          >
                            <Check className="h-3 w-3" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-[10px]"
                            disabled={!canApprove || reviewing === recommendation.id}
                            onClick={() => void review(recommendation, 'reject')}
                            title={canApprove ? undefined : 'Requires the ai:approve permission'}
                          >
                            <X className="h-3 w-3" />
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    Suggested questions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1.5">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void ask(suggestion)}
                      disabled={!canWrite}
                      className="w-full rounded-lg border border-border/60 bg-muted/20 px-2.5 py-2 text-left text-[11px] leading-5 text-slate-300 transition-colors hover:border-primary/30 hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {suggestion}
                    </button>
                  ))}
                </CardContent>
              </Card>

              <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-[11px] leading-5 text-amber-200/90">
                <p className="font-medium text-amber-200">Advisory analyst</p>
                <p className="mt-1">
                  Findings are evidence-bound and advisory. Approval records a human decision only;
                  no gateway policy or rule is applied automatically.
                </p>
              </div>
            </div>
          </div>
        </DataState>
      )}
    </div>
  );
}
