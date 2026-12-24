import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/auth/AuthProvider';
import { AuthLayout } from './AuthLayout';

const CODE_LENGTH = 6;

export function LoginPage() {
  const { signIn, verifyMfa } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/overview';
  const prefillEmail = (location.state as { email?: string } | null)?.email ?? '';

  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Password step completes either straight into a session or into an MFA
  // challenge, where the control API has set a short-lived challenge cookie.
  const [step, setStep] = useState<'password' | 'mfa'>('password');
  const [code, setCode] = useState('');

  const complete = (
    session: { name: string; organizationId?: string; onboardingCompleted?: boolean },
    mfaSetupRequired = false,
  ) => {
    const needsOnboarding = !session.organizationId || session.onboardingCompleted === false;
    toast.success(`Welcome back, ${session.name.split(' ')[0]}`, {
      description: needsOnboarding
        ? 'Signed in. Continue setting up your ShieldX workspace.'
        : mfaSetupRequired
          ? 'Signed in. Enrol an authenticator app from your profile to secure this account.'
          : 'Signed in to the local control plane. Data is tenant-scoped server data.',
    });
    const target = needsOnboarding ? '/onboarding' : from.startsWith('/login') ? '/overview' : from;
    navigate(target, { replace: true });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!email.includes('@') || email.trim().length < 3) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Enter your password (at least 6 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signIn(email.trim(), password);
      if (result.status === 'mfa_required') {
        setCode('');
        setStep('mfa');
        toast.info('Enter the 6-digit code from your authenticator app.');
        return;
      }
      complete(result.session, result.mfaSetupRequired);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Sign in failed. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const normalized = code.replace(/\s+/g, '');
    if (normalized.length !== CODE_LENGTH || !/^\d+$/.test(normalized)) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await verifyMfa(normalized);
      complete(session);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'That code did not work. Check your authenticator app and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const backToPassword = () => {
    setStep('password');
    setCode('');
    setError(null);
  };

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="mb-4 flex items-center gap-2 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-white">ShieldX</span>
          </div>
          {step === 'password' ? (
            <>
              <h2 className="text-2xl font-semibold tracking-tight text-white">Sign in to ShieldX</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                Sign in with the account registered on this local control plane.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-semibold tracking-tight text-white">Two-factor verification</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                Enter the 6-digit code from the authenticator app registered to{' '}
                <span className="font-medium text-slate-200">{email.trim()}</span>.
              </p>
            </>
          )}
        </div>

        {step === 'password' ? (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Work email</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
                aria-invalid={Boolean(error) && !email.includes('@')}
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password">Password</Label>
                <Link to="/forgot-password" className="text-[11px] font-medium text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  aria-invalid={Boolean(error) && password.length < 6}
                  className="h-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground/60">
                Local session
              </span>
            </div>

            {error ? (
              <p role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {error}
              </p>
            ) : null}

            <Button type="submit" className="h-10 w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="login-mfa-code">Authentication code</Label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="login-mfa-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={CODE_LENGTH}
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/[^\d]/g, '').slice(0, CODE_LENGTH))}
                  placeholder="123456"
                  aria-invalid={Boolean(error)}
                  className="h-11 pl-10 text-center text-lg tracking-[0.5em] tabular-nums"
                />
              </div>
              <p className="text-[11px] leading-5 text-muted-foreground">
                Recovery codes work here too. The challenge expires quickly, so enter the current code.
              </p>
            </div>

            {error ? (
              <p role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {error}
              </p>
            ) : null}

            <Button type="submit" className="h-10 w-full" disabled={submitting || code.length !== CODE_LENGTH}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying…
                </>
              ) : (
                <>
                  Verify and continue
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>

            <Button type="button" variant="ghost" className="h-9 w-full" onClick={backToPassword} disabled={submitting}>
              <ArrowLeft className="h-4 w-4" />
              Use a different account
            </Button>
          </form>
        )}

        {step === 'password' ? (
          <p className="text-center text-xs text-muted-foreground">
            New to ShieldX?{' '}
            <Link to="/register" className="font-medium text-primary hover:underline">
              Create an account
            </Link>
          </p>
        ) : null}

        <p className="text-center text-[11px] leading-5 text-muted-foreground">
          ShieldX local control plane · live tenant data only.
        </p>
      </div>
    </AuthLayout>
  );
}
