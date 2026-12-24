import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Loader2, MailX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { verifyEmail } from '@/services/api/auth';
import { AuthLayout } from './AuthLayout';

type Status = 'verifying' | 'verified' | 'error';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [status, setStatus] = useState<Status>(token ? 'verifying' : 'error');
  const [error, setError] = useState<string | null>(
    token ? null : 'This verification link is missing its token.',
  );
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    verifyEmail(token)
      .then(() => setStatus('verified'))
      .catch((failure: unknown) => {
        setStatus('error');
        setError(
          failure instanceof Error
            ? failure.message
            : 'This verification link is invalid or has expired.',
        );
      });
  }, [token]);

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-border/80 bg-card/70 text-emerald-300">
            {status === 'error' ? (
              <MailX className="h-5 w-5" />
            ) : status === 'verified' ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <Loader2 className="h-5 w-5 animate-spin" />
            )}
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">
            {status === 'verifying'
              ? 'Verifying your email'
              : status === 'verified'
                ? 'Email verified'
                : 'Verification failed'}
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {status === 'verifying'
              ? 'Confirming your address with the control API…'
              : status === 'verified'
                ? 'Your account is active. Sign in to create and configure your organisation.'
                : error}
          </p>
        </div>

        {status === 'verified' ? (
          <Button asChild className="h-10 w-full">
            <Link to="/login">
              Continue to sign in
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        ) : status === 'error' ? (
          <Button asChild variant="outline" className="h-10 w-full">
            <Link to="/register">Create another account</Link>
          </Button>
        ) : null}

        <p className="text-center text-xs text-muted-foreground">
          You can close this tab once verification completes.
        </p>
      </div>
    </AuthLayout>
  );
}
