import Link from 'next/link';
import { cn } from '@/lib/cn';
import { SortHeader } from './SortHeader';
import { findTeamMetric, teamRows } from '@/lib/metrics';
import { Figure, FormRun, TeamLabel, EstimateMark } from '@/components/ui';
import { int, num, pct, signed } from '@/lib/format';
import { zonesAreProvisional } from '@/domain/competitions';
import type { Competition, StandingRow, Team, ZoneKind } from '@/domain/types';

/**
 * The league table.
 *
 * The surface a club-football product lives or dies on, so the details matter:
 *
 *  • The qualification band is a LEFT RAIL, not a tinted row. A tinted row
 *    fights the text for contrast and turns unreadable in dark mode; a 3px rail
 *    reads instantly and costs the content nothing.
 *  • Colour never carries the meaning alone. Every banded row also gets a text
 *    label in its status column, and a legend sits beneath the table.
 *  • Figures are mono and tabular, so columns stay in vertical register and a
 *    score ticking over never reflows the row.
 *  • Progressive disclosure by breakpoint: rank, club, goal difference
 *    and points are always visible; played, W/D/L, goals, form and the model columns
 *    appear as the viewport allows. The table scrolls inside its own container
 *    so the page body never scrolls sideways.
 *  • Tiebreaker notes are footnoted ONLY where a neighbour is level on points.
 *    Otherwise the note is noise, and noise on every row buries the real ones.
 */

const BAND_TOKEN: Record<ZoneKind, string> = {
  champion: 'var(--band-champion)',
  'ucl-league-phase': 'var(--band-ucl)',
  'ucl-qualifying': 'var(--band-ucl)',
  'uel-league-phase': 'var(--band-uel)',
  'uel-qualifying': 'var(--band-uel)',
  'conference-qualifying': 'var(--band-conference)',
  promotion: 'var(--band-champion)',
  'promotion-playoff': 'var(--band-relegation-playoff)',
  'relegation-playoff': 'var(--band-relegation-playoff)',
  relegation: 'var(--band-relegation)',
  'knockout-direct': 'var(--band-ucl)',
  'knockout-playoff': 'var(--band-relegation-playoff)',
  eliminated: 'var(--band-relegation)',
  qualified: 'var(--band-champion)',
};

