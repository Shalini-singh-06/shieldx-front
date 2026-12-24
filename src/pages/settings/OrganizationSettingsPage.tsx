import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Building2,
  CheckCircle2,
  Globe2,
  ImagePlus,
  ListChecks,
  Lock,
  Mail,
  Save,
  ShieldAlert,
  Timer,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import { fetchOrganization, updateOrganization } from '@/services/api/organizations';
import {
  COMPANY_SIZES,
  COUNTRIES,
  INDUSTRIES,
  ONBOARDING_STEP_LABELS,
  ORGANIZATION_TYPES,
  supportedTimezones,
} from '@/onboarding/constants';
import { formatDate, formatDateTime } from '@/lib/utils';

const MAX_LOGO_BYTES = 300 * 1024;

interface SettingsForm {
  name: string;
  slug: string;
  organizationType: string;
  companySize: string;
  country: string;
  timezone: string;
  industry: string;
  website: string;
  supportEmail: string;
  description: string;
  logoDataUrl: string;
}

interface PreferenceForm {
  securityAlerts: boolean;
  productUpdates: boolean;
  weeklyDigest: boolean;
  marketingOptIn: boolean;
}

const EMPTY_FORM: SettingsForm = {
  name: '',
  slug: '',
  organizationType: '',
  companySize: '',
  country: '',
  timezone: '',
  industry: '',
  website: '',
  supportEmail: '',
  description: '',
  logoDataUrl: '',
};

const EMPTY_PREFS: PreferenceForm = {
  securityAlerts: true,
  productUpdates: false,
  weeklyDigest: false,
  marketingOptIn: false,
};

const PREFERENCE_FIELDS: Array<{
  key: keyof PreferenceForm;
  title: string;
  description: string;
}> = [
  {
    key: 'securityAlerts',
    title: 'Critical security alerts',
    description: 'Email the contact address when ShieldX detects a high-severity incident.',
  },
  {
    key: 'weeklyDigest',
    title: 'Weekly security digest',
    description: 'A weekly summary of incidents, coverage and open recommendations.',
  },
  {
    key: 'productUpdates',
    title: 'Product updates',
    description: 'Release notes about new ShieldX protections and integrations.',
  },
  {
    key: 'marketingOptIn',
    title: 'Marketing communications',
    description: 'Security research, webinars and event invitations.',
  },
];

