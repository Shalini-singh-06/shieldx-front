import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, MailPlus, Plus, Send, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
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
import { useOnboarding } from '@/onboarding/OnboardingContext';
import { OnboardingShell } from '@/onboarding/OnboardingShell';
import { useStepStatuses } from '@/onboarding/useStepStatuses';
import { resolveNextPath } from '@/onboarding/navigation';
import { humanizeRole, INVITABLE_ROLES } from '@/onboarding/constants';
import { messageFromError, useApiResource } from '@/hooks/useApiResource';
import {
  completeOnboardingStep,
  skipOnboardingStep,
} from '@/services/api/organizations';
import {
  fetchInvitations,
  inviteMember,
  type ApiInvitation,
  type ApiMembershipRole,
} from '@/services/api/members';

interface InviteRow {
  id: string;
  email: string;
  role: ApiMembershipRole;
  state: 'idle' | 'sending' | 'sent' | 'error';
  error?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * `crypto.randomUUID` is only exposed in secure contexts (HTTPS or localhost).
 * When the SPA is served over plain HTTP on a LAN address, fall back to a
 * random identifier built from `crypto.getRandomValues`, which is available
 * everywhere.
 */
function makeRowId(): string {
  const randomUUID = globalThis.crypto?.randomUUID;
  if (typeof randomUUID === 'function') {
    return randomUUID.call(globalThis.crypto);
  }
  const bytes = globalThis.crypto?.getRandomValues
    ? globalThis.crypto.getRandomValues(new Uint8Array(16))
    : Uint8Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function statusLabel(status: ApiInvitation['status']): string {
  switch (status) {
    case 'PENDING':
      return 'Pending';
    case 'ACCEPTED':
      return 'Accepted';
    case 'EXPIRED':
      return 'Expired';
    default:
      return 'Revoked';
  }
}

function statusVariant(status: ApiInvitation['status']) {
  if (status === 'ACCEPTED') return 'default' as const;
  if (status === 'PENDING') return 'warning' as const;
  return 'muted' as const;
}

export function TeamStepPage() {
  const navigate = useNavigate();
  const { organization, refresh } = useOnboarding();
  const statuses = useStepStatuses('team');
  const [rows, setRows] = useState<InviteRow[]>([
    { id: makeRowId(), email: '', role: 'SECURITY_ANALYST', state: 'idle' },
  ]);
  const [sending, setSending] = useState(false);
  const [finishing, setFinishing] = useState<'continue' | 'skip' | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const invitationsResource = useApiResource(
    organization ? `${organization.id}:onboarding-invitations` : null,
    (signal) => fetchInvitations(organization?.id ?? '', signal),
  );
  const invitations = invitationsResource.data?.invitations ?? [];
  const pending = invitations.filter((invitation) => invitation.status === 'PENDING');

  const updateRow = (id: string, patch: Partial<InviteRow>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    setRows((current) => [
      ...current,
      { id: makeRowId(), email: '', role: 'SECURITY_ANALYST', state: 'idle' },
    ]);
  };

  const removeRow = (id: string) => {
    setRows((current) => (current.length === 1 ? current : current.filter((row) => row.id !== id)));
  };

  const sendInvites = async () => {
    if (!organization) return;
    setSubmitError(null);
    const targets = rows.filter((row) => row.state !== 'sent');
    const invalid = targets.filter((row) => !EMAIL_PATTERN.test(row.email.trim()));
    if (invalid.length > 0) {
      setRows((current) =>
        current.map((row) =>
          invalid.some((entry) => entry.id === row.id)
            ? { ...row, state: 'error', error: 'Enter a valid email address.' }
            : row,
        ),
      );
      toast.error('Check the email addresses');
      return;
    }
    const filled = targets.filter((row) => row.email.trim());
    if (filled.length === 0) {
      toast.error('Add at least one email address');
      return;
    }

    setSending(true);
    let sent = 0;
    for (const row of filled) {
      updateRow(row.id, { state: 'sending', error: undefined });
      try {
        const result = await inviteMember(organization.id, {
          email: row.email.trim().toLowerCase(),
          role: row.role,
        });
        updateRow(row.id, { state: 'sent' });
        sent += 1;
        if (result.invitationToken) {
          toast.message('Invitation token generated', {
            description: `${row.email} — share this token with the invitee: ${result.invitationToken}`,
          });
        }
      } catch (failure) {
        updateRow(row.id, { state: 'error', error: messageFromError(failure) });
      }
    }
    setSending(false);
    if (sent > 0) {
      toast.success(`${sent} invitation${sent === 1 ? '' : 's'} sent`);
      invitationsResource.refresh();
    }
  };

  const advance = async (mode: 'continue' | 'skip') => {
    if (!organization) return;
    setFinishing(mode);
    setSubmitError(null);
    try {
      if (mode === 'skip') {
        await skipOnboardingStep(organization.id, 'team');
        toast.message('Team invitations skipped', {
          description: 'You can invite teammates later from Team management.',
        });
      } else {
        await completeOnboardingStep(organization.id, 'team');
      }
      const next = await refresh();
      if (next) navigate(resolveNextPath(next), { replace: true });
    } catch (failure) {
      setSubmitError(messageFromError(failure));
    } finally {
      setFinishing(null);
    }
  };

  if (!organization) {
    return null;
  }

  return (
    <OnboardingShell
      currentStep="team"
      statuses={statuses}
      eyebrow="Step 5 of 6"
      title="Invite your team"
      description="Add teammates with the role that matches their job. Invitations are created in the control API; email delivery depends on your environment configuration."
      backTo="/onboarding/profile"
      backLabel="Organization profile"
      wide
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            onClick={() => void advance('skip')}
            disabled={finishing !== null || sending}
          >
            {finishing === 'skip' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Skip for now
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="outline"
              onClick={() => void sendInvites()}
              disabled={sending || finishing !== null}
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send invitations
            </Button>
            <Button
              type="button"
              onClick={() => void advance('continue')}
              disabled={finishing !== null || sending}
            >
              {finishing === 'continue' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Continue
            </Button>
          </div>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <div className="space-y-3">
            {rows.map((row, index) => (
              <div
                key={row.id}
                className="grid gap-2 rounded-lg border border-border/70 bg-background/40 p-3 sm:grid-cols-[minmax(0,1fr)_170px_auto] sm:items-end"
              >
                <div className="space-y-1.5">
                  <Label htmlFor={`invite-email-${row.id}`}>
                    {index === 0 ? 'Email address' : `Email address ${index + 1}`}
                  </Label>
                  <Input
                    id={`invite-email-${row.id}`}
                    type="email"
                    value={row.email}
                    onChange={(event) =>
                      updateRow(row.id, {
                        email: event.target.value,
                        state: row.state === 'sent' ? 'sent' : 'idle',
                        error: undefined,
                      })
                    }
                    placeholder="teammate@company.com"
                    disabled={row.state === 'sending' || row.state === 'sent'}
                    aria-invalid={row.state === 'error'}
                    className="h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Role</Label>
                  <Select
                    value={row.role}
                    onValueChange={(value) =>
                      updateRow(row.id, { role: value as ApiMembershipRole })
                    }
                    disabled={row.state === 'sending' || row.state === 'sent'}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INVITABLE_ROLES.map((role) => (
                        <SelectItem key={role.value} value={role.value}>
                          {role.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2 pb-0.5 sm:justify-end">
                  {row.state === 'sent' ? <Badge variant="default">Invited</Badge> : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeRow(row.id)}
                    disabled={rows.length === 1 || row.state === 'sending'}
                    aria-label="Remove invite row"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                {row.error ? (
                  <p className="text-[11px] text-rose-300 sm:col-span-3">{row.error}</p>
                ) : null}
              </div>
            ))}
          </div>

          <Button type="button" variant="outline" size="sm" onClick={addRow} disabled={sending}>
            <Plus className="h-3.5 w-3.5" />
            Add another email
          </Button>

          {submitError ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {submitError}
            </p>
          ) : null}
        </div>

        <aside className="space-y-3">
          <div className="rounded-xl border border-border/70 bg-background/40 p-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-300/80" />
              <p className="text-xs font-semibold text-slate-200">
                {pending.length > 0 ? `${pending.length} pending` : 'No invitations yet'}
              </p>
            </div>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              Roles use the existing ShieldX permission model. Owners and admins must enrol MFA.
            </p>
          </div>

          {invitationsResource.loading && !invitationsResource.data ? (
            <p className="flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading invitations…
            </p>
          ) : invitations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/70 px-4 py-5 text-center">
              <MailPlus className="mx-auto h-5 w-5 text-muted-foreground/60" />
              <p className="mt-2 text-[11px] text-muted-foreground">
                Invitations you send appear here with their status.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {invitations.map((invitation) => (
                <li
                  key={invitation.id}
                  className="rounded-lg border border-border/70 bg-card/50 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-xs text-slate-200">
                      {invitation.email}
                    </span>
                    <Badge variant={statusVariant(invitation.status)}>
                      {statusLabel(invitation.status)}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {humanizeRole(invitation.role)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </OnboardingShell>
  );
}
