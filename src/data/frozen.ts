import type { DatasetSnapshot, Match } from '@/domain/types';

/**
 * Frozen current-season snapshots.
 *
 * On 2026-12-02 FotMob began rejecting unsigned API requests (HTTP 401) and the
 * live feed stopped. The last good snapshots, from 26 November 2026, are
 * committed under src/data/frozen (see scripts/freeze-snapshots.mjs) so the
 * site keeps the 2026/27 season up to that date instead of an empty one.
 *
 * The live feed is OFF by default. Set LIVE_FEED=on to try the upstream again;
 * the frozen copy then only serves as the fallback when a load fails.
 */
export const FROZEN_DIR = ['src', 'data', 'frozen'] as const;

export function liveFeedEnabled(): boolean {
  return process.env.LIVE_FEED === 'on';
}

/**
 * Shape a stored snapshot for serving as frozen data.
 *
 * A match the snapshot caught in play has no final score, so it goes back to
 * SCHEDULED: the honest state is "result not captured", and a frozen site must
 * never show a live clock.
 */
export function asFrozen(snapshot: DatasetSnapshot, reason: string): DatasetSnapshot {
  const matches: Match[] = snapshot.matches.map((m) =>
    m.status === 'LIVE' || m.status === 'HALFTIME'
      ? { ...m, status: 'SCHEDULED' }
      : m,
  );
  return {
    ...snapshot,
    matches,
    meta: {
      ...snapshot.meta,
      degraded: true,
      degradedKind: 'stale-cache',
      degradedReason: reason,
    },
  };
}

/** "26 November 2026" from an ISO timestamp, in UTC. */
export function frozenLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}
