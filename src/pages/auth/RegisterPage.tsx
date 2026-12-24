import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/services/api/client';
import { register, resendVerification, verifyEmail } from '@/services/api/auth';
import { AuthLayout } from './AuthLayout';

interface FormState {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

const emptyForm: FormState = {
  displayName: '',
  email: '',
  password: '',
  confirmPassword: '',
};

function validate(form: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (form.displayName.trim().length < 2) {
    errors.displayName = 'Enter your full name (at least 2 characters).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Enter a valid work email address.';
  }
  if (form.password.length < 12) {
    errors.password = 'Use at least 12 characters.';
  } else if (!/[a-z]/.test(form.password)) {
    errors.password = 'Include a lowercase letter.';
  } else if (!/[A-Z]/.test(form.password)) {
    errors.password = 'Include an uppercase letter.';
  } else if (!/[0-9]/.test(form.password)) {
    errors.password = 'Include a number.';
  }
  if (form.password !== form.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  return errors;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [verification, setVerification] = useState<{
    email: string;
    devToken?: string;
    verifying: boolean;
    verified: boolean;
    error: string | null;
  } | null>(null);

  const passwordStrength = useMemo(() => {
    const value = form.password;
    let score = 0;
    if (value.length >= 12) score += 1;
    if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
    if (/[0-9]/.test(value)) score += 1;
    if (/[^A-Za-z0-9]/.test(value)) score += 1;
    return score;
  }, [form.password]);

  const update = (field: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await register({
        displayName: form.displayName.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });
      setVerification({
        email: result.user.email,
        devToken: result.devToken,
        verifying: false,
        verified: false,
        error: null,
      });
      toast.success('Account created', {
        description: 'Verify your email address to sign in.',
      });
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) {
        setErrors({ email: 'An account with this email already exists. Sign in instead.' });
      } else {
        setSubmitError(
          failure instanceof Error ? failure.message : 'Registration failed. Try again.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async () => {
    if (!verification) return;
    if (!verification.devToken) {
      try {
        const result = await resendVerification(verification.email);
        setVerification((current) =>
          current
            ? {
                ...current,
                devToken: result.devToken,
                error: result.devToken
                  ? null
                  : 'Email delivery is not configured in this environment. Ask an administrator for the verification link.',
              }
            : current,
        );
      } catch (failure) {
        setVerification((current) =>
          current
            ? {
                ...current,
                error: failure instanceof Error ? failure.message : 'Could not resend the email.',
              }
            : current,
        );
      }
      return;
    }
    setVerification((current) => (current ? { ...current, verifying: true, error: null } : current));
    try {
      await verifyEmail(verification.devToken);
      setVerification((current) =>
        current ? { ...current, verifying: false, verified: true } : current,
      );
      toast.success('Email verified', { description: 'Sign in to create your organisation.' });
    } catch (failure) {
      setVerification((current) =>
        current
          ? {
              ...current,
              verifying: false,
              error:
                failure instanceof Error
                  ? failure.message
                  : 'This verification link is invalid or has expired.',
            }
          : current,
      );
    }
  };

  if (verification) {
    return (
      <AuthLayout>
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
              {verification.verified ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <MailCheck className="h-5 w-5" />
              )}
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              {verification.verified ? 'Email verified' : 'Verify your email'}
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">
              {verification.verified
                ? 'Your account is ready. Sign in to create and configure your organisation.'
                : `We created your account for ${verification.email}. Verify the address before signing in.`}
            </p>
          </div>

          {!verification.verified && !verification.devToken ? (
            <div className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3.5 py-3 text-[11px] leading-5 text-amber-200/90">
              Email delivery is not configured for this local deployment. If you do not have a
              verification link, use “Resend” and an administrator can retrieve the development
              token from the control API logs.
            </div>
          ) : null}

          {verification.verified ? (
            <Button
              className="h-10 w-full"
              onClick={() =>
                navigate('/login', { state: { email: verification.email }, replace: true })
              }
            >
              Continue to sign in
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <div className="space-y-3">
              <Button
                className="h-10 w-full"
                onClick={() => void handleVerify()}
                disabled={verification.verifying}
              >
                {verification.verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying…
                  </>
                ) : verification.devToken ? (
                  'Verify email and continue'
                ) : (
                  'Resend verification email'
                )}
              </Button>
              <p className="text-center text-[11px] text-muted-foreground">
                Already verified?{' '}
                <Link to="/login" className="font-medium text-primary hover:underline">
                  Sign in
                </Link>
              </p>
            </div>
          )}

          {verification.error ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {verification.error}
            </p>
          ) : null}
        </div>
      </AuthLayout>
    );
  }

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
          <h2 className="text-2xl font-semibold tracking-tight text-white">Create your account</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Start a secure ShieldX workspace. You will create your organisation in the next step.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="register-name">Full name</Label>
            <Input
              id="register-name"
              autoComplete="name"
              value={form.displayName}
              onChange={(event) => update('displayName', event.target.value)}
              placeholder="Jordan Lee"
              aria-invalid={Boolean(errors.displayName)}
              className="h-10"
            />
            {errors.displayName ? (
              <p className="text-[11px] text-rose-300">{errors.displayName}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-email">Work email</Label>
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => update('email', event.target.value)}
              placeholder="you@company.com"
              aria-invalid={Boolean(errors.email)}
              className="h-10"
            />
            {errors.email ? <p className="text-[11px] text-rose-300">{errors.email}</p> : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-password">Password</Label>
            <div className="relative">
              <Input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.password}
                onChange={(event) => update('password', event.target.value)}
                placeholder="At least 12 characters"
                aria-invalid={Boolean(errors.password)}
                className="h-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition hover:text-slate-200"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <div className="flex gap-1.5" aria-hidden="true">
              {[0, 1, 2, 3].map((index) => (
                <span
                  key={index}
                  className={`h-1 flex-1 rounded-full ${
                    passwordStrength > index
                      ? passwordStrength >= 3
                        ? 'bg-emerald-400'
                        : 'bg-amber-400'
                      : 'bg-muted'
                  }`}
                />
              ))}
            </div>
            {errors.password ? (
              <p className="text-[11px] text-rose-300">{errors.password}</p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Use 12+ characters with upper and lower case letters and a number.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-confirm">Confirm password</Label>
            <Input
              id="register-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={(event) => update('confirmPassword', event.target.value)}
              placeholder="Repeat your password"
              aria-invalid={Boolean(errors.confirmPassword)}
              className="h-10"
            />
            {errors.confirmPassword ? (
              <p className="text-[11px] text-rose-300">{errors.confirmPassword}</p>
            ) : null}
          </div>

          {submitError ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {submitError}
            </p>
          ) : null}

          <Button type="submit" className="h-10 w-full" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating account…
              </>
            ) : (
              <>
                Create account
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>

        <Button asChild variant="ghost" className="w-full">
          <Link to="/login">
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </Button>
      </div>
    </AuthLayout>
  );
}
