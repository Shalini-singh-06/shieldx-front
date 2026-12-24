import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  OnboardingProgress,
  type OnboardingStepState,
  type OnboardingUiStepKey,
} from './OnboardingProgress';

interface OnboardingShellProps {
  currentStep: OnboardingUiStepKey;
  statuses: Record<OnboardingUiStepKey, OnboardingStepState>;
  title: string;
  description: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  backTo?: string;
  backLabel?: string;
  /** Wider content column for list-heavy steps such as team invitations. */
  wide?: boolean;
}

export function OnboardingShell({
  currentStep,
  statuses,
  title,
  description,
  eyebrow,
  children,
  footer,
  backTo,
  backLabel,
  wide = false,
}: OnboardingShellProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 opacity-[0.28] [background-image:linear-gradient(hsl(215_32%_17%/0.25)_1px,transparent_1px),linear-gradient(90deg,hsl(215_32%_17%/0.25)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_78%)]" />

      <header className="relative z-10 border-b border-border/50">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/onboarding" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-white">ShieldX</span>
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              Secure workspace setup
            </span>
          </Link>
          <span className="text-[11px] text-muted-foreground">Local control plane</span>
        </div>
      </header>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
          <aside className="lg:pt-2">
            <div className="rounded-xl border border-border/70 bg-card/50 p-4 lg:border-0 lg:bg-transparent lg:p-0">
              <div className="mb-4 hidden lg:block">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300/80">
                  Getting started
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Finish these steps to unlock the ShieldX dashboard.
                </p>
              </div>
              <div className="lg:hidden">
                <OnboardingProgress compact currentStep={currentStep} statuses={statuses} />
              </div>
              <div className="hidden lg:block">
                <OnboardingProgress currentStep={currentStep} statuses={statuses} />
              </div>
            </div>
          </aside>

          <main className="min-w-0">
            <div
              className={cn(
                'rounded-2xl border border-border/70 bg-card/70 shadow-panel backdrop-blur-sm',
                wide ? 'max-w-none' : 'max-w-3xl',
              )}
            >
              <div className="border-b border-border/60 px-5 py-5 sm:px-7 sm:py-6">
                {backTo ? (
                  <Link
                    to={backTo}
                    className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-slate-200"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {backLabel ?? 'Back'}
                  </Link>
                ) : null}
                {eyebrow ? (
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300/80">
                    {eyebrow}
                  </p>
                ) : null}
                <h1 className="mt-1 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                  {title}
                </h1>
                <p className="mt-1.5 max-w-2xl text-xs leading-5 text-muted-foreground sm:text-sm sm:leading-6">
                  {description}
                </p>
              </div>

              <div className="px-5 py-5 sm:px-7 sm:py-6">{children}</div>

              {footer ? (
                <div className="flex flex-col-reverse gap-3 border-t border-border/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                  {footer}
                </div>
              ) : null}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
