import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Activity, LockKeyhole, Radar, ShieldCheck } from 'lucide-react';

const highlights = [
  {
    icon: Radar,
    title: 'Unified posture view',
    text: 'Traffic, incidents and rule coverage in one workspace.',
  },
  {
    icon: Activity,
    title: 'Investigation workflow',
    text: 'Triage events, correlate incidents and export evidence.',
  },
  {
    icon: LockKeyhole,
    title: 'Governed by design',
    text: 'Role scopes, audit history and session controls built in.',
  },
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background lg:grid lg:grid-cols-[1.05fr_1fr]">
      <div className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(hsl(215_32%_17%/0.25)_1px,transparent_1px),linear-gradient(90deg,hsl(215_32%_17%/0.25)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_75%)]" />

      <aside className="relative hidden flex-col justify-between border-r border-border/60 bg-sidebar/60 p-10 lg:flex">
        <div className="space-y-10">
          <Link to="/login" className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300 shadow-glow">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-base font-semibold tracking-tight text-white">ShieldX</span>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Security control plane
              </span>
            </span>
          </Link>

          <div className="space-y-4">
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-1 text-[11px] font-medium text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              Local deployment · tenant-scoped data
            </p>
            <h1 className="max-w-md text-3xl font-semibold leading-tight tracking-tight text-white">
              Enterprise web defense, presented with clarity.
            </h1>
            <p className="max-w-md text-sm leading-6 text-muted-foreground">
              A security control plane for website and API protection. Metrics and events are scoped to
              your organization by the local control API.
            </p>
          </div>

          <ul className="space-y-4">
            {highlights.map((item) => (
              <li key={item.title} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-card/70 text-emerald-300">
                  <item.icon className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-slate-200">{item.title}</span>
                  <span className="block text-xs leading-5 text-muted-foreground">{item.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

      </aside>

      <main className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">{children}</div>
      </main>
    </div>
  );
}
