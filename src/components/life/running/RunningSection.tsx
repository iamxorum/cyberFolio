'use client';

import { use } from 'react';
import { SiStrava } from 'react-icons/si';
import type { RunningData } from '@/lib/strava';
import Reveal from '@/components/Reveal';
import FeedFooter from '../FeedFooter';
import PersonalBests from './PersonalBests';
import RecentRuns from './RecentRuns';
import RunGroup from './RunGroup';
import RunHeatmap from './RunHeatmap';
import RunRecordsPanel from './RunRecordsPanel';
import TotalsPanel from './TotalsPanel';
import WeekPanel from './WeekPanel';
import WeekdayHabit from './WeekdayHabit';
import { panel } from './styles';

const row = 'flex flex-col lg:flex-row gap-3 sm:gap-4';

// `running` is a promise the page does not wait for: the section streams in behind <RunningSkeleton />.
export default function RunningSection({ running }: { running: Promise<RunningData | null> }) {
  const data = use(running);

  if (!data) {
    return (
      <div className={`${panel} flex items-center gap-3 text-xs sm:text-sm text-[var(--terminal-text-muted)]`}>
        <span aria-hidden="true" className="material-symbols-outlined text-[var(--terminal-text-dim)]">cloud_off</span>
        STRAVA_FEED_OFFLINE: activity data is unavailable right now.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <RunGroup title="Overview" command="--summary">
        <div className={row}>
          <WeekPanel weeks={data.weeks} weekStreak={data.weekStreak} className="lg:w-2/3" />
          <TotalsPanel thisYear={data.thisYear} lastYear={data.lastYear} allTime={data.allTime} className="lg:w-1/3" />
        </div>
      </RunGroup>

      <RunGroup title="Runs" command="--recent --bests">
        <div className={row}>
          <RecentRuns runs={data.recent} today={data.today} className="lg:w-2/3" />
          <PersonalBests initial={data.bests} className="lg:w-1/3 lg:self-start" />
        </div>
      </RunGroup>

      <RunGroup title="Last 52 weeks" command="--history 52w">
        <Reveal draw className={panel}>
          <RunHeatmap days={data.heat} activeDays={data.activeDays} />
        </Reveal>
        <div className={row}>
          <WeekdayHabit heat={data.heat} className={`${panel} lg:flex-1`} />
          {data.records && (
            <RunRecordsPanel records={data.records} weeks={data.weeks} bestWeekStreak={data.bestWeekStreak} today={data.today} className={`${panel} lg:flex-1`} />
          )}
        </div>
      </RunGroup>

      <FeedFooter fetchedAt={data.fetchedAt} note="public activities only" href={data.profileUrl} icon={<SiStrava aria-hidden="true" />} label="view on Strava" />
    </div>
  );
}
