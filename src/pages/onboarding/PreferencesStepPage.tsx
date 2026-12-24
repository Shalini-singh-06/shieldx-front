import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Loader2, Mail, Megaphone, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useOnboarding } from '@/onboarding/OnboardingContext';
import { OnboardingShell } from '@/onboarding/OnboardingShell';
import { useStepStatuses } from '@/onboarding/useStepStatuses';
import { resolveNextPath } from '@/onboarding/navigation';
import { messageFromError } from '@/hooks/useApiResource';
import {
  completeOnboardingStep,
  skipOnboardingStep,
  updateOrganization,
} from '@/services/api/organizations';

interface Preference {
  key: 'securityAlerts' | 'productUpdates' | 'weeklyDigest' | 'marketingOptIn';
  title: string;
  description: string;
  icon: typeof Bell;
  recommended?: boolean;
}

const PREFERENCES: Preference[] = [
  {
    key: 'securityAlerts',
    title: 'Critical security alerts',
    description:
      'Email the organization contact when ShieldX detects a high-severity incident or block recommendation.',
    icon: ShieldAlert,
    recommended: true,
  },
  {
    key: 'weeklyDigest',
    title: 'Weekly security digest',
    description:
      'A Monday summary of incidents, coverage changes and open recommendations for this workspace.',
    icon: Bell,
  },
  {
    key: 'productUpdates',
    title: 'Product updates',
    description: 'Occasional notes about new ShieldX protections, integrations and release changes.',
    icon: Megaphone,
  },
  {
    key: 'marketingOptIn',
    title: 'Marketing communications',
    description: 'Security research, webinars and event invitations from the ShieldX team.',
    icon: Mail,
  },
];

export function PreferencesStepPage() {
  const navigate = useNavigate();
  const { organization, refresh } = useOnboarding();
  const statuses = useStepStatuses('preferences');

  const [values, setValues] = useState<Record<Preference['key'], boolean>>(() => ({
    securityAlerts: organization?.securityAlerts ?? true,
    productUpdates: organization?.productUpdates ?? false,
    weeklyDigest: organization?.weeklyDigest ?? false,
    marketingOptIn: organization?.marketingOptIn ?? false,
  }));
  const [saving, setSaving] = useState<'continue' | 'skip' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const advance = async (mode: 'continue' | 'skip') => {
    if (!organization) return;
    setSaving(mode);
    setError(null);
    try {
      await updateOrganization(organization.id, values);
      if (mode === 'skip') {
        await skipOnboardingStep(organization.id, 'preferences');
        toast.message('Preferences skipped', {
          description: 'You can change notification settings later in organization settings.',
        });
      } else {
        await completeOnboardingStep(organization.id, 'preferences');
        toast.success('Preferences saved');
      }
      const next = await refresh();
      if (next) navigate(resolveNextPath(next), { replace: true });
    } catch (failure) {
      setError(messageFromError(failure));
    } finally {
      setSaving(null);
    }
  };

  if (!organization) {
    return null;
  }

  return (
    <OnboardingShell
      currentStep="preferences"
      statuses={statuses}
      eyebrow="Step 6 of 6"
      title="Notification preferences"
      description="Choose how ShieldX keeps your team informed. These are the notification settings already supported by this workspace, and every option can be changed later."
      backTo="/onboarding/team"
      backLabel="Team"
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            onClick={() => void advance('skip')}
            disabled={saving !== null}
          >
            {saving === 'skip' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Skip for now
          </Button>
          <Button
            type="button"
            onClick={() => void advance('continue')}
            disabled={saving !== null}
          >
            {saving === 'continue' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              'Save and finish'
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {PREFERENCES.map((preference) => {
          const Icon = preference.icon;
          return (
            <div
              key={preference.key}
              className="flex items-start justify-between gap-4 rounded-lg border border-border/70 bg-background/40 px-4 py-3.5"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-card/60 text-sky-300/90">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Label htmlFor={`pref-${preference.key}`} className="text-sm text-slate-200">
                      {preference.title}
                    </Label>
                    {preference.recommended ? (
                      <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-emerald-300">
                        Recommended
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                    {preference.description}
                  </p>
                </div>
              </div>
              <Switch
                id={`pref-${preference.key}`}
                checked={values[preference.key]}
                onCheckedChange={(checked) =>
                  setValues((current) => ({ ...current, [preference.key]: checked }))
                }
                aria-label={preference.title}
              />
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-[11px] leading-5 text-muted-foreground">
        All options are optional. Skipping keeps the current defaults and does not block onboarding.
      </p>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
        >
          {error}
        </p>
      ) : null}
    </OnboardingShell>
  );
}
