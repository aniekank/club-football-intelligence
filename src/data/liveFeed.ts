import { BOOT_COMPETITIONS } from './editions';
import type { LoadStatus } from './bootstrap';

export type LiveFeedState =
  /** Live (or still booting, or a partial outage): no site-wide notice. */
  | 'live'
  /** Serving the committed frozen season for at least one competition. */
  | 'frozen'
  /** Every live competition failed and nothing current is serving. */
  | 'paused';

/**
 * The site-wide state of the live feed, for the notice under the header.
 *
 * `paused` only when every live competition that has reported has FAILED, and
 * at least one has. One league failing among many is a partial outage and is
 * reported through the health endpoint, not a banner.
 *
 * Added after FotMob began rejecting unsigned API requests (HTTP 401) on
 * 2026-12-02: the site kept a "Live" badge and said "Nothing scheduled", which
 * read as a quiet day rather than a missing feed.
 */
export function liveFeedState(status: LoadStatus): LiveFeedState {
  const live = new Set<string>(BOOT_COMPETITIONS);
  const states = Object.entries(status.competitions)
    .filter(([key]) => live.has(key))
    .map(([, v]) => v.state);
  if (states.some((s) => s === 'frozen')) return 'frozen';
  if (states.length > 0 && states.every((s) => s === 'failed')) return 'paused';
  return 'live';
}