export function LeagueTable({
  competition, standings, teams, showModel = true, highlightTeamId, compact = false,
  sort, dir, sortable = false, suffix, detail = 'essential', groupOdds = false,
}: {
  competition: Competition;
  /**
   * Query string for club links. Carries the season as well as the competition —
   * team 40 is a 2015/16 club and does not exist in the live snapshot, so an
   * archive table whose links omitted the season 404'd on every row.
   */
  suffix: string;
  standings: StandingRow[];
  teams: Team[];
  showModel?: boolean;
  highlightTeamId?: string;
  /** Active sort column and direction, from the URL. */
  sort?: string;
  dir?: string;
  sortable?: boolean;
  /**
   * How much of the table to show.
   *
   * A full league table is fifteen columns, and fifteen columns is a data dump
   * rather than a standing. `essential` is what the question "how is my club
   * doing" actually needs — rank, played, goal difference, points, form and the
   * projection — and `full` adds the breakdown for a reader who came for it.
   *
   * The split is not the same as `compact`: compact is a SIZE (the sidebar
   * variant), this is a DEPTH, and the two are independent.
   */
  detail?: 'essential' | 'full';
  /**
   * Sidebar variant: rank, club, played, goal difference, points. Genuinely
   * fewer COLUMNS rather than the full table scrolling inside a narrow column —
   * a horizontally clipped table in a sidebar reads as broken even when the
   * scroll works, and nobody scrolls it.
   */
  compact?: boolean;
  /**
   * A group of a group stage with a qualification rule (AFCON). The model
   * columns become "win the group" and "qualify", read from the per-group
   * simulation — `titleProbability` carries the first, `top4Probability` the
   * second. Nobody wins a qualifying group of anything but a place, so the
   * word "Title" must not appear.
   */
  groupOdds?: boolean;
}) {
  const teamById = new Map(teams.map((t) => [t.id, t]));

  /**
   * Re-order by an arbitrary metric when asked.
   *
   * The RANK column keeps showing the club's real league position, not its row
   * number — sorting by xG must not imply a club is "3rd" when it is 11th. The
   * left-hand band rail follows the true rank for the same reason. Sorting is a
   * lens over the table, never a rewriting of it.
   */
  const ordered = (() => {
    if (!sortable || !sort) return standings;
    const metric = findTeamMetric(sort);
    if (!metric) return standings;
    const rowByTeam = new Map(teamRows({ teams, standings } as never).map((r) => [r.team.id, r]));
    const sign = dir === 'asc' ? 1 : -1;
    return [...standings].sort((a, b) => {
      const ra = rowByTeam.get(a.teamId);
      const rb = rowByTeam.get(b.teamId);
      const va = ra ? metric.get(ra) : null;
      const vb = rb ? metric.get(rb) : null;
      // Rows with no value for this metric sink to the bottom either way,
      // rather than being treated as zero and jumping to one end.
      if (va === null && vb === null) return a.rank - b.rank;
      if (va === null) return 1;
      if (vb === null) return -1;
      return (va - vb) * sign || a.rank - b.rank;
    });
  })();

  const Col = ColFactory(sortable && !compact);
  const hasXG = !compact && standings.some((r) => r.xGFor !== null);
  const hasModel = !compact && showModel && standings.some((r) => r.titleProbability !== null);
  /** Results breakdown and expected goals — shown only when asked for. */
  const deep = !compact && detail === 'full';

  /**
   * Only show a model column the competition can actually have.
   *
   * MLS has no relegation, so a "Rel" column of zeroes states a risk that does
   * not exist. And finishing top of MLS wins the Supporters' Shield, not MLS
   * Cup — labelling that column "Title" claims the model forecasts a trophy it
   * has no way to forecast, since the Cup is decided by a play-off this
   * simulation does not run.
   */
  const hasRelegation = competition.zones.some(
    (z) => z.kind === 'relegation' || z.kind === 'relegation-playoff',
  );
  const playoffLeague = competition.titleDecidedByPlayoff === true;
  const topLabel = groupOdds ? 'Win grp' : playoffLeague ? '1st' : 'Title';
  const topTitle = groupOdds
    ? 'Chance of finishing first in the group'
    : playoffLeague
    ? 'Chance of finishing top of the regular season. The title itself is decided by the play-offs.'
    : 'Chance of winning the league';
  const anyNote = standings.some((r) => r.tiebreakerNote);
  const hostNames = new Set((competition.qualification?.hosts ?? []).map((h) => h.toLowerCase()));

  // Only show the bands this table actually uses, in finishing order.
  const usedZones = new Map<ZoneKind, string>();
  for (const row of standings) {
    if (!row.zone) continue;
    const zone = competition.zones.find((z) => z.kind === row.zone);
    if (zone && !usedZones.has(row.zone)) usedZones.set(row.zone, zone.label);
  }

  return (
    <div>
      {/*
        `lg:overflow-visible` is what makes the sticky column headers work.

        A horizontally scrollable wrapper becomes the sticky containing block,
        so `top` offsets from the WRAPPER's top edge rather than the viewport —
        which drops the header onto row 2 instead of pinning it. The table needs
        42rem and the page container is 1440px, so from `lg` up it always fits
        and the wrapper can stand down; below that, horizontal scroll wins and
        the header simply does not stick.
      */}
      <div className={compact ? undefined : 'scroll-x lg:overflow-visible'}>
        <table
          className={cn(
            'border-collapse text-sm',
            /*
              Full width at fifteen columns, CAPPED at eight.
              
              Stretching a lean table across 1400px does not make it lean, it
              makes it sparse: the browser scales every column proportionally,
              so a rank sits alone in a 190px cell and a club name floats a
              screen away from its points. A capped table keeps the row reading
              as one object, which is the whole reason for cutting the columns.
            */
            deep ? 'w-full' : 'w-full max-w-[68rem]',
            // Only the full table: the compact sidebar variant is 8 rows and
            // never outruns its own header.
            //
            // The 42rem floor applies from `sm` up. On a phone it pushed points,
            // goal difference and the title odds off-screen behind a sideways
            // scroll nobody discovered, leaving a table of rank and club name.
            // Every column below `sm` is already one a phone can carry (W/D/L,
            // goals, form and relegation are hidden there), so the table fits.
            !compact && 'table-sticky-head sm:min-w-[42rem]',
          )}
        >
          <caption className="sr-only">
            {competition.name} table. Ranked by {competition.tiebreakers.join(', then ')}.
          </caption>
          <thead>
            <tr className="border-b border-border text-2xs uppercase tracking-caps text-ink-muted">
              <Th className="w-[2rem] pl-3 text-left sm:w-10">#</Th>
              {/* Club carries a width so the slack DISTRIBUTES.
                  Left flexible it is the only column without one, so it absorbs
                  every spare pixel — which was invisible at fifteen columns and
                  left a 700px gulf between the club name and its points once
                  the table was cut to eight. With every column sized, the
                  browser scales them proportionally instead. */}
              <Th className="text-left sm:w-[18rem]">{competition.nationalTeams ? 'Team' : 'Club'}</Th>
              <Col k="played" label="Pl" className="hidden w-10 sm:table-cell" />
              {deep ? <Col k="wins" label="W" className="hidden w-10 sm:table-cell" /> : null}
              {deep ? <Th className="hidden w-10 sm:table-cell">D</Th> : null}
              {deep ? <Th className="hidden w-10 sm:table-cell">L</Th> : null}
              {deep ? <Th className="hidden w-[3rem] lg:table-cell">GF</Th> : null}
              {deep ? <Th className="hidden w-[3rem] lg:table-cell">GA</Th> : null}
              <Col k="goalDifference" label="GD" className="w-[2.5rem] sm:w-[3rem]" />
              <Col k="points" label="Pts" className="w-[2.5rem] font-bold text-ink sm:w-[3rem]" />
              {hasXG && deep ? (
                <Col k="xGFor" label="xG" className="hidden w-[4rem] xl:table-cell" title="Expected goals for" />
              ) : null}
              {hasXG && deep ? (
                <Col k="xGAgainst" label="xGA" better={false} className="hidden w-[4rem] xl:table-cell" title="Expected goals against" />
              ) : null}
              {compact ? null : <Th className="hidden w-[8rem] md:table-cell text-left">Form</Th>}
              {hasModel ? (
                <Col k="titleProbability" label={topLabel} title={topTitle} className="w-[3.5rem] sm:w-[5rem]" />
              ) : null}
              {hasModel && groupOdds ? (
                <Th className="w-[3.5rem] sm:w-[5rem]" title={`Chance of qualifying: ${competition.qualification?.prize ?? 'next stage'}`}>
                  Qualify
                </Th>
              ) : null}
              {hasModel && hasRelegation ? (
                <Col k="relegationProbability" label="Rel" better={false} className="hidden w-[5rem] lg:table-cell" />
              ) : null}
            </tr>
          </thead>
          <tbody>
            {ordered.map((row, i) => {
              const team = teamById.get(row.teamId);
              const band = row.zone ? BAND_TOKEN[row.zone] : null;
              const highlighted = highlightTeamId === row.teamId;

              return (
                <tr
                  key={row.teamId}
                  // Capped at 12: past that the stagger stops reading as a
                  // sequence and starts reading as a slow page.
                  style={{ ['--reveal-i' as string]: Math.min(i, 12) }}
                  className={cn(
                    'group border-b border-border-subtle transition-colors duration-fast ease-standard',
                    'animate-fade-up stagger hover:bg-surface-2',
                    highlighted && 'bg-surface-2',
                  )}
                >
                  <td className="relative py-2 pl-3 pr-1">
                    {band ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute inset-y-0 left-0 w-[3px]',
                          'transition-[width] duration-normal ease-standard group-hover:w-[5px]',
                        )}
                        style={{ background: band }}
                      />
                    ) : null}
                    <Figure tone="secondary" className="text-xs">
                      {row.rank}
                    </Figure>
                  </td>

                  <td className="min-w-0 py-2 pr-2">
                    <div className="flex items-center gap-2">
                      {team ? (
                        <Link
                          href={`/teams/${team.id}${suffix}`}
                          // Capped on phones so a long name truncates instead
                          // of widening the table past the screen.
                          className="flex min-w-0 max-w-[9.5rem] rounded-sm underline-offset-2 hover:underline sm:max-w-none"
                        >
                          <TeamLabel
                            name={team.shortName}
                            code={team.code}
                            crestUrl={team.crestUrl}
                            nameClassName="font-medium"
                          />
                        </Link>
                      ) : (
                        // Never crash on a lookup miss — render the id.
                        <span className="text-ink-muted">{row.teamId}</span>
                      )}
                      {team && hostNames.has(team.name.toLowerCase()) ? (
                        // A host is through before a ball is kicked, which is
                        // why fourth place can read 100% to qualify.
                        <abbr
                          title="Qualified automatically as a host nation"
                          className="cursor-help rounded-sm border border-border-subtle px-1 text-2xs font-semibold uppercase tracking-caps text-ink-muted no-underline"
                        >
                          Host
                        </abbr>
                      ) : null}
                      {row.tiebreakerNote ? (
                        <abbr
                          title={row.tiebreakerNote}
                          className="cursor-help text-2xs text-ink-muted no-underline"
                        >
                          *
                        </abbr>
                      ) : null}
                    </div>
                  </td>

                  <Td className="hidden sm:table-cell">{int(row.played)}</Td>
                  {deep ? <Td className="hidden sm:table-cell">{int(row.won)}</Td> : null}
                  {deep ? <Td className="hidden sm:table-cell">{int(row.drawn)}</Td> : null}
                  {deep ? <Td className="hidden sm:table-cell">{int(row.lost)}</Td> : null}
                  {deep ? <Td className="hidden lg:table-cell">{int(row.goalsFor)}</Td> : null}
                  {deep ? <Td className="hidden lg:table-cell">{int(row.goalsAgainst)}</Td> : null}
                  <Td>
                    <Figure
                      tone={row.goalDifference > 0 ? 'positive' : row.goalDifference < 0 ? 'negative' : 'muted'}
                    >
                      {signed(row.goalDifference)}
                    </Figure>
                  </Td>
                  <td className="px-1 py-2 text-center">
                    <Figure className="font-bold">{int(row.points)}</Figure>
                  </td>

                  {hasXG && deep ? <Td className="hidden xl:table-cell">{num(row.xGFor, 1)}</Td> : null}
                  {hasXG && deep ? <Td className="hidden xl:table-cell">{num(row.xGAgainst, 1)}</Td> : null}

                  {compact ? null : (
                    <td className="hidden px-1 py-2 md:table-cell">
                      <FormRun form={row.form} />
                    </td>
                  )}

                  {hasModel ? (
                    <td className="px-1 py-2">
                      <ProbabilityCell value={row.titleProbability} tone="good" />
                    </td>
                  ) : null}
                  {hasModel && groupOdds ? (
                    <td className="px-1 py-2">
                      <ProbabilityCell value={row.top4Probability} tone="good" />
                    </td>
                  ) : null}
                  {hasModel && hasRelegation ? (
                    <td className="hidden px-1 py-2 lg:table-cell">
                      <ProbabilityCell value={row.relegationProbability} tone="critical" />
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Legend — the band colours never stand alone. */}
      {usedZones.size > 0 ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-subtle px-3 py-3">
          {[...usedZones].map(([kind, label]) => (
            <span key={kind} className="inline-flex items-center gap-2 text-xs text-ink-secondary">
              <span
                aria-hidden="true"
                className="h-3 w-[3px] rounded-full"
                style={{ background: BAND_TOKEN[kind] }}
              />
              {label}
            </span>
          ))}
        </div>
      ) : null}

      {compact ? null : (
      <div className="space-y-1 px-3 pb-3 text-xs text-ink-muted">
        {anyNote ? (
          <p>* Level on points — separated by the tiebreaker shown on hover.</p>
        ) : null}
        {zonesAreProvisional(competition) ? (
          <p>
            European places are provisional: they shift with domestic cup winners and
            UEFA coefficient spots.
          </p>
        ) : null}
        {hasModel ? (
          <p>
            {groupOdds
              ? 'Group and qualification chances are Monte Carlo estimates over the remaining group fixtures'
              : playoffLeague
              ? 'Chances of finishing top of the regular season are Monte Carlo estimates over the remaining fixtures'
              : `${hasRelegation ? 'Title and relegation chances are' : 'Title chances are'} Monte Carlo estimates over the remaining fixtures`}
            <EstimateMark /> A shown 0% means it did not occur in 8,000 simulated
            seasons — not that it is impossible.
            {playoffLeague && !groupOdds ? ' The play-offs themselves are not simulated.' : ''}
          </p>
        ) : null}
      </div>
      )}
    </div>
  );
}

/**
 * A probability with an inline magnitude bar.
 *
 * The bar is a redundant encoding of the same number, which is the point: it
 * makes the column scannable at a glance without the reader parsing 20
 * percentages, while the figure keeps it exact.
 */
function ProbabilityCell({
  value, tone,
}: { value: number | null; tone: 'good' | 'critical' }) {
  if (value === null) return <span className="block text-center text-ink-muted">—</span>;

  const color = tone === 'good' ? 'var(--status-good)' : 'var(--status-critical)';
  return (
    <div className="flex flex-col items-end gap-1 pr-2">
      <Figure
        className={cn('text-xs', value < 0.005 && 'text-ink-muted')}
      >
        {pct(value)}
      </Figure>
      {/* The track is deliberately visible rather than near-black. A bar with
          no perceptible track shows a magnitude with nothing to measure it
          against — 3% and 30% both read as "a short mark near the left". */}
      <span
        aria-hidden="true"
        className="h-[3px] w-full overflow-hidden rounded-full bg-border-subtle"
      >
        <span
          className="block h-full rounded-full transition-[width] duration-slow ease-decelerate"
          style={{ width: `${Math.max(value * 100, value > 0 ? 2 : 0)}%`, background: color }}
        />
      </span>
    </div>
  );
}

/**
 * A column head that is sortable or not depending on the surface.
 *
 * One component rather than a conditional at every header — the compact sidebar
 * table and the full page table share these columns, and only one of them wants
 * sorting.
 */
function ColFactory(sortable: boolean) {
  return function Col({
    k, label, className, title, better = true,
  }: { k: string; label: string; className?: string; title?: string; better?: boolean }) {
    if (!sortable) {
      return <Th className={className} title={title}>{label}</Th>;
    }
    return (
      <SortHeader columnKey={k} label={label} higherIsBetter={better} className={className} title={title} />
    );
  };
}

function Th({
  children, className, title,
}: { children: React.ReactNode; className?: string; title?: string }) {
  return (
    <th
      scope="col"
      title={title}
      className={cn('px-1 py-2 text-center font-semibold', className)}
    >
      {children}
    </th>
  );
}

function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <td className={cn('px-1 py-2 text-center', className)}>
      <Figure tone="secondary">{children}</Figure>
    </td>
  );
}
