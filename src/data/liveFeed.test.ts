import { describe, expect, it } from 'vitest';
import { liveFeedState } from './liveFeed';
import { asFrozen } from './frozen';
import type { LoadStatus } from './bootstrap';
import type { DatasetSnapshot } from '@/domain/types';

const status = (competitions: LoadStatus['competitions']): LoadStatus => ({
  startedAt: '2026-12-05T00:00:00.000Z',
  competitions,
});

describe('liveFeedState', () => {
  it('is paused when every live competition failed, archive editions aside', () => {
    expect(liveFeedState(status({
      epl: { state: 'failed', error: 'fotmob leagues:47 → HTTP 401' },
      laliga: { state: 'failed', error: 'fotmob leagues:87 → HTTP 401' },
      'epl-2015-2016': { state: 'ready' },
    }))).toBe('paused');
  });

  it('is frozen when any live competition is serving the frozen season', () => {
    expect(liveFeedState(status({
      epl: { state: 'frozen', fetchedAt: '2026-11-26T10:24:27.713Z' },
      laliga: { state: 'failed' },
    }))).toBe('frozen');
  });

  it('is live while anything live is ready, cached or still booting', () => {
    expect(liveFeedState(status({ epl: { state: 'failed' }, laliga: { state: 'ready' } }))).toBe('live');
    expect(liveFeedState(status({ epl: { state: 'failed' }, laliga: { state: 'stale-cache' } }))).toBe('live');
    expect(liveFeedState(status({ epl: { state: 'failed' }, laliga: { state: 'pending' } }))).toBe('live');
  });

  it('is live before any live competition has reported', () => {
    expect(liveFeedState(status({}))).toBe('live');
    expect(liveFeedState(status({ 'epl-2015-2016': { state: 'ready' } }))).toBe('live');
  });
});

describe('asFrozen', () => {
  it('never serves a match as in play, and marks the snapshot degraded', () => {
    const snap = {
      matches: [
        { id: 'a', status: 'LIVE' },
        { id: 'b', status: 'HALFTIME' },
        { id: 'c', status: 'FINISHED' },
        { id: 'd', status: 'SCHEDULED' },
      ],
      meta: { fetchedAt: '2026-11-26T10:24:27.713Z' },
    } as unknown as DatasetSnapshot;
    const out = asFrozen(snap, 'frozen');
    expect(out.matches.map((m) => m.status)).toEqual(['SCHEDULED', 'SCHEDULED', 'FINISHED', 'SCHEDULED']);
    expect(out.meta.degradedKind).toBe('stale-cache');
    expect(out.meta.degradedReason).toBe('frozen');
  });
});
