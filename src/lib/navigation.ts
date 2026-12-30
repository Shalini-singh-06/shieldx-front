import {
  Activity,
  BadgeDollarSign,
  Bell,
  BookOpen,
  Bot,
  Boxes,
  BrainCircuit,
  Briefcase,
  ClipboardList,
  Crown,
  FileBarChart,
  Fingerprint,
  Gauge,
  Globe2,
  HeartPulse,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lightbulb,
  PieChart,
  Plug,
  Radar,
  Scale,
  ScrollText,
  ServerCog,
  Settings,
  ShieldCheck,
  ShieldQuestion,
  Siren,
  Timer,
  TrendingUp,
  UserCircle,
  Users,
  Waypoints,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  description: string;
  end?: boolean;
  /** Optional organization permission required to see this item in the sidebar. */
  permission?: string;
  /** When true the item is only shown to platform super admins. */
  platformAdmin?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    label: 'Executive',
    items: [
      {
        label: 'Executive Overview',
        to: '/executive',
        icon: Crown,
        description: 'Board-level security KPIs and score',
        permission: 'executive:read',
        end: true,
      },
      {
        label: 'Risk & Security Posture',
        to: '/executive/risk',
        icon: Gauge,
        description: 'How the security score is calculated',
        permission: 'executive:read',
      },
      {
        label: 'Business Impact',
        to: '/executive/business-impact',
        icon: Briefcase,
        description: 'Business view of recorded incidents',
        permission: 'executive:read',
      },
      {
        label: 'Security Trends',
        to: '/executive/trends',
        icon: TrendingUp,
        description: 'Risk, attacks and coverage over time',
        permission: 'executive:read',
      },
      {
        label: 'Compliance Overview',
        to: '/executive/compliance',
        icon: Scale,
        description: 'ISO 27001, SOC 2 and GDPR controls',
        permission: 'executive:read',
      },
      {
        label: 'Incident Summary',
        to: '/executive/incidents',
        icon: Siren,
        description: 'Severity, resolution and attention',
        permission: 'executive:read',
      },
      {
        label: 'Recommendations',
        to: '/executive/recommendations',
        icon: Lightbulb,
        description: 'Prioritized actions to reduce risk',
        permission: 'executive:read',
      },
      {
        label: 'Executive Reports',
        to: '/executive/reports',
        icon: FileBarChart,
        description: 'Generate and download board reports',
        permission: 'executive:read',
      },
    ],
  },
  {
    label: 'Infrastructure Security',
    items: [
      {
        label: 'SSL & Certificates',
        to: '/ssl-certificates',
        icon: ShieldCheck,
        description: 'Live TLS checks, expiry and chain validation',
        permission: 'domain:read',
      },
    ],
  },
  {
    label: 'Monitor',
    items: [
      {
        label: 'Security Overview',
        to: '/overview',
        icon: LayoutDashboard,
        description: 'Posture, traffic and incident summary',
      },
      {
        label: 'Security Health Score',
        to: '/security-health',
        icon: Gauge,
        description: 'Evidence-based score and category breakdown',
        permission: 'security_health:read',
      },
      {
        label: 'Traffic Analytics',
        to: '/traffic',
        icon: Activity,
        description: 'Request volume and attack categories',
      },
      {
        label: 'Security Events',
        to: '/events',
        icon: ScrollText,
        description: 'Searchable request-level event log',
      },
      {
        label: 'Activity Logs',
        to: '/activity-logs',
        icon: History,
        description: 'Website request and response history',
        permission: 'security_event:read',
      },
      {
        label: 'Gateway Health',
        to: '/gateway-health',
        icon: HeartPulse,
        description: 'Verified heartbeat and ingest telemetry',
        permission: 'security_event:read',
      },
      {
        label: 'Security Incidents',
        to: '/incidents',
        icon: ShieldQuestion,
        description: 'Investigate and resolve incidents',
        end: true,
      },
      {
        label: 'Post-Incident Reports',
        to: '/incidents/reports',
        icon: FileBarChart,
        description: 'Review, approve and export reports',
        permission: 'incident:read',
      },
      {
        label: 'Incident SLA Settings',
        to: '/incidents/sla',
        icon: Gauge,
        description: 'Acknowledgement and resolution targets',
        permission: 'incident:read',
      },
      {
        label: 'Investigation',
        to: '/investigation',
        icon: ShieldQuestion,
        description: 'Explain why traffic was classified',
      },
      {
        label: 'AI Security Analyst',
        to: '/ai-analyst',
        icon: BrainCircuit,
        description: 'Ask questions about recorded telemetry',
      },
    ],
  },
  {
    label: 'Performance',
    items: [
      {
        label: 'Security Performance',
        to: '/performance',
        icon: Timer,
        description: 'Latency, slow requests and security gateway impact',
        permission: 'security_event:read',
      },
    ],
  },
  {
    label: 'Application Security',
    items: [
      {
        label: 'API Attack Surface',
        to: '/api-security/attack-surface',
        icon: Waypoints,
        description: 'Discovered API endpoints, evidence and schema history',
        permission: 'api_security:read',
      },
    ],
  },
  {
    label: 'Protect',
    items: [
      {
        label: 'Websites and Domains',
        to: '/websites',
        icon: Globe2,
        description: 'Protected properties and origins',
      },
      {
        label: 'WAF Management',
        to: '/waf',
        icon: ShieldCheck,
        description: 'Managed and custom rules',
      },
      {
        label: 'Security Policies',
        to: '/policies',
        icon: Layers,
        description: 'Reusable policies and assignments',
        permission: 'policy:read',
      },
      {
        label: 'Environments',
        to: '/environments',
        icon: Boxes,
        description: 'Development, staging and production',
        permission: 'environment:read',
      },
      {
        label: 'IP Reputation',
        to: '/ip-reputation',
        icon: Fingerprint,
        description: 'Source reputation and actions',
      },
      {
        label: 'Bot Management',
        to: '/bot-management',
        icon: Bot,
        description: 'Verified and automated traffic',
      },
      {
        label: 'Threat Intelligence',
        to: '/threat-intelligence',
        icon: Radar,
        description: 'Feeds, indicators and reputation',
      },
      {
        label: 'API Security',
        to: '/api-security',
        icon: KeyRound,
        description: 'Endpoint posture and coverage',
      },
    ],
  },
  {
    label: 'Operate',
    items: [
      {
        label: 'Reports',
        to: '/reports',
        icon: FileBarChart,
        description: 'Generate, store and download reports',
        permission: 'report:read',
      },
      {
        label: 'Integrations',
        to: '/integrations',
        icon: Plug,
        description: 'Alerting, SIEM and storage',
      },
      {
        label: 'Audit Logs',
        to: '/audit-logs',
        icon: ClipboardList,
        description: 'Administrative activity history',
      },
      {
        label: 'Notifications',
        to: '/notifications',
        icon: Bell,
        description: 'Alerts and activity messages',
        permission: 'notification:read',
      },
    ],
  },
  {
    label: 'Platform',
    items: [
      {
        label: 'Product Analytics',
        to: '/platform/analytics',
        icon: PieChart,
        description: 'Organizations, users and plan distribution',
        platformAdmin: true,
      },
    ],
  },
  {
    label: 'Help',
    items: [
      {
        label: 'Documentation',
        to: '/docs',
        icon: BookOpen,
        description: 'Guides, FAQs and troubleshooting',
      },
    ],
  },
  {
    label: 'Organization',
    items: [
      {
        label: 'Team Management',
        to: '/team',
        icon: Users,
        description: 'Members, invitations and access',
      },
      {
        label: 'Roles and Permissions',
        to: '/roles',
        icon: ShieldCheck,
        description: 'Role definitions and scopes',
      },
      {
        label: 'Billing and Plans',
        to: '/billing',
        icon: BadgeDollarSign,
        description: 'Plan, usage and invoices',
      },
      {
        label: 'Organization Settings',
        to: '/settings/organization',
        icon: Settings,
        description: 'Identity, security and retention',
      },
      {
        label: 'User Profile',
        to: '/profile',
        icon: UserCircle,
        description: 'Personal details and sessions',
      },
    ],
  },
];

