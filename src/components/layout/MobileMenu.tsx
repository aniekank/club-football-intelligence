'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { SECTIONS } from './sections';
import { ThemeToggle } from './ThemeToggle';

/**
 * The header's sections and search, for phones.
 *
 * Below `md` the header's nav and search box are hidden to keep the wordmark
 * and theme control on one line — and for a long time nothing replaced them,
 * so a phone reader could switch competitions but had no way to reach
 * Fixtures, Players or search except through links buried in the footer.
 * This is the replacement: one Menu button, a panel of the same sections as
 * large tap targets, and the search box at the top of it.
 *
 * The panel closes when the route changes (the header persists across client
 * navigations, so it would otherwise stay open over the new page) and on
 * Escape.
 */
export function MobileMenu({ activeId }: { activeId: string | null }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-[2.5rem] items-center gap-2 rounded-sm border border-border-subtle bg-surface-1 px-3 text-sm font-medium text-ink-secondary transition-colors duration-fast ease-standard hover:bg-surface-2 hover:text-ink focus-visible:shadow-focus"
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
          {open ? (
            <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          ) : (
            <path d="M2.5 4h11M2.5 8h11M2.5 12h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          )}
        </svg>
        Menu
      </button>

      <div
        id="mobile-menu"
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-border-subtle bg-canvas shadow-lg"
      >
        <div className="mx-auto max-w-container space-y-3 px-4 py-4">
          <form action="/search" method="get" role="search">
            {activeId ? <input type="hidden" name="competition" value={activeId} /> : null}
            <input
              type="search"
              name="q"
              placeholder="Search clubs and players"
              aria-label="Search clubs and players"
              className="h-[2.75rem] w-full rounded-sm border border-border-subtle bg-surface-1 px-3 text-base placeholder:text-ink-muted focus-visible:shadow-focus"
            />
          </form>
          <nav aria-label="Main" className="grid grid-cols-2 gap-2">
            {SECTIONS.map((s) => {
              const current = s.href === '/' ? pathname === '/' : pathname?.startsWith(s.href);
              return (
                <Link
                  key={s.href}
                  href={s.href}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'flex h-[2.75rem] items-center rounded-sm px-3 text-sm font-medium transition-colors duration-fast ease-standard',
                    current
                      ? 'bg-surface-2 text-ink'
                      : 'text-ink-secondary hover:bg-surface-2 hover:text-ink',
                  )}
                >
                  {s.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-3">
            <span className="text-xs font-semibold uppercase tracking-caps text-ink-muted">Theme</span>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </div>
  );
}
