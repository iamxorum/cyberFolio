'use client';

import { Suspense } from 'react';
import PageShell from '@/components/layout/PageShell';
import Discography from '@/components/Discography';
import CollapsibleSection from '@/components/life/CollapsibleSection';
import { GamingSummary, RunningSummary, SummarySkeleton } from '@/components/life/SectionSummaries';
import RunningSection from '@/components/life/running/RunningSection';
import RunningSkeleton from '@/components/life/running/RunningSkeleton';
import GamingSection, { GamingSkeleton } from '@/components/life/GamingSection';
import HobbiesSection from '@/components/about/HobbiesSection';
import { features } from '@/config';
import { discography } from '@/config/music.config';
import { lifeTopics } from '@/lib/life-topics';
import type { RunningData } from '@/lib/strava';
import type { GamingData } from '@/lib/steam';

const hasMusic = features.discography && discography.length > 0;
// One section starts open, so the page never arrives as a row of closed bars.
const firstOpen = features.strava ? 'running' : features.steam ? 'gaming' : 'music';

const SECTIONS = [
  ...(features.strava ? [{ href: '#running', label: 'RUNNING' }] : []),
  { href: '#off-duty', label: 'OFF_DUTY' },
  ...(features.steam ? [{ href: '#gaming', label: 'GAMING' }] : []),
  ...(hasMusic ? [{ href: '#music', label: 'MUSIC' }] : []),
];

export default function LifeClient({ running, gaming }: { running: Promise<RunningData | null>; gaming: Promise<GamingData | null> }) {
  return (
    <PageShell crumbs={[{ label: 'life.log', href: '/life' }]} rail gap="gap-6 sm:gap-8">
      <h1 className="sr-only">Life: {lifeTopics()}</h1>
      <nav aria-label="Section jump links" className="uw-hide flex flex-wrap gap-2 text-xs sm:text-xs font-mono">
        {SECTIONS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="px-2 py-1 rounded border border-[var(--terminal-border)] text-[var(--terminal-text-muted)] hover:border-primary hover:text-primary active:scale-95 transition"
          >
            {item.label}
          </a>
        ))}
      </nav>

      {features.strava && (
        <div className="uw-panel uw-panel-wide">
          <CollapsibleSection
            id="running"
            title="RUNNING_LOG"
            icon="directions_run"
            defaultOpen={firstOpen === 'running'}
            summary={<Suspense fallback={<SummarySkeleton />}><RunningSummary running={running} /></Suspense>}
          >
            <Suspense fallback={<RunningSkeleton />}><RunningSection running={running} /></Suspense>
          </CollapsibleSection>
        </div>
      )}

      <div className="uw-panel uw-panel-wide">
        <HobbiesSection kind="personal" />
      </div>

      {features.steam && (
        <div className="uw-panel uw-panel-wide">
          <CollapsibleSection
            id="gaming"
            title="GAMING_LOG"
            icon="sports_esports"
            defaultOpen={firstOpen === 'gaming'}
            summary={<Suspense fallback={<SummarySkeleton />}><GamingSummary gaming={gaming} /></Suspense>}
          >
            <Suspense fallback={<GamingSkeleton />}><GamingSection gaming={gaming} /></Suspense>
          </CollapsibleSection>
        </div>
      )}

      {hasMusic && (
        <div className="uw-panel uw-panel-wide">
          <CollapsibleSection
            id="music"
            title="DISCOGRAPHY"
            icon="music_note"
            defaultOpen={firstOpen === 'music'}
            summary={`${discography.length} ${discography.length === 1 ? 'track' : 'tracks'}`}
          >
            <Discography />
          </CollapsibleSection>
        </div>
      )}
    </PageShell>
  );
}
