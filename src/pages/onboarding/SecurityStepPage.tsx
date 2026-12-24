import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Check,
  ClipboardCopy,
  KeyRound,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/auth/AuthProvider';
import { useOnboarding } from '@/onboarding/OnboardingContext';
import { OnboardingShell } from '@/onboarding/OnboardingShell';
import { useStepStatuses } from '@/onboarding/useStepStatuses';
import { resolveNextPath } from '@/onboarding/navigation';
import { messageFromError } from '@/hooks/useApiResource';
import { enableMfa, setupMfa } from '@/services/api/auth';
import { switchOrganization } from '@/services/api/organizations';

type Phase = 'setup' | 'recovery' | 'done';

async function copyText(value: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  } catch {
    toast.error('Copy failed', { description: 'Select the value and copy it manually.' });
  }
}

export function SecurityStepPage() {
  const navigate = useNavigate();
  const { user, activeOrganization, organizations, targetOrganizationId, refresh } =
    useOnboarding();
  const { refreshSession } = useAuth();
  const statuses = useStepStatuses('security');

  const [phase, setPhase] = useState<Phase>(user.mfaEnabled ? 'done' : 'setup');
  const [secret, setSecret] = useState('');
  const [otpauthUrl, setOtpauthUrl] = useState('');
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [savedCodes, setSavedCodes] = useState(false);
  const [loadingSecret, setLoadingSecret] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const targetId = targetOrganizationId ?? organizations[0]?.id ?? null;

  useEffect(() => {
    if (user.mfaEnabled || phase !== 'setup' || started.current) return;
    started.current = true;
    setLoadingSecret(true);
    setupMfa()
      .then((result) => {
        setSecret(result.secret);
        setOtpauthUrl(result.otpauthUrl);
      })
      .catch((failure: unknown) => {
        setError(messageFromError(failure));
      })
      .finally(() => setLoadingSecret(false));
  }, [phase, user.mfaEnabled]);

  const finish = async () => {
    if (!targetId) return;
    setSubmitting(true);
    setError(null);
    try {
      if (!activeOrganization) {
        await switchOrganization(targetId);
      }
      const next = await refresh();
      await refreshSession().catch(() => null);
      toast.success('Workspace secured');
      navigate(next ? resolveNextPath(next) : '/onboarding/profile', { replace: true });
    } catch (failure) {
      setError(messageFromError(failure));
    } finally {
      setSubmitting(false);
    }
  };

  const submitCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (code.length !== 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await enableMfa(code);
      setRecoveryCodes(result.recoveryCodes);
      setPhase('recovery');
      toast.success('Multi-factor authentication enabled');
    } catch (failure) {
      setError(messageFromError(failure));
    } finally {
      setSubmitting(false);
    }
  };

  const manualEntry = useMemo(() => {
    if (!otpauthUrl) return '';
    return otpauthUrl;
  }, [otpauthUrl]);

  if (organizations.length === 0) {
    return <Navigate to="/onboarding/organization" replace />;
  }

  return (
    <OnboardingShell
      currentStep="security"
      statuses={statuses}
      eyebrow="Step 3 of 6"
      title="Secure the owner account"
      description="ShieldX requires multi-factor authentication for owners and administrators before the organization dashboard is unlocked."
      backTo="/onboarding/organization"
      backLabel="Organization details"
      footer={
        phase === 'done' ? (
          <>
            <p className="text-[11px] text-emerald-300/90">MFA is already enabled for this account.</p>
            <Button onClick={() => void finish()} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Continue to profile
            </Button>
          </>
        ) : phase === 'recovery' ? (
          <>
            <p className="text-[11px] text-muted-foreground">
              Store the recovery codes before continuing.
            </p>
            <Button onClick={() => void finish()} disabled={!savedCodes || submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Activating…
                </>
              ) : (
                'Continue to profile'
              )}
            </Button>
          </>
        ) : undefined
      }
    >
      {phase === 'setup' ? (
        <form onSubmit={submitCode} className="space-y-5" noValidate>
          <div className="flex items-start gap-3 rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-4 py-3">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
            <p className="text-xs leading-5 text-slate-300">
              Open an authenticator app such as 1Password, Authy or Google Authenticator, then add
              this account using the setup key below.
            </p>
          </div>

          {loadingSecret ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating a setup key…
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-emerald-300/80" />
                  Setup key
                </Label>
                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 overflow-x-auto rounded-lg border border-border/80 bg-background/60 px-3 py-2 font-mono text-xs tracking-wider text-slate-200">
                    {secret || '—'}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Copy setup key"
                    disabled={!secret}
                    onClick={() => void copyText(secret, 'Setup key')}
                  >
                    <ClipboardCopy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>otpauth URL</Label>
                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-border/80 bg-background/60 px-3 py-2 font-mono text-[10px] text-muted-foreground">
                    {manualEntry || '—'}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Copy otpauth URL"
                    disabled={!manualEntry}
                    onClick={() => void copyText(manualEntry, 'otpauth URL')}
                  >
                    <ClipboardCopy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  No QR image is generated in this deployment. Paste the setup key into your
                  authenticator app.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="mfa-code" className="flex items-center gap-1.5">
              <LockKeyhole className="h-3.5 w-3.5 text-violet-300/80" />
              Verification code
            </Label>
            <Input
              id="mfa-code"
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/[^\d]/g, '').slice(0, 6))
              }
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              className="h-11 max-w-[220px] text-center text-lg tracking-[0.5em] tabular-nums"
              aria-invalid={Boolean(error)}
            />
            <p className="text-[11px] text-muted-foreground">
              Enter the current 6-digit code to confirm the authenticator is linked.
            </p>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" disabled={submitting || code.length !== 6 || !secret}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Verifying…
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Enable MFA
              </>
            )}
          </Button>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <Badge variant="default">
              <Check className="h-3 w-3" />
              MFA enabled
            </Badge>
            {activeOrganization ? (
              <Badge variant="muted">{activeOrganization.name}</Badge>
            ) : null}
          </div>

          {phase === 'recovery' && recoveryCodes.length > 0 ? (
            <>
              <div className="rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-4 py-3">
                <p className="text-xs font-medium text-amber-200">Save your recovery codes</p>
                <p className="mt-1 text-[11px] leading-5 text-amber-200/80">
                  Each code can be used once if you lose your authenticator. They are shown only
                  now.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/80 bg-background/60 p-4 font-mono text-xs text-slate-200 sm:grid-cols-3">
                {recoveryCodes.map((recoveryCode) => (
                  <span key={recoveryCode}>{recoveryCode}</span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText(recoveryCodes.join('\n'), 'Recovery codes')}
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Copy codes
                </Button>
              </div>
              <label className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-card/50 px-3 py-3">
                <Checkbox
                  checked={savedCodes}
                  onCheckedChange={(checked) => setSavedCodes(checked === true)}
                  className="mt-0.5"
                />
                <span className="text-xs leading-5 text-slate-300">
                  I have stored these recovery codes in a safe place.
                </span>
              </label>
            </>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </p>
          ) : null}
        </div>
      )}
    </OnboardingShell>
  );
}
