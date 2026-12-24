import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Globe2,
  ImagePlus,
  Loader2,
  Mail,
  Save,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useOnboarding } from '@/onboarding/OnboardingContext';
import { OnboardingShell } from '@/onboarding/OnboardingShell';
import { useStepStatuses } from '@/onboarding/useStepStatuses';
import { resolveNextPath } from '@/onboarding/navigation';
import { INDUSTRIES, ORGANIZATION_TYPES } from '@/onboarding/constants';
import { messageFromError } from '@/hooks/useApiResource';
import {
  completeOnboardingStep,
  updateOrganization,
  type UpdateOrganizationInput,
} from '@/services/api/organizations';

const MAX_LOGO_BYTES = 300 * 1024;

interface FormState {
  name: string;
  description: string;
  supportEmail: string;
  website: string;
  industry: string;
  logoDataUrl: string;
}

export function ProfileStepPage() {
  const navigate = useNavigate();
  const { organization, refresh } = useOnboarding();
  const statuses = useStepStatuses('profile');
  const fileInput = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormState>(() => ({
    name: organization?.name ?? '',
    description: organization?.description ?? '',
    supportEmail: organization?.supportEmail ?? '',
    website: organization?.website ?? '',
    industry: organization?.industry ?? '',
    logoDataUrl: organization?.logoDataUrl ?? '',
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState<'draft' | 'continue' | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const companyInfo = useMemo(() => {
    const typeLabel =
      ORGANIZATION_TYPES.find((entry) => entry.value === organization?.organizationType)?.label ??
      organization?.organizationType ??
      '—';
    return [
      ['Type', typeLabel],
      ['Company size', organization?.companySize || '—'],
      ['Country', organization?.country || '—'],
      ['Time zone', organization?.timezone || '—'],
    ] as const;
  }, [organization]);

  const update = (field: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleLogo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|gif|svg\+xml)$/i.test(file.type)) {
      setErrors((current) => ({ ...current, logoDataUrl: 'Choose a PNG, JPEG, WEBP, GIF or SVG image.' }));
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setErrors((current) => ({ ...current, logoDataUrl: 'Logo must be smaller than 300 KB.' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      update('logoDataUrl', typeof reader.result === 'string' ? reader.result : '');
      setErrors((current) => {
        const next = { ...current };
        delete next.logoDataUrl;
        return next;
      });
    };
    reader.onerror = () => {
      setErrors((current) => ({ ...current, logoDataUrl: 'The image could not be read.' }));
    };
    reader.readAsDataURL(file);
  };

  const validate = () => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.name.trim().length < 2) next.name = 'Enter your organization name.';
    if (form.description.trim().length < 10) {
      next.description = 'Add a description of at least 10 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.supportEmail.trim())) {
      next.supportEmail = 'Enter a valid contact email.';
    }
    if (!form.industry) next.industry = 'Select an industry.';
    if (form.website.trim() && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(form.website.trim())) {
      next.website = 'Enter a full URL starting with http:// or https://.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (mode: 'draft' | 'continue') => {
    if (!organization) return;
    setSubmitError(null);
    if (mode === 'continue' && !validate()) {
      toast.error('Complete the required profile fields');
      return;
    }

    const payload: UpdateOrganizationInput = {
      name: form.name.trim(),
      description: form.description.trim(),
      supportEmail: form.supportEmail.trim(),
      website: form.website.trim(),
      industry: form.industry,
      logoDataUrl: form.logoDataUrl,
    };

    setSaving(mode);
    try {
      await updateOrganization(organization.id, payload);
      if (mode === 'draft') {
        toast.success('Profile saved', {
          description: 'Your progress is stored and will be here when you return.',
        });
        await refresh();
        return;
      }
      await completeOnboardingStep(organization.id, 'profile');
      const next = await refresh();
      toast.success('Profile completed');
      if (next) navigate(resolveNextPath(next), { replace: true });
    } catch (failure) {
      setSubmitError(messageFromError(failure));
    } finally {
      setSaving(null);
    }
  };

  if (!organization) {
    return null;
  }

  return (
    <OnboardingShell
      currentStep="profile"
      statuses={statuses}
      eyebrow="Step 4 of 6"
      title="Organization profile"
      description="Add the details teammates and customers see. Save a draft at any time and resume later."
      backTo="/onboarding/security"
      backLabel="Security"
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            onClick={() => void persist('draft')}
            disabled={saving !== null}
          >
            {saving === 'draft' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save draft
          </Button>
          <Button
            type="button"
            onClick={() => void persist('continue')}
            disabled={saving !== null}
          >
            {saving === 'continue' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              'Save and continue'
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-[120px_minmax(0,1fr)] sm:items-start">
          <div className="space-y-2">
            <Label>Logo</Label>
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border border-border/80 bg-background/60">
              {form.logoDataUrl ? (
                <img
                  src={form.logoDataUrl}
                  alt="Organization logo preview"
                  className="h-full w-full object-contain"
                />
              ) : (
                <Building2 className="h-7 w-7 text-muted-foreground/60" />
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label className="block">Optional logo</Label>
            <p className="text-[11px] leading-5 text-muted-foreground">
              PNG, JPEG, WEBP, GIF or SVG up to 300 KB. Stored with your organization record.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                className="hidden"
                onChange={handleLogo}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInput.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Upload logo
              </Button>
              {form.logoDataUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => update('logoDataUrl', '')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </Button>
              ) : null}
            </div>
            {errors.logoDataUrl ? (
              <p className="text-[11px] text-rose-300">{errors.logoDataUrl}</p>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="profile-name">Organization name</Label>
          <Input
            id="profile-name"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            className="h-10"
            aria-invalid={Boolean(errors.name)}
          />
          {errors.name ? <p className="text-[11px] text-rose-300">{errors.name}</p> : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="profile-description">Description</Label>
          <Textarea
            id="profile-description"
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            placeholder="What your organization does and what you protect with ShieldX."
            rows={4}
            maxLength={1000}
            aria-invalid={Boolean(errors.description)}
          />
          <div className="flex items-center justify-between">
            {errors.description ? (
              <p className="text-[11px] text-rose-300">{errors.description}</p>
            ) : (
              <p className="text-[11px] text-muted-foreground">At least 10 characters.</p>
            )}
            <span className="text-[10px] text-muted-foreground">{form.description.length}/1000</span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="profile-email" className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-sky-300/80" />
              Contact email
            </Label>
            <Input
              id="profile-email"
              type="email"
              value={form.supportEmail}
              onChange={(event) => update('supportEmail', event.target.value)}
              placeholder="security@company.com"
              className="h-10"
              aria-invalid={Boolean(errors.supportEmail)}
            />
            {errors.supportEmail ? (
              <p className="text-[11px] text-rose-300">{errors.supportEmail}</p>
            ) : (
              <p className="text-[11px] text-muted-foreground">Used for security notices.</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="profile-website" className="flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5 text-sky-300/80" />
              Website <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="profile-website"
              value={form.website}
              onChange={(event) => update('website', event.target.value)}
              placeholder="https://company.com"
              className="h-10"
              aria-invalid={Boolean(errors.website)}
            />
            {errors.website ? (
              <p className="text-[11px] text-rose-300">{errors.website}</p>
            ) : null}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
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
        </div>

        <div className="rounded-lg border border-border/70 bg-background/40 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Company information
          </p>
          <dl className="mt-2 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
            {companyInfo.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 sm:justify-start sm:gap-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-slate-200">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {submitError ? (
          <p
            role="alert"
            className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
          >
            {submitError}
          </p>
        ) : null}
      </div>
    </OnboardingShell>
  );
}
