import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from './AuthLayout';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!email.includes('@') || email.trim().length < 3) {
      setError('Enter the email address associated with your workspace.');
      return;
    }
    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
    }, 700);
  };

  return (
    <AuthLayout>
      <div className="space-y-6">
        {submitted ? (
          <div className="space-y-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight text-white">Request received</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                A reset flow would begin for <span className="font-medium text-slate-300">{email}</span>.
                Email delivery is not configured, so no email is sent and no password is changed.
              </p>
            </div>
            <div className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3.5 py-3 text-[11px] leading-5 text-amber-200/90">
              Local notice: password reset delivery, token validation and identity-provider handoff are
              intentionally not wired in Phase 2.
            </div>
            <div className="space-y-2">
              <Button asChild className="h-10 w-full">
                <Link to="/login">
                  <ArrowLeft className="h-4 w-4" />
                  Return to sign in
                </Link>
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setSubmitted(false);
                  setEmail('');
                }}
              >
                Request another reset
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-border/80 bg-card/70 text-sky-300">
                <Mail className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-white">Reset your password</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                Enter your work email address and we will start a password reset flow for the
                workspace.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="reset-email">Work email</Label>
                <Input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  className="h-10"
                  aria-invalid={Boolean(error)}
                />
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
                    Submitting…
                  </>
                ) : (
                  'Send reset request'
                )}
              </Button>
            </form>

            <Button asChild variant="ghost" className="w-full">
              <Link to="/login">
                <ArrowLeft className="h-4 w-4" />
                Back to sign in
              </Link>
            </Button>

            <p className="text-center text-[11px] leading-5 text-muted-foreground">
              Email delivery is not configured in this local deployment, so no reset email is sent.
            </p>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
