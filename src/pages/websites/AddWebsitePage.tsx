import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Globe2,
  Loader2,
  ServerCog,
  ShieldAlert,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import { ApiError } from '@/services/api/client';
import { createOrigin, createWebsite, ENVIRONMENT_OPTIONS, environmentLabel, type ApiEnvironment } from '@/services/api/websites';
import { cn, slugify } from '@/lib/utils';

const steps = [
  { id: 1, title: 'Property', description: 'Domain and origin' },
  { id: 2, title: 'Protection', description: 'Mode and region' },
  { id: 3, title: 'Review', description: 'Confirm onboarding' },
];

const hostnamePattern = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

export function AddWebsitePage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading } = usePermissions();
  const canCreate = can('website:write') && can('origin:write');
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [domain, setDomain] = useState('');
  const [origin, setOrigin] = useState('');
  const [region, setRegion] = useState('US East');
  const [environment, setEnvironment] = useState<ApiEnvironment>('DEVELOPMENT');
  const [mode, setMode] = useState<'monitor' | 'block'>('monitor');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const normalizedDomain = useMemo(
    () => domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
    [domain],
  );
  const normalizedOrigin = useMemo(
    () => origin.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
    [origin],
  );

  const validateStepOne = () => {
    const next: Record<string, string> = {};
    if (!normalizedDomain) {
      next.domain = 'Enter the domain you want to protect.';
    } else if (!hostnamePattern.test(normalizedDomain)) {
      next.domain = 'Use a valid hostname such as portal.example.com.';
    }
    if (!normalizedOrigin) {
      next.origin = 'Enter the origin hostname that serves this property.';
    } else if (!hostnamePattern.test(normalizedOrigin)) {
      next.origin = 'Use a valid origin hostname such as origin.example.com.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleContinue = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step === 1 && !validateStepOne()) return;
    setStep((current) => Math.min(current + 1, 3));
  };

  const useSampleValues = () => {
    setDomain('shop.northwind-labs.com');
    setOrigin('origin.shop.northwind-labs.com');
    setRegion('US East');
    setEnvironment('STAGING');
    setMode('monitor');
    setErrors({});
    toast.info('Values applied', { description: 'Review the wizard before creating the property.' });
  };

  const finish = async () => {
    if (!organizationId) {
      setSubmitError('Sign in to an organization before adding a website.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const website = await createWebsite(organizationId, {
        name: normalizedDomain,
        domain: normalizedDomain,
        protectionMode: mode === 'block' ? 'BLOCK' : 'MONITOR',
        environment,
        region,
      });
      try {
        await createOrigin(organizationId, {
          websiteId: website.id,
          hostname: normalizedOrigin,
          protocol: 'https',
          port: 443,
        });
        toast.success('Website added', {
          description: `${website.domain} and its origin ${normalizedOrigin}:443 were saved.`,
        });
      } catch (originFailure) {
        toast.warning('Website saved without an origin', {
          description:
            originFailure instanceof ApiError
              ? originFailure.message
              : 'The origin could not be created; add it again from the API.',
        });
      }
      navigate('/websites');
    } catch (failure) {
      setSubmitError(
        failure instanceof ApiError
          ? failure.message
          : 'The website could not be created. Check that the control API is running.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Add Website"
        description="A guided, three-step flow that writes the website and its origin to the control-plane database."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/websites">
              <ArrowLeft className="h-4 w-4" />
              Back to websites
            </Link>
          </Button>
        }
      />

      {permissionsLoading ? (
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Checking your access to website onboarding…</p>
          </CardContent>
        </Card>
      ) : !canCreate ? (
        <Card>
          <CardContent className="p-4">
            <EmptyState
              icon={ShieldAlert}
              title="Read-only for your role"
              description="Adding a website requires the website:write and origin:write permissions. Your role can read websites but cannot create new ones."
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/websites">Back to websites</Link>
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Onboarding progress</CardTitle>
            <CardDescription>Step {step} of 3</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4">
              {steps.map((entry, index) => {
                const state = entry.id < step ? 'done' : entry.id === step ? 'current' : 'upcoming';
                return (
                  <li key={entry.id} className="flex items-start gap-3">
                    <span
                      className={cn(
                        'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold',
                        state === 'done'
                          ? 'border-primary/40 bg-primary/15 text-emerald-300'
                          : state === 'current'
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-muted/30 text-muted-foreground',
                      )}
                    >
                      {state === 'done' ? <Check className="h-3.5 w-3.5" /> : entry.id}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={cn(
                          'block text-xs font-medium',
                          state === 'upcoming' ? 'text-muted-foreground' : 'text-slate-200',
                        )}
                      >
                        {entry.title}
                      </span>
                      <span className="block text-[10px] text-muted-foreground">{entry.description}</span>
                    </span>
                    {index < steps.length - 1 ? (
                      <span className="absolute ml-[11px] mt-7 h-6 w-px bg-border" aria-hidden />
                    ) : null}
                  </li>
                );
              })}
            </ol>
            <div className="mt-5 rounded-lg border border-border/60 bg-muted/20 p-3 text-[10px] leading-5 text-muted-foreground">
              The website and origin records are stored; DNS and TLS are not provisioned by this wizard.
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>
                {step === 1 ? 'Property details' : step === 2 ? 'Protection preferences' : 'Review and confirm'}
              </CardTitle>
              <CardDescription>
                {step === 1
                  ? 'Identify the public hostname and the origin that serves it.'
                  : step === 2
                    ? 'Choose how traffic should be evaluated in this workspace.'
                    : 'Confirm the details before adding the property.'}
              </CardDescription>
            </div>
            {step === 1 ? (
              <Button type="button" variant="outline" size="sm" onClick={useSampleValues}>
                <Wand2 className="h-3.5 w-3.5" />
                Use example values
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {step === 1 ? (
              <form onSubmit={handleContinue} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="domain">Domain</Label>
                  <div className="relative">
                    <Globe2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="domain"
                      value={domain}
                      onChange={(event) => setDomain(event.target.value)}
                      placeholder="portal.example.com"
                      className="h-10 pl-9"
                      aria-invalid={Boolean(errors.domain)}
                    />
                  </div>
                  {errors.domain ? <p className="text-[11px] text-rose-300">{errors.domain}</p> : null}
                  <p className="text-[10px] text-muted-foreground">
                    Enter a hostname only. Protocol and path are stripped automatically.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="origin">Origin hostname</Label>
                  <div className="relative">
                    <ServerCog className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="origin"
                      value={origin}
                      onChange={(event) => setOrigin(event.target.value)}
                      placeholder="origin.example.com"
                      className="h-10 pl-9"
                      aria-invalid={Boolean(errors.origin)}
                    />
                  </div>
                  {errors.origin ? <p className="text-[11px] text-rose-300">{errors.origin}</p> : null}
                  <p className="text-[10px] text-muted-foreground">
                    Stored as the upstream for this website. Health checks run from the gateway.
                  </p>
                </div>

                <div className="rounded-lg border border-border/60 bg-muted/20 p-3 text-[11px] leading-5 text-muted-foreground">
                  Internal reference: <span className="font-mono text-slate-300">{slugify(normalizedDomain) || 'pending-domain'}</span>
                </div>

                <div className="flex justify-end">
                  <Button type="submit">
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            ) : null}

            {step === 2 ? (
              <form onSubmit={handleContinue} className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      value: 'monitor' as const,
                      title: 'Monitor',
                      description: 'Record matches without blocking requests until you switch the policy to Enforce.',
                      icon: ShieldCheck,
                    },
                    {
                      value: 'block' as const,
                      title: 'Enforce',
                      description: 'Block matching requests at the gateway once traffic is routed through it.',
                      icon: ShieldCheck,
                    },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setMode(option.value)}
                      className={cn(
                        'rounded-xl border p-4 text-left transition-colors',
                        mode === option.value
                          ? 'border-primary/50 bg-primary/[0.07]'
                          : 'border-border/70 bg-muted/10 hover:border-border',
                      )}
                      aria-pressed={mode === option.value}
                    >
                      <div className="flex items-center justify-between">
                        <option.icon className="h-4 w-4 text-emerald-300" />
                        <span
                          className={cn(
                            'flex h-4 w-4 items-center justify-center rounded-full border',
                            mode === option.value ? 'border-primary bg-primary' : 'border-border',
                          )}
                        >
                          {mode === option.value ? (
                            <Check className="h-3 w-3 text-primary-foreground" />
                          ) : null}
                        </span>
                      </div>
                      <p className="mt-3 text-sm font-medium text-slate-200">{option.title}</p>
                      <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{option.description}</p>
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="region">Edge region</Label>
                  <Select value={region} onValueChange={setRegion}>
                    <SelectTrigger id="region" className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {['US East', 'US West', 'EU West', 'AP Southeast'].map((entry) => (
                        <SelectItem key={entry} value={entry}>
                          {entry}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[10px] text-muted-foreground">
                    Region is stored as a label on the website record.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="environment">Environment</Label>
                  <Select
                    value={environment}
                    onValueChange={(value) => setEnvironment(value as ApiEnvironment)}
                  >
                    <SelectTrigger id="environment" className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ENVIRONMENT_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[10px] text-muted-foreground">
                    Each environment is a separate website record. Production policy changes need
                    approval before they apply.
                  </p>
                </div>

                <div className="flex justify-between">
                  <Button type="button" variant="outline" onClick={() => setStep(1)}>
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                  <Button type="submit">
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            ) : null}

            {step === 3 ? (
              <div className="space-y-5">
                <div className="rounded-xl border border-border/70 bg-muted/10 p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                      <Globe2 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {normalizedDomain || 'example.com'}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {normalizedOrigin || 'origin.example.com'}
                      </p>
                    </div>
                    <Badge variant="muted" className="ml-auto shrink-0">
                      New
                    </Badge>
                  </div>
                  <dl className="mt-4 grid gap-2 sm:grid-cols-2">
                    {[
                      ['Environment', environmentLabel(environment)],
                      ['Region', region],
                      ['Protection mode', mode === 'block' ? 'Enforce' : 'Monitor'],
                      ['TLS', 'Not provisioned'],
                      ['Data source', 'Control API database'],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="flex items-center justify-between rounded-lg border border-border/50 bg-card/60 px-3 py-2 text-[11px]"
                      >
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="text-slate-200">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2.5 text-[11px] leading-5 text-amber-200/90">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  This stores a website and origin record. DNS, certificates and traffic routing still need to
                  be configured separately.
                  {submitError ? (
                    <span className="mt-1 block text-rose-300">{submitError}</span>
                  ) : null}
                </div>

                <div className="flex justify-between">
                  <Button type="button" variant="outline" onClick={() => setStep(2)} disabled={submitting}>
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                  <Button type="button" onClick={finish} disabled={submitting}>
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Adding…
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        Add website
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
      )}
    </div>
  );
}
