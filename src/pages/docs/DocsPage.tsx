import { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Building2,
  CreditCard,
  FileBarChart,
  Globe2,
  LayoutDashboard,
  LifeBuoy,
  Plug,
  Search,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/auth/AuthProvider';
import type { LucideIcon } from 'lucide-react';

interface DocSection {
  id: string;
  title: string;
  icon: LucideIcon;
  keywords: string[];
  body: { heading?: string; text: string }[];
}

const sections: DocSection[] = [
  {
    id: 'getting-started',
    title: 'Getting started',
    icon: BookOpen,
    keywords: ['start', 'onboarding', 'setup', 'first', 'signup', 'register'],
    body: [
      {
        text:
          'Create an account from the registration page, then verify your email using the link the control API issues. After verification you are guided through onboarding: organization details, security preferences, your profile, optional team invitations and workspace preferences.',
      },
      {
        heading: 'Onboarding checklist',
        text:
          'Onboarding is stored on the organization. If you leave before finishing, the security overview shows a resume banner and the sidebar keeps the onboarding entry available until every required step is complete.',
      },
      {
        heading: 'Adding your first website',
        text:
          'Open Websites → Add website to register a domain, verification method, origin server and protection mode. Protection only becomes effective once the domain is verified and traffic is routed through ShieldX.',
      },
    ],
  },
  {
    id: 'account-security',
    title: 'Account & security',
    icon: ShieldCheck,
    keywords: ['mfa', '2fa', 'password', 'login', 'email', 'verify', 'session', 'security'],
    body: [
      {
        heading: 'Signing in',
        text:
          'Sessions are issued by the control API. If your account has multi-factor authentication enabled you will be asked for a time-based code after your password. Sessions expire automatically and can be revoked from your profile.',
      },
      {
        heading: 'Multi-factor authentication',
        text:
          'Enable MFA from Profile → Security. Setup shows an authenticator secret and verification step. Recovery codes are generated once; store them somewhere safe. Losing both the authenticator and recovery codes requires an administrator to reset access.',
      },
      {
        heading: 'Password reset',
        text:
          'Use “Forgot password” on the sign-in page. The control API issues a single-use reset token. In environments without an email provider configured, an administrator must retrieve the token from the backend.',
      },
      {
        heading: 'Active sessions',
        text:
          'Profile lists the sessions for your account with device, IP and last-used time. You can revoke any session individually or sign out everywhere.',
      },
    ],
  },
  {
    id: 'organization-team',
    title: 'Organization & team',
    icon: Users,
    keywords: ['team', 'member', 'invite', 'role', 'permission', 'organization', 'settings'],
    body: [
      {
        heading: 'Organization settings',
        text:
          'Settings → Organization holds the organization name, slug, industry, company size, country, description and logo. Only members with organization:update can change these values.',
      },
      {
        heading: 'Inviting teammates',
        text:
          'Team → Invite member sends an invitation scoped to a role. Pending invitations can be revoked before they are accepted. Invitation acceptance requires the invited email address.',
      },
      {
        heading: 'Roles and permissions',
        text:
          'Roles are fixed per organization (Owner, Admin, Security Manager, Security Analyst, Security Operator, Executive, Read-only Viewer, Billing Manager). The Roles page shows the permission matrix. Owners hold every permission; other roles are limited to what the matrix lists.',
      },
      {
        heading: 'Removing members',
        text:
          'Removing a member revokes their membership immediately; their historical audit entries remain. The last owner cannot be removed.',
      },
    ],
  },
  {
    id: 'dashboard',
    title: 'Security dashboard',
    icon: LayoutDashboard,
    keywords: ['dashboard', 'overview', 'traffic', 'attacks', 'incidents', 'kpi'],
    body: [
      {
        text:
          'The security overview combines real traffic, attack, incident and website-health data for the selected date range. Cards link to the relevant module, and quick actions cover the most common operational tasks.',
      },
      {
        heading: 'Empty and error states',
        text:
          'If an organization has no traffic yet, charts and tables show an explicit empty state instead of fabricated numbers. If the control API is unreachable, the page shows the error with a retry action.',
      },
    ],
  },
  {
    id: 'websites',
    title: 'Websites & protection',
    icon: Globe2,
    keywords: ['website', 'domain', 'origin', 'ssl', 'dns', 'waf', 'protection'],
    body: [
      {
        text:
          'Each website tracks verification, SSL status, origin configuration, protection mode and health. The website security view consolidates recent events, active incidents and applied policies for that property.',
      },
      {
        heading: 'WAF, IP and bot controls',
        text:
          'WAF rules, IP lists, rate limits and bot policies are managed per organization. Changes that require approval follow the policy approval flow; the editor disables submission until required fields are valid.',
      },
    ],
  },
  {
    id: 'reports',
    title: 'Reports',
    icon: FileBarChart,
    keywords: ['report', 'export', 'csv', 'json', 'generate', 'history', 'download'],
    body: [
      {
        text:
          'Reports → Generate creates a report for a selected scope and date range. Supported formats (CSV, JSON, HTML or PDF depending on template availability) are produced by the control API from stored events and incidents.',
      },
      {
        heading: 'Report history',
        text:
          'Generated reports appear in the history table with status, format and creation time. Completed reports can be downloaded; empty or failed reports explain why. Deleting a report is confirmed first and recorded in the audit log.',
      },
    ],
  },
  {
    id: 'integrations',
    title: 'Integrations',
    icon: Plug,
    keywords: ['integration', 'webhook', 'slack', 'siem', 'connect', 'sync'],
    body: [
      {
        text:
          'Integrations connect ShieldX to external systems. The catalogue is driven by the control API; each integration shows its connection status, last sync and configuration fields. Creating, editing and disconnecting is confirmed where the action is destructive.',
      },
      {
        heading: 'Credential handling',
        text:
          'Secrets are sent to the API and stored server-side; the interface does not display them again after saving. If a required provider is unavailable in your environment the integration fails visibly rather than pretending to succeed.',
      },
    ],
  },
  {
    id: 'notifications',
    title: 'Notifications',
    icon: Bell,
    keywords: ['notification', 'alert', 'unread', 'bell', 'message'],
    body: [
      {
        text:
          'The notification centre lists messages stored for your organization and account. The bell in the top bar shows the unread count and links to the full list.',
      },
      {
        heading: 'Read state and deletion',
        text:
          'Marking a notification read is stored immediately. “Mark all read” updates every unread item. Deleting requires the notification:write permission and is audited.',
      },
    ],
  },
  {
    id: 'billing',
    title: 'Billing & plans',
    icon: CreditCard,
    keywords: ['billing', 'plan', 'invoice', 'subscription', 'usage', 'seat', 'payment'],
    body: [
      {
        text:
          'Billing shows the current subscription (plan, status, seats, renewal date), metered usage and invoices recorded by the control API. Invoices can be exported for your finance team.',
      },
      {
        heading: 'Payment provider dependency',
        text:
          'ShieldX currently records subscription and invoice data but does not integrate an external payment processor. There is no card entry or online checkout; invoices must be settled through the process agreed with your account manager. The billing page states this limitation instead of simulating payments.',
      },
    ],
  },
  {
    id: 'platform-analytics',
    title: 'Platform analytics',
    icon: Building2,
    keywords: ['platform', 'analytics', 'super admin', 'metrics', 'cross tenant'],
    body: [
      {
        text:
          'Accounts with the platform SUPER_ADMIN role can open Platform → Product Analytics. It aggregates organizations, users, memberships, sessions, subscriptions, websites, incidents and security events across all tenants, plus a 30-day signup trend.',
      },
      {
        heading: 'Access',
        text:
          'This page is hidden from ordinary organization roles. If you open the URL without the platform role, an access notice appears and no tenant data is requested.',
      },
    ],
  },
];

const faqs = [
  {
    question: 'Why can’t I see a page that my colleague can see?',
    answer:
      'Navigation and pages are gated by your organization role’s permissions. Ask an owner or admin to check your role on the Team page. Some items, like Product Analytics, also require a platform-level role.',
  },
  {
    question: 'Are the dashboard numbers simulated?',
    answer:
      'No. Every figure comes from the control API. When there is no data, the interface shows an empty state rather than random or placeholder values.',
  },
  {
    question: 'How do I know an action succeeded?',
    answer:
      'Mutations show a confirmation toast, and the affected list refreshes from the API. Destructive actions ask for confirmation first. If the API rejects a change, an error toast explains why.',
  },
  {
    question: 'Can I pay by card in the app?',
    answer:
      'Not yet. Billing records invoices and subscription state, but no payment provider is connected. Card capture and online checkout are not available.',
  },
  {
    question: 'Where do I find my API tokens?',
    answer:
      'API keys are managed from the organization settings area. Treat them as secrets; they are only shown when created.',
  },
];

const troubleshooting = [
  {
    symptom: 'The page shows “The control API request failed”.',
    fix: 'Check that the control API and database are running and that VITE_API_BASE_URL points at the API. Use the retry action once connectivity is restored.',
  },
  {
    symptom: 'Charts are empty even though traffic exists.',
    fix: 'Confirm the selected date range contains data and that the website has events with a recent occurredAt timestamp. Aggregations are scoped to the active organization.',
  },
  {
    symptom: 'A write action is disabled.',
    fix: 'Your role may lack the required permission, or the form still has invalid fields. The disabled control usually carries a tooltip explaining the requirement.',
  },
  {
    symptom: 'Sign-in asks for a code I do not have.',
    fix: 'Use a recovery code from when MFA was enabled. If those are unavailable, an administrator must reset MFA for the account.',
  },
  {
    symptom: 'An invitation email never arrived.',
    fix: 'The environment may not have an email provider configured. An administrator can retrieve the invitation token from the backend, or the invitation can be revoked and reissued.',
  },
];

export function DocsPage() {
  const { session } = useAuth();
  const [query, setQuery] = useState('');

  const term = query.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!term) return sections;
    return sections.filter((section) => {
      if (section.title.toLowerCase().includes(term)) return true;
      if (section.keywords.some((keyword) => keyword.includes(term))) return true;
      return section.body.some(
        (block) =>
          block.text.toLowerCase().includes(term) ||
          (block.heading?.toLowerCase().includes(term) ?? false),
      );
    });
  }, [term]);

  const filteredFaqs = useMemo(() => {
    if (!term) return faqs;
    return faqs.filter(
      (faq) =>
        faq.question.toLowerCase().includes(term) || faq.answer.toLowerCase().includes(term),
    );
  }, [term]);

  const filteredTroubleshooting = useMemo(() => {
    if (!term) return troubleshooting;
    return troubleshooting.filter(
      (item) =>
        item.symptom.toLowerCase().includes(term) || item.fix.toLowerCase().includes(term),
    );
  }, [term]);

  const hasResults =
    filteredSections.length > 0 ||
    filteredFaqs.length > 0 ||
    filteredTroubleshooting.length > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Documentation"
        description="How ShieldX works day to day, what each area does, and how to fix the most common problems. This guide describes only functionality that exists in the product today."
        meta={<Badge variant="muted">Built-in guide</Badge>}
      />

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search the guide — try “MFA”, “invoice”, “report”…"
          className="pl-9"
          aria-label="Search documentation"
        />
      </div>

      {!hasResults ? (
        <Card>
          <EmptyState
            icon={Search}
            title="No matching documentation"
            description="Nothing in the guide matches your search. Try a different word, or browse the section list below."
            action={
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-xs text-primary underline-offset-4 hover:underline"
              >
                Clear search
              </button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
          <aside className="hidden lg:block">
            <Card className="sticky top-20">
              <CardContent className="space-y-1 p-2">
                <p className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  On this page
                </p>
                {sections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-accent ${
                      filteredSections.some((entry) => entry.id === section.id)
                        ? 'text-slate-200'
                        : 'text-muted-foreground/60'
                    }`}
                  >
                    <section.icon className="h-3.5 w-3.5" />
                    {section.title}
                  </a>
                ))}
                <a
                  href="#faq"
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-200 transition-colors hover:bg-accent"
                >
                  <LifeBuoy className="h-3.5 w-3.5" />
                  FAQ
                </a>
                <a
                  href="#troubleshooting"
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-200 transition-colors hover:bg-accent"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  Troubleshooting
                </a>
              </CardContent>
            </Card>
          </aside>

          <div className="min-w-0 space-y-5">
            {filteredSections.map((section) => (
              <Card key={section.id} id={section.id} className="scroll-mt-20">
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-muted/30 text-slate-300">
                      <section.icon className="h-4 w-4" />
                    </span>
                    <h2 className="text-sm font-semibold text-white">{section.title}</h2>
                  </div>
                  <div className="space-y-3">
                    {section.body.map((block, index) => (
                      <div key={index} className="space-y-1">
                        {block.heading ? (
                          <h3 className="text-xs font-semibold text-slate-200">{block.heading}</h3>
                        ) : null}
                        <p className="text-xs leading-6 text-muted-foreground">{block.text}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}

            {filteredFaqs.length > 0 ? (
              <Card id="faq" className="scroll-mt-20">
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-muted/30 text-slate-300">
                      <LifeBuoy className="h-4 w-4" />
                    </span>
                    <h2 className="text-sm font-semibold text-white">FAQ</h2>
                  </div>
                  <div className="space-y-4">
                    {filteredFaqs.map((faq) => (
                      <div key={faq.question} className="space-y-1">
                        <h3 className="text-xs font-semibold text-slate-200">{faq.question}</h3>
                        <p className="text-xs leading-6 text-muted-foreground">{faq.answer}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {filteredTroubleshooting.length > 0 ? (
              <Card id="troubleshooting" className="scroll-mt-20">
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-muted/30 text-slate-300">
                      <Wrench className="h-4 w-4" />
                    </span>
                    <h2 className="text-sm font-semibold text-white">Troubleshooting</h2>
                  </div>
                  <div className="space-y-4">
                    {filteredTroubleshooting.map((item) => (
                      <div key={item.symptom} className="space-y-1">
                        <h3 className="text-xs font-semibold text-slate-200">{item.symptom}</h3>
                        <p className="text-xs leading-6 text-muted-foreground">{item.fix}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardContent className="flex flex-col items-start gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-200">Still need help?</p>
                  <p className="text-[11px] text-muted-foreground">
                    Your organization owner or administrator can check roles, invitations and
                    account security.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link
                    to="/team"
                    className="text-xs text-primary underline-offset-4 hover:underline"
                  >
                    Team
                  </Link>
                  <Link
                    to="/profile"
                    className="text-xs text-primary underline-offset-4 hover:underline"
                  >
                    Your profile
                  </Link>
                  {session?.platformRole === 'SUPER_ADMIN' ? (
                    <Link
                      to="/platform/analytics"
                      className="text-xs text-primary underline-offset-4 hover:underline"
                    >
                      Platform analytics
                    </Link>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
