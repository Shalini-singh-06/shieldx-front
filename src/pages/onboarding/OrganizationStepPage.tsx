import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Globe2, Loader2, MapPin, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/auth/AuthProvider';
import { useOnboarding } from '@/onboarding/OnboardingContext';
import { OnboardingShell } from '@/onboarding/OnboardingShell';
import { useStepStatuses } from '@/onboarding/useStepStatuses';
import { resolveNextPath } from '@/onboarding/navigation';
import {
  COMPANY_SIZES,
  COUNTRIES,
  INDUSTRIES,
  ORGANIZATION_TYPES,
  supportedTimezones,
} from '@/onboarding/constants';
import { messageFromError } from '@/hooks/useApiResource';
import {
  createOrganization,
  updateOrganization,
  type CreateOrganizationInput,
} from '@/services/api/organizations';

interface FormState {
  name: string;
  organizationType: string;
  companySize: string;
  industry: string;
  country: string;
  timezone: string;
  website: string;
}

function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function OrganizationStepPage() {
  const navigate = useNavigate();
  const { organization, activeOrganization, refresh } = useOnboarding();
  const { refreshSession } = useAuth();
  const statuses = useStepStatuses('organization');
  const timezones = useMemo(() => supportedTimezones(), []);
  const editing = Boolean(activeOrganization && organization);

  const [form, setForm] = useState<FormState>(() => ({
    name: organization?.name ?? '',
    organizationType: organization?.organizationType ?? '',
    companySize: organization?.companySize ?? '',
    industry: organization?.industry ?? '',
    country: organization?.country ?? '',
    timezone: organization?.timezone ?? browserTimezone(),
    website: organization?.website ?? '',
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const update = (field: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const validate = () => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.name.trim().length < 2) next.name = 'Enter your organization name.';
    if (!form.organizationType) next.organizationType = 'Select an organization type.';
    if (!form.companySize) next.companySize = 'Select a company size.';
    if (!form.industry) next.industry = 'Select an industry.';
    if (!form.country) next.country = 'Select a country.';
    if (!form.timezone) next.timezone = 'Select a time zone.';
    if (form.website.trim() && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(form.website.trim())) {
      next.website = 'Enter a full URL starting with http:// or https://.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    if (!validate()) {
      toast.error('Check the highlighted fields');
      return;
    }

    const payload: CreateOrganizationInput = {
      name: form.name.trim(),
      organizationType: form.organizationType,
      companySize: form.companySize,
      industry: form.industry,
      country: form.country,
      timezone: form.timezone,
      website: form.website.trim(),
    };

    setSaving(true);
    try {
      if (editing && activeOrganization) {
        await updateOrganization(activeOrganization.id, payload);
        toast.success('Organization details updated');
      } else {
        const created = await createOrganization(payload);
        toast.success('Organization created', {
          description: `${created.organization.name} is ready. Secure the owner account next.`,
        });
      }
      const next = await refresh();
      await refreshSession().catch(() => null);
      if (next) {
        navigate(resolveNextPath(next), { replace: true });
      } else {
        navigate('/onboarding/security', { replace: true });
      }
    } catch (failure) {
      setSubmitError(messageFromError(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingShell
      currentStep="organization"
      statuses={statuses}
      eyebrow="Step 2 of 6"
      title={editing ? 'Organization details' : 'Create your organization'}
      description="This information scopes your tenant and appears across the ShieldX dashboard. You can refine it later in organization settings."
      footer={
        <>
          <p className="text-[11px] text-muted-foreground">
            All fields except the website are required.
          </p>
          <Button type="submit" form="organization-step" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : editing ? (
              'Save and continue'
            ) : (
              'Create organization'
            )}
          </Button>
        </>
      }
    >
      <form id="organization-step" onSubmit={submit} className="space-y-5" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="org-name" className="flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-emerald-300/80" />
            Organization name
          </Label>
          <Input
            id="org-name"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="Acme Security"
            aria-invalid={Boolean(errors.name)}
            className="h-10"
          />
          {errors.name ? <p className="text-[11px] text-rose-300">{errors.name}</p> : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Organization type</Label>
            <Select
              value={form.organizationType}
              onValueChange={(value) => update('organizationType', value)}
            >
              <SelectTrigger aria-invalid={Boolean(errors.organizationType)}>
                <SelectValue placeholder="Select a type" />
              </SelectTrigger>
              <SelectContent>
                {ORGANIZATION_TYPES.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.organizationType ? (
              <p className="text-[11px] text-rose-300">{errors.organizationType}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label>Company size</Label>
            <Select value={form.companySize} onValueChange={(value) => update('companySize', value)}>
              <SelectTrigger aria-invalid={Boolean(errors.companySize)}>
                <SelectValue placeholder="Select team size" />
              </SelectTrigger>
              <SelectContent>
                {COMPANY_SIZES.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option} employees
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.companySize ? (
              <p className="text-[11px] text-rose-300">{errors.companySize}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label>Industry</Label>
            <Select value={form.industry} onValueChange={(value) => update('industry', value)}>
              <SelectTrigger aria-invalid={Boolean(errors.industry)}>
                <SelectValue placeholder="Select an industry" />
              </SelectTrigger>
              <SelectContent>
                {INDUSTRIES.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.industry ? (
              <p className="text-[11px] text-rose-300">{errors.industry}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-sky-300/80" />
              Country
            </Label>
            <Select value={form.country} onValueChange={(value) => update('country', value)}>
              <SelectTrigger aria-invalid={Boolean(errors.country)}>
                <SelectValue placeholder="Select a country" />
              </SelectTrigger>
              <SelectContent>
                {COUNTRIES.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.country ? (
              <p className="text-[11px] text-rose-300">{errors.country}</p>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="flex items-center gap-1.5">
            <Timer className="h-3.5 w-3.5 text-violet-300/80" />
            Time zone
          </Label>
          <Select value={form.timezone} onValueChange={(value) => update('timezone', value)}>
            <SelectTrigger aria-invalid={Boolean(errors.timezone)}>
              <SelectValue placeholder="Select a time zone" />
            </SelectTrigger>
            <SelectContent>
              {timezones.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.timezone ? (
            <p className="text-[11px] text-rose-300">{errors.timezone}</p>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              Used for reports, digests and incident timelines.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="org-website" className="flex items-center gap-1.5">
            <Globe2 className="h-3.5 w-3.5 text-sky-300/80" />
            Website <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="org-website"
            value={form.website}
            onChange={(event) => update('website', event.target.value)}
            placeholder="https://acme.example"
            inputMode="url"
            aria-invalid={Boolean(errors.website)}
            className="h-10"
          />
          {errors.website ? (
            <p className="text-[11px] text-rose-300">{errors.website}</p>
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
      </form>
    </OnboardingShell>
  );
}