export const allNavItems = navGroups.flatMap((group) => group.items);

export function findNavItem(pathname: string): NavItem | undefined {
  if (pathname.startsWith('/websites/new')) {
    return {
      label: 'Add Website',
      to: '/websites/new',
      icon: ServerCog,
      description: 'Onboard a new property',
    };
  }
  if (pathname.startsWith('/websites/') && pathname.endsWith('/security')) {
    const base = allNavItems.find((item) => item.to === '/websites');
    return base ? { ...base, label: 'Website Security', to: pathname } : undefined;
  }
  if (pathname.startsWith('/waf/')) {
    const base = allNavItems.find((item) => item.to === '/waf');
    return base ? { ...base, label: 'WAF Rule Editor', to: pathname } : undefined;
  }
  if (pathname.startsWith('/investigation/')) {
    const base = allNavItems.find((item) => item.to === '/investigation');
    return base ? { ...base, label: 'Investigation Detail', to: pathname } : undefined;
  }
  if (pathname.startsWith('/incidents/') && pathname !== '/incidents') {
    // Prefer an exact configured item (reports, sla) before falling back to
    // the incident detail label so nested routes show the right breadcrumb.
    const exact = allNavItems
      .filter((item) => item.to !== '/incidents')
      .find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));
    if (exact) return exact;
    const base = allNavItems.find((item) => item.to === '/incidents');
    return base ? { ...base, label: 'Incident Detail', to: pathname } : undefined;
  }
  // Longest matching prefix wins so nested pages resolve to their own label
  // instead of the first parent that happens to match.
  return allNavItems
    .filter((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];
}
