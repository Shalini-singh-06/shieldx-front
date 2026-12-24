import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Globe2, Search } from 'lucide-react';
import { allNavItems } from '@/lib/navigation';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import { fetchWebsites } from '@/services/api/websites';

export function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const websites = useApiResource(
    organizationId ? `${organizationId}:search-websites` : null,
    (signal) => fetchWebsites(organizationId as string, { limit: 200 }, signal),
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (event.key === 'Escape') {
        inputRef.current?.blur();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pageResults = useMemo(() => {
    const term = query.trim().toLowerCase();
    const items = allNavItems.filter(
      (item) => !item.platformAdmin || session?.platformRole === 'SUPER_ADMIN',
    );
    if (!term) return items.slice(0, 4);
    return items
      .filter(
        (item) =>
          item.label.toLowerCase().includes(term) || item.description.toLowerCase().includes(term),
      )
      .slice(0, 5);
  }, [query, session?.platformRole]);

  const websiteResults = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    const items = websites.data?.items ?? [];
    return items.filter((site) => site.domain.toLowerCase().includes(term)).slice(0, 3);
  }, [websites.data, query]);

  const go = (to: string) => {
    navigate(to);
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  };

  const hasResults = pageResults.length > 0 || websiteResults.length > 0;

  return (
    <div className="relative w-full max-w-sm">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && pageResults[0]) {
            go(pageResults[0].to);
          }
        }}
        placeholder="Search pages, websites…"
        aria-label="Search the dashboard"
        className="h-9 w-full rounded-lg border border-border/80 bg-card/60 pl-9 pr-14 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary/40 focus:outline-none focus:ring-2 focus:ring-ring/25"
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 items-center gap-1 sm:flex">
        <kbd className="kbd">⌘</kbd>
        <kbd className="kbd">K</kbd>
      </span>

      {open ? (
        <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-border bg-popover shadow-2xl">
          {!hasResults ? (
            <div className="px-4 py-6 text-center text-xs text-muted-foreground">
              No pages or websites match “{query}”.
            </div>
          ) : (
            <div className="max-h-[320px] overflow-y-auto p-1.5 scrollbar-thin">
              {pageResults.length > 0 ? (
                <p className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Pages
                </p>
              ) : null}
              {pageResults.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => go(item.to)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent"
                >
                  <item.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-slate-200">
                      {item.label}
                    </span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {item.description}
                    </span>
                  </span>
                  <CornerDownLeft className="h-3 w-3 text-muted-foreground/60" />
                </button>
              ))}
              {websiteResults.length > 0 ? (
                <p className="px-2 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Websites
                </p>
              ) : null}
              {websiteResults.map((site) => (
                <button
                  key={site.id}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => go(`/websites?site=${site.id}`)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent"
                >
                  <Globe2 className="h-4 w-4 shrink-0 text-sky-300" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-slate-200">
                      {site.domain}
                    </span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {site.region} · {site.status.toLowerCase()}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