export function OrganizationSettingsPage() {
  const { session, refreshSession } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading, error: permissionsError } = usePermissions();
  const canUpdate = can('organization:update');
  const fileInput = useRef<HTMLInputElement>(null);
  const timezones = useMemo(() => supportedTimezones(), []);

  const resource = useApiResource(
    organizationId ? `${organizationId}:organization` : null,
    (signal) => fetchOrganization(organizationId as string, signal),
  );

  const organization = resource.data;
  const [form, setForm] = useState<SettingsForm>(EMPTY_FORM);
  const [prefs, setPrefs] = useState<PreferenceForm>(EMPTY_PREFS);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!organization) return;
    setForm({
      name: organization.name,
      slug: organization.slug,
      organizationType: organization.organizationType,
      companySize: organization.companySize,
      country: organization.country,
      timezone: organization.timezone,
      industry: organization.industry,
      website: organization.website,
      supportEmail: organization.supportEmail,
      description: organization.description,
      logoDataUrl: organization.logoDataUrl,
    });
    setPrefs({
      securityAlerts: organization.securityAlerts,
      productUpdates: organization.productUpdates,
      weeklyDigest: organization.weeklyDigest,
      marketingOptIn: organization.marketingOptIn,
    });
  }, [organization]);

  const update = (field: keyof SettingsForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const dirty = useMemo(() => {
    if (!organization) return false;
    const profileChanged =
      form.name.trim() !== organization.name ||
      form.slug.trim() !== organization.slug ||
      form.organizationType !== organization.organizationType ||
      form.companySize !== organization.companySize ||
      form.country !== organization.country ||
      form.timezone !== organization.timezone ||
      form.industry !== organization.industry ||
      form.website.trim() !== organization.website ||
      form.supportEmail.trim() !== organization.supportEmail ||
      form.description.trim() !== organization.description ||
      form.logoDataUrl !== organization.logoDataUrl;
    const prefsChanged =
      prefs.securityAlerts !== organization.securityAlerts ||
      prefs.productUpdates !== organization.productUpdates ||
      prefs.weeklyDigest !== organization.weeklyDigest ||
      prefs.marketingOptIn !== organization.marketingOptIn;
    return profileChanged || prefsChanged;
  }, [form, prefs, organization]);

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
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = 'Enter an organization name.';
    if (!/^[a-z0-9-]+$/.test(form.slug.trim())) {
      next.slug = 'Use lowercase letters, numbers and hyphens only.';
    }
    if (form.website.trim() && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(form.website.trim())) {
      next.website = 'Enter a full URL starting with http:// or https://.';
    }
    if (form.supportEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.supportEmail.trim())) {
      next.supportEmail = 'Enter a valid contact email.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!organizationId) return;
    if (!validate()) {
      toast.error('Check the highlighted fields', {
        description: 'Some organization details need attention before saving.',
      });
      return;
    }
    setSaving(true);
    try {
      await updateOrganization(organizationId, {
        name: form.name.trim(),
        slug: form.slug.trim(),
        organizationType: form.organizationType,
        companySize: form.companySize,
        country: form.country,
        timezone: form.timezone,
        industry: form.industry,
        website: form.website.trim(),
        supportEmail: form.supportEmail.trim(),
        description: form.description.trim(),
        logoDataUrl: form.logoDataUrl,
        ...prefs,
      });
      toast.success('Organization updated', {
        description: 'Your changes were stored and audited by the control API.',
      });
      resource.refresh();
      await refreshSession().catch(() => null);
    } catch (failure) {
      toast.error('Organization could not be updated', {
        description: messageFromError(failure),
      });
    } finally {
      setSaving(false);
    }
  };

  const onboarding = organization?.onboarding;
  const onboardingLinks = onboarding
    ? onboarding.completedSteps.filter((step) => ONBOARDING_STEP_LABELS[step])
    : [];
  const skippedLinks = onboarding
    ? onboarding.skippedSteps.filter((step) => ONBOARDING_STEP_LABELS[step])
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Organization Settings"
        description="Manage your organization identity, profile and notification preferences. Changes are stored and audited by the control API."
        actions={
          <Button size="sm" onClick={() => void save()} disabled={!canUpdate || !dirty || saving}>
            <Save className="h-4 w-4" />
            Save changes
          </Button>
        }
      />

      <DataState
        loading={resource.loading && !organization}
        error={resource.error}
        onRetry={resource.refresh}
        className="space-y-4"
      >
        {organization ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Members"
                value={String(organization.counts.memberships)}
                icon={Users}
                tone="sky"
                hint="Membership records"
              />
              <StatCard
                label="Pending invitations"
                value={String(organization.counts.invitations)}
                icon={Globe2}
                tone="violet"
                hint="Invitation records"
              />
              <StatCard
                label="Policies"
                value={String(organization.counts.policies)}
                icon={Lock}
                tone="emerald"
                hint="Stored policies"
              />
              <StatCard
                label="Onboarding"
                value={onboarding?.completed ? 'Complete' : 'In progress'}
                icon={ListChecks}
                tone={onboarding?.completed ? 'emerald' : 'amber'}
                hint={onboarding?.completedAt ? formatDate(onboarding.completedAt) : 'Not finished'}
              />
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                  Onboarding status
                </CardTitle>
                <CardDescription>
                  {onboarding?.completed
                    ? 'This workspace finished onboarding. You can revisit the profile at any time.'
                    : 'This workspace has not finished onboarding yet.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={onboarding?.completed ? 'default' : 'warning'}>
                    {onboarding?.completed ? 'Complete' : 'In progress'}
                  </Badge>
                  {onboarding?.completedAt ? (
                    <span className="text-[11px] text-muted-foreground">
                      Completed {formatDate(onboarding.completedAt)}
                    </span>
                  ) : null}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Completed steps
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-200">
                      {onboardingLinks.length > 0
                        ? onboardingLinks.map((step) => ONBOARDING_STEP_LABELS[step]).join(' · ')
                        : 'None'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Skipped steps
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-200">
                      {skippedLinks.length > 0
                        ? skippedLinks.map((step) => ONBOARDING_STEP_LABELS[step]).join(' · ')
                        : 'None'}
                    </p>
                  </div>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link to="/onboarding/profile">Review onboarding profile</Link>
                </Button>
              </CardContent>
            </Card>

            <div className="grid gap-4 xl:grid-cols-2">
              <Card className="xl:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-sky-300" />
                    Organization profile
                  </CardTitle>
                  <CardDescription>
                    Identity and contact details shown across the dashboard. Changes are audited.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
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
                      <Label className="block">Logo image</Label>
                      <p className="text-[11px] leading-5 text-muted-foreground">
                        PNG, JPEG, WEBP, GIF or SVG up to 300 KB.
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
                          disabled={!canUpdate}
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
                            disabled={!canUpdate}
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

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="org-name">Organization name</Label>
                      <Input
                        id="org-name"
                        value={form.name}
                        onChange={(event) => update('name', event.target.value)}
                        disabled={!canUpdate}
                        aria-invalid={Boolean(errors.name)}
                      />
                      {errors.name ? <p className="text-[11px] text-rose-300">{errors.name}</p> : null}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="org-slug">Workspace slug</Label>
                      <Input
                        id="org-slug"
                        value={form.slug}
                        onChange={(event) => update('slug', event.target.value)}
                        disabled={!canUpdate}
                        className="font-mono text-xs"
                        aria-invalid={Boolean(errors.slug)}
                      />
                      {errors.slug ? <p className="text-[11px] text-rose-300">{errors.slug}</p> : null}
                    </div>

                    <div className="space-y-1.5">
                      <Label>Organization type</Label>
                      <Select
                        value={form.organizationType}
                        onValueChange={(value) => update('organizationType', value)}
                        disabled={!canUpdate}
                      >
                        <SelectTrigger>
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
                    </div>

                    <div className="space-y-1.5">
                      <Label>Company size</Label>
                      <Select
                        value={form.companySize}
                        onValueChange={(value) => update('companySize', value)}
                        disabled={!canUpdate}
                      >
                        <SelectTrigger>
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
                    </div>

                    <div className="space-y-1.5">
                      <Label>Industry</Label>
                      <Select
                        value={form.industry}
                        onValueChange={(value) => update('industry', value)}
                        disabled={!canUpdate}
                      >
                        <SelectTrigger>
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
                    </div>

                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1.5">
                        <Globe2 className="h-3.5 w-3.5 text-sky-300/80" />
                        Country
                      </Label>
                      <Select
                        value={form.country}
                        onValueChange={(value) => update('country', value)}
                        disabled={!canUpdate}
                      >
                        <SelectTrigger>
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
                    </div>

                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1.5">
                        <Timer className="h-3.5 w-3.5 text-violet-300/80" />
                        Time zone
                      </Label>
                      <Select
                        value={form.timezone}
                        onValueChange={(value) => update('timezone', value)}
                        disabled={!canUpdate}
                      >
                        <SelectTrigger>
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
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="org-website" className="flex items-center gap-1.5">
                        <Globe2 className="h-3.5 w-3.5 text-sky-300/80" />
                        Website
                      </Label>
                      <Input
                        id="org-website"
                        value={form.website}
                        onChange={(event) => update('website', event.target.value)}
                        disabled={!canUpdate}
                        placeholder="https://acme.example"
                        aria-invalid={Boolean(errors.website)}
                      />
                      {errors.website ? (
                        <p className="text-[11px] text-rose-300">{errors.website}</p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="org-email" className="flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-sky-300/80" />
                        Contact email
                      </Label>
                      <Input
                        id="org-email"
                        type="email"
                        value={form.supportEmail}
                        onChange={(event) => update('supportEmail', event.target.value)}
                        disabled={!canUpdate}
                        placeholder="security@company.com"
                        aria-invalid={Boolean(errors.supportEmail)}
                      />
                      {errors.supportEmail ? (
                        <p className="text-[11px] text-rose-300">{errors.supportEmail}</p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="org-description">Description</Label>
                      <Textarea
                        id="org-description"
                        value={form.description}
                        onChange={(event) => update('description', event.target.value)}
                        disabled={!canUpdate}
                        rows={3}
                        maxLength={1000}
                        placeholder="What your organization does and what you protect with ShieldX."
                      />
                      <span className="block text-right text-[10px] text-muted-foreground">
                        {form.description.length}/1000
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-emerald-300" />
                    Notification preferences
                  </CardTitle>
                  <CardDescription>
                    The notification settings supported by this workspace. Every option is optional.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {PREFERENCE_FIELDS.map((preference) => (
                    <div
                      key={preference.key}
                      className="flex items-start justify-between gap-4 rounded-lg border border-border/60 bg-background/40 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <Label htmlFor={`pref-${preference.key}`} className="text-xs text-slate-200">
                          {preference.title}
                        </Label>
                        <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                          {preference.description}
                        </p>
                      </div>
                      <Switch
                        id={`pref-${preference.key}`}
                        checked={prefs[preference.key]}
                        disabled={!canUpdate}
                        onCheckedChange={(checked) =>
                          setPrefs((current) => ({ ...current, [preference.key]: checked }))
                        }
                        aria-label={preference.title}
                      />
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-emerald-300" />
                    Record details
                  </CardTitle>
                  <CardDescription>Read-only metadata returned by the control API.</CardDescription>
                </CardHeader>
                <CardContent>
                  <dl className="grid gap-2 sm:grid-cols-2">
                    {[
                      ['Organization ID', organization.id],
                      ['Slug', organization.slug],
                      ['Your role', organization.role],
                      ['Created', formatDate(organization.createdAt)],
                      ['Updated', formatDateTime(organization.updatedAt)],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
                      >
                        <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          {label}
                        </dt>
                        <dd className="mt-0.5 break-words font-mono text-[11px] text-slate-200">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </CardContent>
              </Card>
            </div>

            {permissionsLoading ? (
              <div className="rounded-xl border border-border/70 bg-card/60 px-4 py-3 text-[11px] text-muted-foreground">
                Checking your access to organization settings…
              </div>
            ) : !canUpdate && permissionsError ? (
              <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[11px] leading-5 text-amber-200/90">
                <p className="flex items-center gap-2 font-medium text-amber-200">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Access could not be verified
                </p>
                <p className="mt-1">
                  Your organization permissions could not be loaded, so editing stays disabled. Reload
                  the page to check again.
                </p>
              </div>
            ) : !canUpdate ? (
              <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[11px] leading-5 text-amber-200/90">
                <p className="flex items-center gap-2 font-medium text-amber-200">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Read-only for your role
                </p>
                <p className="mt-1">
                  Organization updates require the organization:update permission. Your role can read
                  this organization but cannot change its details.
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-4 py-3">
                <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <Globe2 className="h-3.5 w-3.5" />
                  {dirty ? 'You have unsaved changes.' : 'No pending changes.'}
                </p>
                <Button size="sm" onClick={() => void save()} disabled={!dirty || saving}>
                  <Save className="h-4 w-4" />
                  Save changes
                </Button>
              </div>
            )}

            {can('organization:delete') ? (
              <Card className="border-rose-400/25">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-rose-200">
                    <ShieldAlert className="h-4 w-4" />
                    Danger zone
                  </CardTitle>
                  <CardDescription>
                    Deleting the organization removes every tenant record. It is not available from
                    this build.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Badge variant="destructive">Organization deletion is disabled locally</Badge>
                </CardContent>
              </Card>
            ) : null}
          </>
        ) : null}
      </DataState>
    </div>
  );
}
