import Link from 'next/link';
import { loadStatus } from '@/data/bootstrap';
import { liveFeedState } from '@/data/liveFeed';
import { frozenAt } from '@/data/clock';
import { frozenLabel } from '@/data/frozen';
import { currentSite } from '@/server/site';

/**
 * Site-wide notice for when the site is not showing live data.
 *
 * Frozen: the 2026/27 season as it stood on the freeze date, so a reader knows
 * why nothing after it appears. Paused: nothing current at all, and the archive
 * link points at the one place the product still works in full (2015/16). The
 * AFCON site has no archive edition, so it gets the paused notice without it.
 */
export function LiveFeedNotice() {
  const state = liveFeedState(loadStatus());
  if (state === 'live') return null;

  const frozen = frozenAt();
  const hasArchive = currentSite().id !== 'afcon';

  return (
    <div
      role="status"
      className="border-b border-status-warning/30 bg-status-warning-faint px-4 py-3 text-sm"
    >
      <div className="mx-auto max-w-container">
        {state === 'frozen' && frozen ? (
          <>
            <p className="font-semibold text-status-warning">
              Season frozen at {frozenLabel(frozen)}
            </p>
            <p className="mt-px text-ink-secondary">
              Our live match data provider has stopped accepting requests. Tables,
              results and projections show the season as it stood on that date;
              later matches are listed as unplayed.
            </p>
          </>
        ) : (
          <>
            <p className="font-semibold text-status-warning">Live data is paused</p>
            <p className="mt-px text-ink-secondary">
              Our live match data provider has stopped accepting requests, so today&rsquo;s
              fixtures, scores and tables aren&rsquo;t available.
              {hasArchive ? (
                <>
                  {' '}The full model still runs on the{' '}
                  <Link
                    href="/?competition=epl&season=2015-2016"
                    className="font-semibold text-ink underline underline-offset-2 hover:text-brand"
                  >
                    2015&ndash;16 seasons
                  </Link>
                  .
                </>
              ) : null}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
