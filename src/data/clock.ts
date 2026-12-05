/**
 * The app's "now".
 *
 * Normally the wall clock. When the site is serving FROZEN snapshots (the live
 * feed is off or failing — see src/data/frozen.ts), "now" is the moment the
 * data was frozen, so "today", "upcoming" and the globe tour all read as of
 * that date. Otherwise a frozen 26 November season shown on 5 December would
 * list a week of already-played matches as still to come.
 *
 * Live-match guards deliberately keep the wall clock (Date.now()): a frozen
 * snapshot must never present a match as in play.
 *
 * Kept on globalThis for the same reason as the snapshot store: bootstrap runs
 * in a different module instance from request handlers.
 */
interface ClockGlobals { __cfiFrozenAt?: string }
const G = globalThis as unknown as ClockGlobals;

/** Record that frozen data is being served, as of `iso`. Keeps the latest. */
export function markFrozenAt(iso: string): void {
  if (!G.__cfiFrozenAt || iso > G.__cfiFrozenAt) G.__cfiFrozenAt = iso;
}

/** The freeze instant, or null while serving live data. */
export function frozenAt(): string | null {
  return G.__cfiFrozenAt ?? null;
}

/** Epoch ms the app should treat as now. */
export function appNow(): number {
  const f = frozenAt();
  return f ? Date.parse(f) : Date.now();
}

export function appNowISO(): string {
  return new Date(appNow()).toISOString();
}

/** Test hook. */
export function resetFrozenAt(): void {
  delete G.__cfiFrozenAt;
}
